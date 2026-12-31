import { Router } from 'express';
import pool from '../../../config/db.js';

const router = Router();

// GET /api/sankalp/categories
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const [[categories], [subcategories]] = await Promise.all([
      pool.query('SELECT * FROM sankalp_categories WHERE user_id = ? ORDER BY id ASC', [userId]),
      pool.query(
        `SELECT sc.*
         FROM sankalp_subcategories sc
         JOIN sankalp_categories c ON c.id = sc.category_id
         WHERE c.user_id = ?
         ORDER BY sc.id ASC`,
        [userId]
      ),
    ]);

    res.json({ categories, subcategories });
  } catch (err) {
    console.error('[GET /api/sankalp/categories]', err);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// POST /api/sankalp/categories
router.post('/', async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Title is required.' });

    const [result] = await pool.query(
      'INSERT INTO sankalp_categories (user_id, title) VALUES (?, ?)',
      [req.user.id, title]
    );
    const [rows] = await pool.query('SELECT * FROM sankalp_categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ category: rows[0] });
  } catch (err) {
    console.error('[POST /api/sankalp/categories]', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

// PATCH /api/sankalp/categories/:id
router.patch('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Title is required.' });

    await pool.query(
      'UPDATE sankalp_categories SET title = ? WHERE id = ? AND user_id = ?',
      [title, id, req.user.id]
    );
    const [rows] = await pool.query(
      'SELECT * FROM sankalp_categories WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Category not found.' });
    res.json({ category: rows[0] });
  } catch (err) {
    console.error('[PATCH /api/sankalp/categories/:id]', err);
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

// DELETE /api/sankalp/categories/:id
router.delete('/:id', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM sankalp_categories WHERE id = ? AND user_id = ?',
      [Number(req.params.id), req.user.id]
    );
    res.json({ deleted: true });
  } catch (err) {
    console.error('[DELETE /api/sankalp/categories/:id]', err);
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

// POST /api/sankalp/categories/:id/subcategories
router.post('/:id/subcategories', async (req, res) => {
  try {
    const categoryId = Number(req.params.id);
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Title is required.' });

    const [ownerRows] = await pool.query(
      'SELECT id FROM sankalp_categories WHERE id = ? AND user_id = ?',
      [categoryId, req.user.id]
    );
    if (ownerRows.length === 0) return res.status(404).json({ error: 'Category not found.' });

    const [result] = await pool.query(
      'INSERT INTO sankalp_subcategories (category_id, title) VALUES (?, ?)',
      [categoryId, title]
    );
    const [rows] = await pool.query('SELECT * FROM sankalp_subcategories WHERE id = ?', [result.insertId]);
    res.status(201).json({ subcategory: rows[0] });
  } catch (err) {
    console.error('[POST /api/sankalp/categories/:id/subcategories]', err);
    res.status(500).json({ error: 'Failed to create subcategory.' });
  }
});

// PATCH /api/sankalp/categories/subcategories/:subId
router.patch('/subcategories/:subId', async (req, res) => {
  try {
    const subId = Number(req.params.subId);
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Title is required.' });

    const [result] = await pool.query(
      `UPDATE sankalp_subcategories sc
       JOIN sankalp_categories c ON c.id = sc.category_id
       SET sc.title = ?
       WHERE sc.id = ? AND c.user_id = ?`,
      [title, subId, req.user.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Subcategory not found.' });

    const [rows] = await pool.query('SELECT * FROM sankalp_subcategories WHERE id = ?', [subId]);
    res.json({ subcategory: rows[0] });
  } catch (err) {
    console.error('[PATCH /api/sankalp/categories/subcategories/:subId]', err);
    res.status(500).json({ error: 'Failed to update subcategory.' });
  }
});

// DELETE /api/sankalp/categories/subcategories/:subId
router.delete('/subcategories/:subId', async (req, res) => {
  try {
    await pool.query(
      `DELETE sc FROM sankalp_subcategories sc
       JOIN sankalp_categories c ON c.id = sc.category_id
       WHERE sc.id = ? AND c.user_id = ?`,
      [Number(req.params.subId), req.user.id]
    );
    res.json({ deleted: true });
  } catch (err) {
    console.error('[DELETE /api/sankalp/categories/subcategories/:subId]', err);
    res.status(500).json({ error: 'Failed to delete subcategory.' });
  }
});

export default router;
