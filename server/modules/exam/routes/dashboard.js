import { Router } from 'express';
import pool from '../../../config/db.js';
import { ensureUserExamDefaults } from '../../../utils/userProvisioning.js';

const router = Router();

function daysBetween(startStr, endStr) {
  const start = new Date(`${startStr}T00:00:00+05:30`);
  const end = new Date(`${endStr}T00:00:00+05:30`);
  const diffMs = end.getTime() - start.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1);
}

function getTodayIST() {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffset).toISOString().slice(0, 10);
}

async function getLessonAggregates(userId) {
  const [rows] = await pool.query(`
    SELECT
      s.id AS subject_id,
      s.name AS subject_name,
      s.color AS subject_color,
      s.status AS subject_status,
      s.sort_order,
      l.id AS lesson_id,
      l.chapter_number,
      l.title AS lesson_title,
      l.status AS lesson_status,
      l.priority AS lesson_priority,
      l.total_questions AS lesson_total,
      l.done_questions AS lesson_done,
      COUNT(ex.id) AS exercise_count,
      COALESCE(SUM(ex.total_questions), 0) AS ex_total,
      COALESCE(SUM(ex.done_questions), 0) AS ex_done
    FROM exam_subjects s
    LEFT JOIN exam_lessons l ON l.subject_id = s.id
    LEFT JOIN exam_exercises ex ON ex.lesson_id = l.id
    WHERE s.user_id = ?
    GROUP BY s.id, l.id
    ORDER BY s.sort_order ASC, s.id ASC, l.chapter_number ASC, l.id ASC
  `, [userId]);

  return rows.map((r) => {
    const hasExercises = Number(r.exercise_count) > 0;
    const total = hasExercises ? Number(r.ex_total) : Number(r.lesson_total || 0);
    const done = hasExercises ? Number(r.ex_done) : Number(r.lesson_done || 0);
    return { ...r, has_exercises: hasExercises, total_questions: total, done_questions: done };
  });
}

// GET /api/exam/dashboard/summary
router.get('/summary', async (req, res) => {
  try {
    const userId = req.user.id;
    await ensureUserExamDefaults(userId, req.user.name);

    const [[settings]] = await pool.query('SELECT * FROM exam_study_settings WHERE user_id = ?', [userId]);
    const today = getTodayIST();
    const targetDate = settings?.target_completion_date || '2027-01-31';
    const examDate = settings?.exam_start_date || '2027-02-15';

    const daysLeftToTarget = daysBetween(today, targetDate);
    const daysLeftToExam = daysBetween(today, examDate);
    const rows = await getLessonAggregates(userId);

    const subjectMap = new Map();
    let activeTotal = 0;
    let activeDone = 0;
    let skippedTotal = 0;
    let activeLessons = 0;
    let skippedLessons = 0;

    for (const r of rows) {
      if (!subjectMap.has(r.subject_id)) {
        subjectMap.set(r.subject_id, {
          id: r.subject_id,
          name: r.subject_name,
          color: r.subject_color,
          status: r.subject_status,
          active_lessons: 0,
          skipped_lessons: 0,
          active_total: 0,
          active_done: 0,
          skipped_total: 0,
        });
      }
      const subj = subjectMap.get(r.subject_id);
      if (r.lesson_id) {
        const isSkipped = r.subject_status === 'skipped' || r.lesson_status === 'skipped';
        if (isSkipped) {
          subj.skipped_lessons += 1;
          subj.skipped_total += r.total_questions;
          skippedLessons += 1;
          skippedTotal += r.total_questions;
        } else {
          subj.active_lessons += 1;
          subj.active_total += r.total_questions;
          subj.active_done += r.done_questions;
          activeLessons += 1;
          activeTotal += r.total_questions;
          activeDone += r.done_questions;
        }
      }
    }

    const activeLeft = Math.max(0, activeTotal - activeDone);
    const computedDailyTarget = activeLeft === 0 ? 0 : Math.ceil(activeLeft / daysLeftToTarget);
    const dailyTarget = settings?.daily_goal_override ? Number(settings.daily_goal_override) : computedDailyTarget;

    const [[todayRow]] = await pool.query(
      'SELECT COALESCE(SUM(questions_delta), 0) AS done_today FROM exam_daily_progress_logs WHERE user_id = ? AND log_date = ?',
      [userId, today]
    );
    const doneToday = Math.max(0, Number(todayRow?.done_today || 0));

    const subjects = Array.from(subjectMap.values()).map((s) => ({
      ...s,
      active_left: Math.max(0, s.active_total - s.active_done),
      percent: s.active_total > 0 ? Math.round((s.active_done / s.active_total) * 100) : 0,
    }));

    res.json({
      today,
      settings: {
        student_name: settings?.student_name || req.user.name || 'Student',
        target_completion_date: targetDate,
        exam_start_date: examDate,
        daily_goal_override: settings?.daily_goal_override || null,
      },
      days_left_to_target: daysLeftToTarget,
      days_left_to_exam: daysLeftToExam,
      active_total: activeTotal,
      active_done: activeDone,
      active_left: activeLeft,
      overall_percent: activeTotal > 0 ? Math.round((activeDone / activeTotal) * 100) : 0,
      skipped_total: skippedTotal,
      active_lessons: activeLessons,
      skipped_lessons: skippedLessons,
      daily_target: dailyTarget,
      computed_daily_target: computedDailyTarget,
      done_today: doneToday,
      left_today: Math.max(0, dailyTarget - doneToday),
      subjects,
    });
  } catch (err) {
    console.error('[GET /api/exam/dashboard/summary]', err);
    res.status(500).json({ error: 'Failed to load dashboard summary' });
  }
});

// PUT /api/exam/dashboard/target-date
router.put('/target-date', async (req, res) => {
  try {
    const userId = req.user.id;
    const { target_completion_date } = req.body;

    if (!target_completion_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(target_completion_date))) {
      return res.status(400).json({ error: 'Valid target_completion_date (YYYY-MM-DD) is required' });
    }

    const [[existing]] = await pool.query('SELECT id FROM exam_study_settings WHERE user_id = ?', [userId]);
    if (existing) {
      await pool.query(
        'UPDATE exam_study_settings SET target_completion_date = ? WHERE user_id = ?',
        [target_completion_date, userId]
      );
    } else {
      await pool.query(
        `INSERT INTO exam_study_settings (user_id, student_name, target_completion_date, exam_start_date, daily_goal_override)
         VALUES (?, ?, ?, '2027-02-15', NULL)`,
        [userId, req.user.name || 'Student', target_completion_date]
      );
    }

    const [[updated]] = await pool.query('SELECT * FROM exam_study_settings WHERE user_id = ?', [userId]);
    res.json(updated);
  } catch (err) {
    console.error('[PUT /api/exam/dashboard/target-date]', err);
    res.status(500).json({ error: 'Failed to update target date' });
  }
});

export default router;
