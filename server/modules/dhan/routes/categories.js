import { Router } from 'express';
import pool from '../../../config/db.js';
import { ensureUserDhanDefaults } from '../../../utils/userProvisioning.js';

const router = Router();

// GET /api/dhan/categories
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    await ensureUserDhanDefaults(userId);
    const [rows] = await pool.query(
      'SELECT * FROM dhan_categories WHERE user_id = ? ORDER BY sort_order ASC, id ASC',
      [userId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/dhan/categories
router.post('/', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const name = String(req.body?.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Category name is required' });
    }

    const [existing] = await pool.query(
      'SELECT id FROM dhan_categories WHERE user_id = ? AND LOWER(name) = LOWER(?)',
      [userId, name]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Category already exists' });
    }

    const [maxRows] = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) AS m FROM dhan_categories WHERE user_id = ?',
      [userId]
    );
    const nextOrder = Number(maxRows[0]?.m || 0) + 1;
    const [result] = await pool.query(
      'INSERT INTO dhan_categories (user_id, name, sort_order) VALUES (?, ?, ?)',
      [userId, name, nextOrder]
    );

    const [rows] = await pool.query('SELECT * FROM dhan_categories WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PUT /api/dhan/categories/:id
router.put('/:id', async (req, res, next) => {
  const userId = req.user.id;
  const id = Number(req.params.id);
  const newName = String(req.body?.name || '').trim();
  if (!newName) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  const conn = await pool.getConnection();
  try {
    const [existingRows] = await conn.query(
      'SELECT * FROM dhan_categories WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    const existing = existingRows[0];
    if (!existing) {
      return res.status(404).json({ error: 'Category not found' });
    }

    const [dup] = await conn.query(
      'SELECT id FROM dhan_categories WHERE user_id = ? AND LOWER(name) = LOWER(?) AND id != ?',
      [userId, newName, id]
    );
    if (dup.length > 0) {
      return res.status(409).json({ error: 'Category name already exists' });
    }

    await conn.beginTransaction();
    await conn.query('UPDATE dhan_categories SET name = ? WHERE id = ? AND user_id = ?', [newName, id, userId]);
    await conn.query('UPDATE dhan_expenses SET category = ? WHERE user_id = ? AND category = ?', [
      newName,
      userId,
      existing.name,
    ]);
    await conn.query('UPDATE dhan_common_items SET category = ? WHERE user_id = ? AND category = ?', [
      newName,
      userId,
      existing.name,
    ]);
    await conn.commit();

    const [updatedRows] = await conn.query('SELECT * FROM dhan_categories WHERE id = ?', [id]);
    res.json(updatedRows[0]);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// DELETE /api/dhan/categories/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.query('DELETE FROM dhan_categories WHERE id = ? AND user_id = ?', [
      id,
      req.user.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
