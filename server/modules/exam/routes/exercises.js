import { Router } from 'express';
import pool from '../../../config/db.js';

const router = Router();

function getTodayIST() {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffset).toISOString().slice(0, 10);
}

// POST /api/exam/exercises
router.post('/', async (req, res) => {
  try {
    const { lesson_id, name, total_questions = 0, done_questions = 0 } = req.body;
    if (!lesson_id || !name || !name.trim()) {
      return res.status(400).json({ error: 'lesson_id and name are required' });
    }
    const [[ownedLesson]] = await pool.query(
      `SELECT l.id FROM exam_lessons l
       JOIN exam_subjects s ON l.subject_id = s.id
       WHERE l.id = ? AND s.user_id = ?`,
      [lesson_id, req.user.id]
    );
    if (!ownedLesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const tot = Math.max(0, Number(total_questions) || 0);
    const done = Math.min(tot, Math.max(0, Number(done_questions) || 0));

    const [result] = await pool.query(
      'INSERT INTO exam_exercises (lesson_id, name, total_questions, done_questions) VALUES (?, ?, ?, ?)',
      [lesson_id, name.trim(), tot, done]
    );

    if (done > 0) {
      await pool.query(
        'INSERT INTO exam_daily_progress_logs (user_id, log_date, exercise_id, questions_delta) VALUES (?, ?, ?, ?)',
        [req.user.id, getTodayIST(), result.insertId, done]
      );
    }

    const [[created]] = await pool.query('SELECT * FROM exam_exercises WHERE id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    console.error('[POST /api/exam/exercises]', err);
    res.status(500).json({ error: 'Failed to create exercise' });
  }
});

// PATCH /api/exam/exercises/:id
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [[existing]] = await pool.query(
      `SELECT ex.* FROM exam_exercises ex
       JOIN exam_lessons l ON ex.lesson_id = l.id
       JOIN exam_subjects s ON l.subject_id = s.id
       WHERE ex.id = ? AND s.user_id = ?`,
      [id, req.user.id]
    );
    if (!existing) return res.status(404).json({ error: 'Question item not found' });

    const newName = req.body.name ? req.body.name.trim() : existing.name;
    const newTotal = req.body.total_questions !== undefined
      ? Math.max(0, Number(req.body.total_questions))
      : Number(existing.total_questions);
    const rawDone = req.body.done_questions !== undefined
      ? Math.max(0, Number(req.body.done_questions))
      : Number(existing.done_questions);
    const newDone = Math.min(newTotal, rawDone);
    const delta = newDone - Number(existing.done_questions);

    await pool.query(
      'UPDATE exam_exercises SET name = ?, total_questions = ?, done_questions = ? WHERE id = ?',
      [newName, newTotal, newDone, id]
    );

    if (delta !== 0) {
      await pool.query(
        'INSERT INTO exam_daily_progress_logs (user_id, log_date, exercise_id, questions_delta) VALUES (?, ?, ?, ?)',
        [req.user.id, getTodayIST(), id, delta]
      );
    }

    const [[updated]] = await pool.query('SELECT * FROM exam_exercises WHERE id = ?', [id]);
    res.json(updated);
  } catch (err) {
    console.error('[PATCH /api/exam/exercises/:id]', err);
    res.status(500).json({ error: 'Failed to update exercise' });
  }
});

// POST /api/exam/exercises/:id/increment
router.post('/:id/increment', async (req, res) => {
  try {
    const { id } = req.params;
    const step = Number(req.body.delta ?? 1);
    const [[existing]] = await pool.query(
      `SELECT ex.* FROM exam_exercises ex
       JOIN exam_lessons l ON ex.lesson_id = l.id
       JOIN exam_subjects s ON l.subject_id = s.id
       WHERE ex.id = ? AND s.user_id = ?`,
      [id, req.user.id]
    );
    if (!existing) return res.status(404).json({ error: 'Question item not found' });

    const nextDone = Math.min(Number(existing.total_questions), Math.max(0, Number(existing.done_questions) + step));
    const actualDelta = nextDone - Number(existing.done_questions);

    await pool.query('UPDATE exam_exercises SET done_questions = ? WHERE id = ?', [nextDone, id]);

    if (actualDelta !== 0) {
      await pool.query(
        'INSERT INTO exam_daily_progress_logs (user_id, log_date, exercise_id, questions_delta) VALUES (?, ?, ?, ?)',
        [req.user.id, getTodayIST(), id, actualDelta]
      );
    }

    const [[updated]] = await pool.query('SELECT * FROM exam_exercises WHERE id = ?', [id]);
    res.json(updated);
  } catch (err) {
    console.error('[POST /api/exam/exercises/:id/increment]', err);
    res.status(500).json({ error: 'Failed to increment exercise progress' });
  }
});

// DELETE /api/exam/exercises/:id
router.delete('/:id', async (req, res) => {
  try {
    await pool.query(
      `DELETE ex FROM exam_exercises ex
       JOIN exam_lessons l ON ex.lesson_id = l.id
       JOIN exam_subjects s ON l.subject_id = s.id
       WHERE ex.id = ? AND s.user_id = ?`,
      [req.params.id, req.user.id]
    );
    res.json({ deleted: true });
  } catch (err) {
    console.error('[DELETE /api/exam/exercises/:id]', err);
    res.status(500).json({ error: 'Failed to delete exercise' });
  }
});

export default router;
