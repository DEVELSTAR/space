import { Router } from 'express';
import pool from '../../../config/db.js';
import { ensureUserExamDefaults } from '../../../utils/userProvisioning.js';

const router = Router();

// GET /api/exam/subjects
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    await ensureUserExamDefaults(userId, req.user.name);

    const [subjects] = await pool.query(
      'SELECT * FROM exam_subjects WHERE user_id = ? ORDER BY sort_order ASC, id ASC',
      [userId]
    );
    const [lessons] = await pool.query(
      `SELECT l.* FROM exam_lessons l
       JOIN exam_subjects s ON l.subject_id = s.id
       WHERE s.user_id = ?
       ORDER BY l.chapter_number ASC, l.id ASC`,
      [userId]
    );
    const [exercises] = await pool.query(
      `SELECT ex.* FROM exam_exercises ex
       JOIN exam_lessons l ON ex.lesson_id = l.id
       JOIN exam_subjects s ON l.subject_id = s.id
       WHERE s.user_id = ?
       ORDER BY ex.id ASC`,
      [userId]
    );

    const exByLesson = new Map();
    for (const ex of exercises) {
      if (!exByLesson.has(ex.lesson_id)) exByLesson.set(ex.lesson_id, []);
      const total = Number(ex.total_questions);
      const done = Number(ex.done_questions);
      exByLesson.get(ex.lesson_id).push({
        ...ex,
        left_questions: Math.max(0, total - done),
        percent: total > 0 ? Math.round((done / total) * 100) : 0,
      });
    }

    const lBySubject = new Map();
    for (const l of lessons) {
      if (!lBySubject.has(l.subject_id)) lBySubject.set(l.subject_id, []);
      const exList = exByLesson.get(l.id) || [];
      const hasExercises = exList.length > 0;
      const totalQ = hasExercises
        ? exList.reduce((acc, ex) => acc + Number(ex.total_questions), 0)
        : Number(l.total_questions || 0);
      const doneQ = hasExercises
        ? exList.reduce((acc, ex) => acc + Number(ex.done_questions), 0)
        : Number(l.done_questions || 0);

      lBySubject.get(l.subject_id).push({
        ...l,
        exercises: exList,
        has_exercises: hasExercises,
        total_questions: totalQ,
        done_questions: doneQ,
        left_questions: Math.max(0, totalQ - doneQ),
        percent: totalQ > 0 ? Math.round((doneQ / totalQ) * 100) : 0,
      });
    }

    const result = subjects.map((s) => {
      const lessonList = lBySubject.get(s.id) || [];
      const activeLessons = lessonList.filter((l) => l.status === 'active' && s.status === 'active');
      const skippedLessons = lessonList.filter((l) => l.status === 'skipped' || s.status === 'skipped');
      const activeTotal = activeLessons.reduce((acc, l) => acc + l.total_questions, 0);
      const activeDone = activeLessons.reduce((acc, l) => acc + l.done_questions, 0);
      const skippedTotal = skippedLessons.reduce((acc, l) => acc + l.total_questions, 0);

      return {
        ...s,
        lessons: lessonList,
        active_lessons_count: activeLessons.length,
        skipped_lessons_count: skippedLessons.length,
        active_total: activeTotal,
        active_done: activeDone,
        active_left: Math.max(0, activeTotal - activeDone),
        skipped_total: skippedTotal,
        percent: activeTotal > 0 ? Math.round((activeDone / activeTotal) * 100) : 0,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('[GET /api/exam/subjects]', err);
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

// POST /api/exam/subjects
router.post('/', async (req, res) => {
  try {
    const { name, color = 'indigo', status = 'active' } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Subject name is required' });
    }
    const [[maxRow]] = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM exam_subjects WHERE user_id = ?',
      [req.user.id]
    );
    const [result] = await pool.query(
      'INSERT INTO exam_subjects (user_id, name, color, status, sort_order) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, name.trim(), color, status === 'skipped' ? 'skipped' : 'active', Number(maxRow.max_order) + 1]
    );
    const [[created]] = await pool.query('SELECT * FROM exam_subjects WHERE id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    console.error('[POST /api/exam/subjects]', err);
    res.status(500).json({ error: 'Failed to create subject' });
  }
});

// PATCH /api/exam/subjects/:id
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, color, status } = req.body;
    await pool.query(
      `UPDATE exam_subjects
       SET name = COALESCE(?, name),
           color = COALESCE(?, color),
           status = COALESCE(?, status)
       WHERE id = ? AND user_id = ?`,
      [name ? name.trim() : null, color || null, status || null, id, req.user.id]
    );
    const [[updated]] = await pool.query(
      'SELECT * FROM exam_subjects WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!updated) return res.status(404).json({ error: 'Subject not found' });
    res.json(updated);
  } catch (err) {
    console.error('[PATCH /api/exam/subjects/:id]', err);
    res.status(500).json({ error: 'Failed to update subject' });
  }
});

// DELETE /api/exam/subjects/:id
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM exam_subjects WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('[DELETE /api/exam/subjects/:id]', err);
    res.status(500).json({ error: 'Failed to delete subject' });
  }
});

export default router;
