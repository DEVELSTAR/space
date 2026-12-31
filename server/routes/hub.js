import { Router } from 'express';
import pool from '../config/db.js';
import { getTodayDateStr } from '../modules/sankalp/utils/habit.js';

const router = Router();

// GET /api/hub/summary - Compact live status across all 4 apps for Space Launcher
router.get('/summary', async (req, res) => {
  try {
    const userId = req.user.id;
    const today = getTodayDateStr();
    const month = today.slice(0, 7);

    const [
      [[sankalpRow]],
      [[engLessonTotal]],
      [[engMastered]],
      [[dhanToday]],
      [[dhanMonth]],
      [examSubjs],
    ] = await Promise.all([
      pool.query(
        "SELECT COUNT(*) AS active_sankalps FROM sankalps WHERE user_id = ? AND status = 'ACTIVE'",
        [userId]
      ),
      pool.query('SELECT COUNT(*) AS total_lessons FROM eng_lessons WHERE status = 1'),
      pool.query(
        `SELECT COUNT(*) AS mastered
         FROM eng_student_lesson_revisions r
         JOIN eng_lessons l ON l.id = r.lesson_id AND l.status = 1
         WHERE r.user_id = ? AND r.is_fully_completed = 1`,
        [userId]
      ),
      pool.query(
        'SELECT COALESCE(SUM(price), 0) AS total, COUNT(*) AS cnt FROM dhan_expenses WHERE user_id = ? AND date = ?',
        [userId, today]
      ),
      pool.query(
        "SELECT COALESCE(SUM(price), 0) AS total FROM dhan_expenses WHERE user_id = ? AND DATE_FORMAT(date, '%Y-%m') = ?",
        [userId, month]
      ),
      pool.query(
        `SELECT l.total_questions, l.done_questions, l.status AS lesson_status, s.status AS subject_status,
                COUNT(ex.id) AS ex_cnt, COALESCE(SUM(ex.total_questions), 0) AS ex_total, COALESCE(SUM(ex.done_questions), 0) AS ex_done
         FROM exam_subjects s
         LEFT JOIN exam_lessons l ON l.subject_id = s.id
         LEFT JOIN exam_exercises ex ON ex.lesson_id = l.id
         WHERE s.user_id = ?
         GROUP BY s.id, l.id`,
        [userId]
      ),
    ]);

    let examTotal = 0;
    let examDone = 0;
    for (const r of examSubjs) {
      if (r.subject_status === 'skipped' || r.lesson_status === 'skipped') continue;
      if (!r.total_questions && Number(r.ex_cnt) === 0) continue;
      const hasEx = Number(r.ex_cnt) > 0;
      examTotal += hasEx ? Number(r.ex_total) : Number(r.total_questions || 0);
      examDone += hasEx ? Number(r.ex_done) : Number(r.done_questions || 0);
    }

    res.json({
      today,
      sankalp: {
        active_count: Number(sankalpRow?.active_sankalps || 0),
      },
      english: {
        total_lessons: Number(engLessonTotal?.total_lessons || 0),
        mastered_lessons: Number(engMastered?.mastered || 0),
      },
      dhan: {
        today_expense: Number(dhanToday?.total || 0),
        today_count: Number(dhanToday?.cnt || 0),
        month_expense: Number(dhanMonth?.total || 0),
      },
      exam: {
        total_questions: examTotal,
        done_questions: examDone,
        percent: examTotal > 0 ? Math.round((examDone / examTotal) * 100) : 0,
      },
    });
  } catch (err) {
    console.error('[GET /api/hub/summary]', err);
    res.status(500).json({ error: 'Failed to load Space hub summary.' });
  }
});

export default router;
