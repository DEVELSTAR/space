import { Router } from 'express';
import pool from '../../../config/db.js';
import { ensureUserDhanDefaults } from '../../../utils/userProvisioning.js';

const router = Router();
const normalizeItem = (r) => ({ ...r, default_price: Number(r.default_price) });

// GET /api/dhan/common-items
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    await ensureUserDhanDefaults(userId);
    const [rows] = await pool.query(
      'SELECT * FROM dhan_common_items WHERE user_id = ? ORDER BY sort_order ASC, id ASC',
      [userId]
    );
    res.json(rows.map(normalizeItem));
  } catch (err) {
    next(err);
  }
});

// PUT /api/dhan/common-items/reorder
router.put('/reorder', async (req, res, next) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'ids array is required' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (let i = 0; i < ids.length; i++) {
      await conn.query('UPDATE dhan_common_items SET sort_order = ? WHERE id = ? AND user_id = ?', [
        i + 1,
        Number(ids[i]),
        req.user.id,
      ]);
    }
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// POST /api/dhan/common-items
router.post('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, default_price, quantity = '', category = 'Food', emoji = '🛒' } = req.body;
    if (!name || default_price === undefined || Number.isNaN(Number(default_price))) {
      return res.status(400).json({ error: 'name and default_price are required' });
    }

    const [maxRows] = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) AS m FROM dhan_common_items WHERE user_id = ?',
      [userId]
    );
    const nextOrder = Number(maxRows[0]?.m || 0) + 1;

    const [result] = await pool.query(
      `INSERT INTO dhan_common_items (user_id, name, default_price, quantity, category, emoji, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        String(name).trim(),
        Number(default_price),
        String(quantity || '').trim(),
        String(category || 'Food').trim(),
        String(emoji || '🛒').trim(),
        nextOrder,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM dhan_common_items WHERE id = ?', [result.insertId]);
    res.status(201).json(normalizeItem(rows[0]));
  } catch (err) {
    next(err);
  }
});

// PUT /api/dhan/common-items/:id
router.put('/:id', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const id = Number(req.params.id);
    const [existingRows] = await pool.query(
      'SELECT * FROM dhan_common_items WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    const existing = existingRows[0];
    if (!existing) {
      return res.status(404).json({ error: 'Common item not found' });
    }

    const {
      name = existing.name,
      default_price = existing.default_price,
      quantity = existing.quantity,
      category = existing.category,
      emoji = existing.emoji,
    } = req.body;

    await pool.query(
      `UPDATE dhan_common_items
       SET name = ?, default_price = ?, quantity = ?, category = ?, emoji = ?
       WHERE id = ? AND user_id = ?`,
      [
        String(name).trim(),
        Number(default_price),
        String(quantity || '').trim(),
        String(category || 'Food').trim(),
        String(emoji || '🛒').trim(),
        id,
        userId,
      ]
    );

    const [updatedRows] = await pool.query('SELECT * FROM dhan_common_items WHERE id = ?', [id]);
    res.json(normalizeItem(updatedRows[0]));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/dhan/common-items/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM dhan_common_items WHERE id = ? AND user_id = ?', [
      id,
      req.user.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Common item not found' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
