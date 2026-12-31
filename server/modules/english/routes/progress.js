import { Router } from 'express';
import pool from '../../../config/db.js';
import { requireAuth, requireAdmin } from '../../../middleware/auth.js';
import { checkAndNotifyDueRevisions } from '../utils/revisionNotifications.js';

const router = Router();

router.get('/categories', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    await checkAndNotifyDueRevisions(userId);

    const [categories] = await pool.query('SELECT id, name, slug, icon, description FROM eng_categories ORDER BY id ASC');
    const [lessons] = await pool.query(
      'SELECT id, category_id, requires_revision, revision_count, revision_intervals FROM eng_lessons WHERE status = 1'
    );
    const [revisions] = await pool.query(
      'SELECT lesson_id, current_stage, max_stages, next_unlock_at, is_fully_completed FROM eng_student_lesson_revisions WHERE user_id = ?',
      [userId]
    );
    const [completions] = await pool.query(
      'SELECT lesson_id FROM eng_lesson_completions WHERE user_id = ? AND completed = 1',
      [userId]
    );

    const completedSet = new Set(completions.map((c) => c.lesson_id));
    const revMap = new Map(revisions.map((r) => [r.lesson_id, r]));
    const now = new Date();

    const categoryStats = categories.map((cat) => {
      const catLessons = lessons.filter((l) => l.category_id === cat.id);
      let totalPossibleReads = 0;
      let completedReads = 0;
      let completedLessons = 0;
      let inProgressLessons = 0;
      let revisionsDueCount = 0;

      for (const lesson of catLessons) {
        if (lesson.requires_revision === 0) continue;
        const maxStages = lesson.revision_count || 4;
        totalPossibleReads += maxStages;

        const rev = revMap.get(lesson.id);
        if (rev) {
          const currentStage = rev.current_stage || 0;
          completedReads += Math.min(currentStage, maxStages);
          const isLessonCompleted = Boolean(rev.is_fully_completed || currentStage >= maxStages);
          if (isLessonCompleted) completedLessons++;
          else if (currentStage > 0) inProgressLessons++;
          if (!isLessonCompleted && rev.next_unlock_at && new Date(rev.next_unlock_at) <= now && currentStage > 0) {
            revisionsDueCount++;
          }
        } else if (completedSet.has(lesson.id)) {
          completedReads += 1;
          if (maxStages <= 1) completedLessons++;
          else inProgressLessons++;
        }
      }

      const percentage = totalPossibleReads > 0 ? Math.min(100, Math.round((completedReads / totalPossibleReads) * 100)) : 0;
      return {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon || '📚',
        description: cat.description || '',
        total_lessons: catLessons.length,
        completed_lessons: completedLessons,
        in_progress_lessons: inProgressLessons,
        total_possible_reads: totalPossibleReads,
        completed_reads: completedReads,
        percentage,
        revisions_due_count: revisionsDueCount,
      };
    });

    const totalPossibleAll = categoryStats.reduce((sum, c) => sum + c.total_possible_reads, 0);
    const completedReadsAll = categoryStats.reduce((sum, c) => sum + c.completed_reads, 0);
    res.json({
      categories: categoryStats,
      overall_percentage: totalPossibleAll > 0 ? Math.min(100, Math.round((completedReadsAll / totalPossibleAll) * 100)) : 0,
      total_revisions_due: categoryStats.reduce((sum, c) => sum + c.revisions_due_count, 0),
      total_lessons_mastered: categoryStats.reduce((sum, c) => sum + c.completed_lessons, 0),
    });
  } catch (err) {
    console.error('Fetch category progress error:', err);
    res.status(500).json({ error: 'Failed to fetch category progress.' });
  }
});

router.get('/lessons', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const [lessons] = await pool.query('SELECT id, requires_revision, revision_count FROM eng_lessons WHERE status = 1');
    const [revisions] = await pool.query(
      'SELECT lesson_id, current_stage, max_stages, next_unlock_at, is_fully_completed FROM eng_student_lesson_revisions WHERE user_id = ?',
      [userId]
    );
    const [completions] = await pool.query(
      'SELECT lesson_id FROM eng_lesson_completions WHERE user_id = ? AND completed = 1',
      [userId]
    );

    const completedSet = new Set(completions.map((c) => c.lesson_id));
    const revMap = new Map(revisions.map((r) => [r.lesson_id, r]));
    const now = new Date();
    const progressByLesson = {};

    for (const lesson of lessons) {
      const requiresRev = lesson.requires_revision !== 0;
      if (!requiresRev) {
        progressByLesson[lesson.id] = {
          lesson_id: lesson.id,
          requires_revision: false,
          current_stage: 0,
          max_stages: 0,
          is_fully_completed: false,
          is_unlocked: false,
          next_unlock_at: null,
        };
        continue;
      }
      const maxStages = lesson.revision_count || 4;
      const rev = revMap.get(lesson.id);
      let currentStage = rev ? rev.current_stage || 0 : 0;
      let isFullyCompleted = Boolean(rev?.is_fully_completed || currentStage >= maxStages);
      const nextUnlockAt = rev?.next_unlock_at || null;
      if (!rev && completedSet.has(lesson.id)) {
        currentStage = 1;
        isFullyCompleted = maxStages <= 1;
      }
      let isUnlocked = false;
      if (currentStage === 0) isUnlocked = true;
      else if (currentStage < maxStages) isUnlocked = !nextUnlockAt || new Date(nextUnlockAt) <= now;

      progressByLesson[lesson.id] = {
        lesson_id: lesson.id,
        requires_revision: requiresRev,
        current_stage: Math.min(currentStage, maxStages),
        max_stages: maxStages,
        is_fully_completed: isFullyCompleted,
        is_unlocked: isUnlocked,
        next_unlock_at: nextUnlockAt,
      };
    }

    res.json(progressByLesson);
  } catch (err) {
    console.error('Fetch lesson progress map error:', err);
    res.status(500).json({ error: 'Failed to fetch lesson progress.' });
  }
});

router.get('/admin/students', requireAdmin, async (_req, res) => {
  try {
    const [students] = await pool.query(
      'SELECT id, name, email AS email_address, profile_icon, created_at FROM users WHERE (role IS NULL OR role NOT IN (1, 2)) ORDER BY name ASC'
    );
    const [lessons] = await pool.query('SELECT id, requires_revision, revision_count FROM eng_lessons WHERE status = 1');

    const totalLessons = lessons.filter((l) => l.requires_revision !== 0).length;
    const lessonMaxMap = new Map();
    let totalPossibleReads = 0;
    for (const l of lessons) {
      if (l.requires_revision === 0) continue;
      const maxStages = l.revision_count || 4;
      lessonMaxMap.set(l.id, maxStages);
      totalPossibleReads += maxStages;
    }

    const [revisions] = await pool.query(
      'SELECT user_id, lesson_id, current_stage, is_fully_completed, updated_at FROM eng_student_lesson_revisions'
    );
    const [completions] = await pool.query(
      'SELECT user_id, lesson_id, updated_at FROM eng_lesson_completions WHERE completed = 1'
    );
    const [notesCounts] = await pool.query('SELECT user_id, COUNT(*) as cnt FROM eng_notes GROUP BY user_id');
    const notesMap = new Map(notesCounts.map((r) => [r.user_id, Number(r.cnt)]));
    const [commentsCounts] = await pool.query('SELECT user_id, COUNT(*) as cnt FROM eng_lesson_comments GROUP BY user_id');
    const commentsMap = new Map(commentsCounts.map((r) => [r.user_id, Number(r.cnt)]));

    const result = students.map((student) => {
      const studentRevs = revisions.filter((r) => r.user_id === student.id && lessonMaxMap.has(r.lesson_id));
      const revLessonIds = new Set(studentRevs.map((r) => r.lesson_id));
      const studentLegacyComps = completions.filter(
        (c) => c.user_id === student.id && lessonMaxMap.has(c.lesson_id) && !revLessonIds.has(c.lesson_id)
      );

      let completedReads = 0;
      let completedLessons = 0;
      let inProgressLessons = 0;
      let lastActivityAt = null;

      for (const rev of studentRevs) {
        const maxStages = lessonMaxMap.get(rev.lesson_id) || 4;
        const stage = Math.min(rev.current_stage || 0, maxStages);
        completedReads += stage;
        if (rev.is_fully_completed || stage >= maxStages) completedLessons++;
        else if (stage > 0) inProgressLessons++;
        if (rev.updated_at && (!lastActivityAt || new Date(rev.updated_at) > new Date(lastActivityAt))) {
          lastActivityAt = rev.updated_at;
        }
      }
      for (const comp of studentLegacyComps) {
        const maxStages = lessonMaxMap.get(comp.lesson_id) || 4;
        completedReads += 1;
        if (maxStages <= 1) completedLessons++;
        else inProgressLessons++;
        if (comp.updated_at && (!lastActivityAt || new Date(comp.updated_at) > new Date(lastActivityAt))) {
          lastActivityAt = comp.updated_at;
        }
      }

      return {
        id: student.id,
        name: student.name,
        email_address: student.email_address,
        profile_icon: student.profile_icon || 'user',
        created_at: student.created_at,
        overall_percentage: totalPossibleReads > 0 ? Math.min(100, Math.round((completedReads / totalPossibleReads) * 100)) : 0,
        completed_lessons: completedLessons,
        in_progress_lessons: inProgressLessons,
        total_lessons: totalLessons,
        completed_reads: completedReads,
        total_possible_reads: totalPossibleReads,
        notes_count: notesMap.get(student.id) || 0,
        comments_count: commentsMap.get(student.id) || 0,
        last_activity_at: lastActivityAt,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Admin fetch students progress error:', err);
    res.status(500).json({ error: 'Failed to fetch students progress.' });
  }
});

router.get('/admin/students/:studentId', requireAdmin, async (req, res) => {
  try {
    const { studentId } = req.params;
    const [users] = await pool.query(
      'SELECT id, name, email AS email_address, profile_icon, created_at FROM users WHERE id = ? AND (role IS NULL OR role NOT IN (1, 2))',
      [studentId]
    );
    if (users.length === 0) return res.status(404).json({ error: 'Student not found.' });
    const student = users[0];

    const [categories] = await pool.query('SELECT id, name, slug, icon FROM eng_categories ORDER BY id ASC');
    const [lessons] = await pool.query(
      `SELECT l.id, l.title, l.lesson_date, l.category_id, l.requires_revision, l.revision_count,
              c.name as category_name, c.icon as category_icon
       FROM eng_lessons l
       LEFT JOIN eng_categories c ON l.category_id = c.id
       WHERE l.status = 1
       ORDER BY l.lesson_date DESC, l.id DESC`
    );
    const [revisions] = await pool.query(
      'SELECT lesson_id, current_stage, max_stages, next_unlock_at, is_fully_completed, completed_at, updated_at FROM eng_student_lesson_revisions WHERE user_id = ?',
      [studentId]
    );
    const revMap = new Map(revisions.map((r) => [r.lesson_id, r]));
    const [completions] = await pool.query(
      'SELECT lesson_id, completed_at, updated_at FROM eng_lesson_completions WHERE user_id = ? AND completed = 1',
      [studentId]
    );
    const compMap = new Map(completions.map((c) => [c.lesson_id, c]));
    const [notesRows] = await pool.query(
      'SELECT lesson_id, COUNT(*) as cnt FROM eng_notes WHERE user_id = ? AND lesson_id IS NOT NULL GROUP BY lesson_id',
      [studentId]
    );
    const notesMap = new Map(notesRows.map((r) => [r.lesson_id, Number(r.cnt)]));
    const [commentsRows] = await pool.query(
      'SELECT lesson_id, COUNT(*) as cnt FROM eng_lesson_comments WHERE user_id = ? GROUP BY lesson_id',
      [studentId]
    );
    const commentsMap = new Map(commentsRows.map((r) => [r.lesson_id, Number(r.cnt)]));

    const lessonDetails = lessons.map((l) => {
      const requiresRev = l.requires_revision !== 0;
      const maxStages = requiresRev ? (l.revision_count || 4) : 0;
      const rev = revMap.get(l.id);
      const comp = !rev ? compMap.get(l.id) : null;
      const currentStage = !requiresRev ? 0 : rev ? Math.min(rev.current_stage || 0, maxStages) : comp ? 1 : 0;
      const isFullyCompleted = requiresRev && Boolean(rev?.is_fully_completed || currentStage >= maxStages);

      return {
        lesson_id: l.id,
        title: l.title,
        lesson_date: l.lesson_date,
        category_id: l.category_id,
        category_name: l.category_name || 'Uncategorized',
        category_icon: l.category_icon || '📚',
        requires_revision: requiresRev,
        current_stage: currentStage,
        max_stages: maxStages,
        is_fully_completed: isFullyCompleted,
        next_unlock_at: rev?.next_unlock_at || null,
        completed_at: rev?.completed_at || comp?.completed_at || null,
        updated_at: rev?.updated_at || comp?.updated_at || null,
        notes_count: notesMap.get(l.id) || 0,
        comments_count: commentsMap.get(l.id) || 0,
      };
    });

    const categoryDetails = categories.map((cat) => {
      const catLessons = lessonDetails.filter((l) => l.category_id === cat.id && l.requires_revision);
      const totalPossibleReads = catLessons.reduce((sum, l) => sum + l.max_stages, 0);
      const completedReads = catLessons.reduce((sum, l) => sum + l.current_stage, 0);
      return {
        id: cat.id,
        name: cat.name,
        icon: cat.icon || '📚',
        total_lessons: catLessons.length,
        completed_lessons: catLessons.filter((l) => l.is_fully_completed).length,
        completed_reads: completedReads,
        total_possible_reads: totalPossibleReads,
        percentage: totalPossibleReads > 0 ? Math.min(100, Math.round((completedReads / totalPossibleReads) * 100)) : 0,
      };
    });

    res.json({ student, categories: categoryDetails, lessons: lessonDetails });
  } catch (err) {
    console.error('Admin fetch single student progress error:', err);
    res.status(500).json({ error: 'Failed to fetch student progress details.' });
  }
});

router.get('/leaderboard', requireAuth, async (req, res) => {
  try {
    const filterCatId = req.query.category_id ? parseInt(String(req.query.category_id), 10) : null;
    const [categories] = await pool.query('SELECT id, name, slug, icon FROM eng_categories ORDER BY id ASC');
    const [students] = await pool.query(
      'SELECT id, name, profile_icon FROM users WHERE (role IS NULL OR role NOT IN (1, 2)) ORDER BY name ASC'
    );

    let lessonsSql = 'SELECT id, category_id, requires_revision, revision_count FROM eng_lessons WHERE status = 1 AND requires_revision != 0';
    const lessonParams = [];
    if (filterCatId) {
      lessonsSql += ' AND category_id = ?';
      lessonParams.push(filterCatId);
    }
    const [lessons] = await pool.query(lessonsSql, lessonParams);

    const lessonMaxMap = new Map();
    let totalPossibleReads = 0;
    for (const l of lessons) {
      const maxStages = l.revision_count || 4;
      lessonMaxMap.set(l.id, maxStages);
      totalPossibleReads += maxStages;
    }

    const [revisions] = await pool.query(
      'SELECT user_id, lesson_id, current_stage, is_fully_completed, updated_at FROM eng_student_lesson_revisions'
    );
    const [completions] = await pool.query(
      'SELECT user_id, lesson_id, updated_at FROM eng_lesson_completions WHERE completed = 1'
    );
    const [notesCounts] = await pool.query('SELECT user_id, COUNT(*) as cnt FROM eng_notes GROUP BY user_id');
    const notesMap = new Map(notesCounts.map((r) => [r.user_id, Number(r.cnt)]));
    const [commentsCounts] = await pool.query('SELECT user_id, COUNT(*) as cnt FROM eng_lesson_comments GROUP BY user_id');
    const commentsMap = new Map(commentsCounts.map((r) => [r.user_id, Number(r.cnt)]));

    const entries = students.map((student) => {
      const studentRevs = revisions.filter((r) => r.user_id === student.id && lessonMaxMap.has(r.lesson_id));
      const revLessonIds = new Set(studentRevs.map((r) => r.lesson_id));
      const studentLegacyComps = completions.filter(
        (c) => c.user_id === student.id && lessonMaxMap.has(c.lesson_id) && !revLessonIds.has(c.lesson_id)
      );

      let completedReads = 0;
      let completedLessons = 0;
      let inProgressLessons = 0;
      let lastActivityAt = null;

      for (const rev of studentRevs) {
        const maxStages = lessonMaxMap.get(rev.lesson_id) || 4;
        const stage = Math.min(rev.current_stage || 0, maxStages);
        completedReads += stage;
        if (rev.is_fully_completed || stage >= maxStages) completedLessons++;
        else if (stage > 0) inProgressLessons++;
        if (rev.updated_at && (!lastActivityAt || new Date(rev.updated_at) > new Date(lastActivityAt))) {
          lastActivityAt = rev.updated_at;
        }
      }
      for (const comp of studentLegacyComps) {
        const maxStages = lessonMaxMap.get(comp.lesson_id) || 4;
        completedReads += 1;
        if (maxStages <= 1) completedLessons++;
        else inProgressLessons++;
        if (comp.updated_at && (!lastActivityAt || new Date(comp.updated_at) > new Date(lastActivityAt))) {
          lastActivityAt = comp.updated_at;
        }
      }

      return {
        id: student.id,
        name: student.name,
        profile_icon: student.profile_icon || 'user',
        is_current_user: student.id === req.user.id,
        overall_percentage: totalPossibleReads > 0 ? Math.min(100, Math.round((completedReads / totalPossibleReads) * 100)) : 0,
        completed_reads: completedReads,
        total_possible_reads: totalPossibleReads,
        completed_lessons: completedLessons,
        in_progress_lessons: inProgressLessons,
        total_lessons: lessons.length,
        notes_count: notesMap.get(student.id) || 0,
        comments_count: commentsMap.get(student.id) || 0,
        last_activity_at: lastActivityAt,
      };
    });

    entries.sort((a, b) => {
      if (b.completed_reads !== a.completed_reads) return b.completed_reads - a.completed_reads;
      if (b.overall_percentage !== a.overall_percentage) return b.overall_percentage - a.overall_percentage;
      if (b.completed_lessons !== a.completed_lessons) return b.completed_lessons - a.completed_lessons;
      const bEngage = b.notes_count + b.comments_count;
      const aEngage = a.notes_count + a.comments_count;
      if (bEngage !== aEngage) return bEngage - aEngage;
      return a.name.localeCompare(b.name);
    });

    const leaderboard = entries.map((entry, idx) => ({ rank: idx + 1, ...entry }));
    const currentUserEntry = leaderboard.find((e) => e.is_current_user) || null;
    res.json({ leaderboard, categories, current_user_rank: currentUserEntry?.rank || null, total_students: leaderboard.length });
  } catch (err) {
    console.error('Fetch leaderboard error:', err);
    res.status(500).json({ error: 'Failed to fetch leaderboard.' });
  }
});

function getISTDateKey(val) {
  if (typeof val === 'string') {
    const m = val.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(val instanceof Date ? val : new Date(val));
}

function formatShortISTDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });
}

router.get('/leaderboard-history', requireAuth, async (req, res) => {
  try {
    const numDays = Math.min(30, Math.max(7, parseInt(String(req.query.days || '7'), 10) || 7));
    const filterCatId = req.query.category_id ? parseInt(String(req.query.category_id), 10) : null;

    const [students] = await pool.query(
      'SELECT id, name, profile_icon FROM users WHERE (role IS NULL OR role NOT IN (1, 2)) ORDER BY name ASC'
    );
    let lessonsSql = 'SELECT id, requires_revision, revision_count FROM eng_lessons WHERE status = 1 AND requires_revision != 0';
    const lessonParams = [];
    if (filterCatId) {
      lessonsSql += ' AND category_id = ?';
      lessonParams.push(filterCatId);
    }
    const [lessons] = await pool.query(lessonsSql, lessonParams);
    const lessonMaxMap = new Map(lessons.map((l) => [l.id, l.revision_count || 4]));

    const [revisions] = await pool.query('SELECT user_id, lesson_id, current_stage FROM eng_student_lesson_revisions');
    const [completions] = await pool.query('SELECT user_id, lesson_id FROM eng_lesson_completions WHERE completed = 1');

    const dateKeys = [];
    const nowMs = Date.now();
    for (let i = numDays - 1; i >= 0; i--) {
      dateKeys.push(getISTDateKey(new Date(nowMs - i * 86400000)));
    }
    const startDateKey = dateKeys[0];

    const [logs] = await pool.query(
      `SELECT user_id, resource_id, created_at
       FROM eng_activity_logs
       WHERE resource_type = 'lesson' AND action = 'create'
         AND details LIKE 'Completed % Read%'
         AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [numDays + 1]
    );

    const dailyByUser = new Map();
    for (const log of logs) {
      const lessonId = Number(log.resource_id);
      if (!lessonMaxMap.has(lessonId)) continue;
      const key = getISTDateKey(log.created_at);
      if (key < startDateKey) continue;
      if (!dailyByUser.has(log.user_id)) dailyByUser.set(log.user_id, new Map());
      const userDays = dailyByUser.get(log.user_id);
      userDays.set(key, (userDays.get(key) || 0) + 1);
    }

    const series = students.map((student) => {
      const studentRevs = revisions.filter((r) => r.user_id === student.id && lessonMaxMap.has(r.lesson_id));
      const revLessonIds = new Set(studentRevs.map((r) => r.lesson_id));
      const studentLegacyComps = completions.filter(
        (c) => c.user_id === student.id && lessonMaxMap.has(c.lesson_id) && !revLessonIds.has(c.lesson_id)
      );

      let currentReads = 0;
      for (const rev of studentRevs) {
        currentReads += Math.min(rev.current_stage || 0, lessonMaxMap.get(rev.lesson_id) || 4);
      }
      currentReads += studentLegacyComps.length;

      const userDays = dailyByUser.get(student.id) || new Map();
      const points = new Array(dateKeys.length);
      let running = currentReads;
      for (let i = dateKeys.length - 1; i >= 0; i--) {
        const daily = userDays.get(dateKeys[i]) || 0;
        points[i] = { date: dateKeys[i], daily, cumulative: Math.max(0, running) };
        running = Math.max(0, running - daily);
      }

      return {
        id: student.id,
        name: student.name,
        profile_icon: student.profile_icon || 'user',
        is_current_user: student.id === req.user.id,
        current_reads: currentReads,
        points,
      };
    });

    series.sort((a, b) => b.current_reads - a.current_reads || a.name.localeCompare(b.name));
    res.json({ days: numDays, dates: dateKeys.map((key) => ({ key, label: formatShortISTDate(key) })), series });
  } catch (err) {
    console.error('Fetch leaderboard history error:', err);
    res.status(500).json({ error: 'Failed to fetch leaderboard progress history.' });
  }
});

function countWords(text) {
  if (!text) return 0;
  const trimmed = String(text).trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

router.get('/leaderboard-typing-history', requireAuth, async (req, res) => {
  try {
    const numDays = Math.min(30, Math.max(7, parseInt(String(req.query.days || '7'), 10) || 7));
    const filterCatId = req.query.category_id ? parseInt(String(req.query.category_id), 10) : null;

    const [students] = await pool.query(
      'SELECT id, name, profile_icon FROM users WHERE (role IS NULL OR role NOT IN (1, 2)) ORDER BY name ASC'
    );
    let categoryLessonIds = null;
    if (filterCatId) {
      const [catLessons] = await pool.query('SELECT id FROM eng_lessons WHERE status = 1 AND category_id = ?', [filterCatId]);
      categoryLessonIds = new Set(catLessons.map((l) => l.id));
    }

    const [notesRows] = await pool.query('SELECT user_id, lesson_id, content, created_at FROM eng_notes');
    const [commentRows] = await pool.query('SELECT user_id, lesson_id, content, created_at FROM eng_lesson_comments');
    const [aiRows] = await pool.query("SELECT user_id, lesson_id, content, created_at FROM eng_lesson_chat_messages WHERE role = 'user'");

    const dateKeys = [];
    const nowMs = Date.now();
    for (let i = numDays - 1; i >= 0; i--) {
      dateKeys.push(getISTDateKey(new Date(nowMs - i * 86400000)));
    }
    const startDateKey = dateKeys[0];

    const totalByUser = new Map();
    const breakdownByUser = new Map();
    const dailyByUser = new Map();

    const recordRows = (rows, sourceKey) => {
      for (const row of rows) {
        if (categoryLessonIds && !categoryLessonIds.has(row.lesson_id)) continue;
        const len = countWords(row.content);
        if (len <= 0) continue;
        totalByUser.set(row.user_id, (totalByUser.get(row.user_id) || 0) + len);
        if (!breakdownByUser.has(row.user_id)) breakdownByUser.set(row.user_id, { notes: 0, comments: 0, ai: 0 });
        breakdownByUser.get(row.user_id)[sourceKey] += len;
        const key = getISTDateKey(row.created_at);
        if (key >= startDateKey) {
          if (!dailyByUser.has(row.user_id)) dailyByUser.set(row.user_id, new Map());
          const userDays = dailyByUser.get(row.user_id);
          userDays.set(key, (userDays.get(key) || 0) + len);
        }
      }
    };

    recordRows(notesRows, 'notes');
    recordRows(commentRows, 'comments');
    recordRows(aiRows, 'ai');

    const series = students.map((student) => {
      const totalChars = totalByUser.get(student.id) || 0;
      const breakdown = breakdownByUser.get(student.id) || { notes: 0, comments: 0, ai: 0 };
      const userDays = dailyByUser.get(student.id) || new Map();
      const points = new Array(dateKeys.length);
      let running = totalChars;
      for (let i = dateKeys.length - 1; i >= 0; i--) {
        const daily = userDays.get(dateKeys[i]) || 0;
        points[i] = { date: dateKeys[i], daily, cumulative: Math.max(0, running) };
        running = Math.max(0, running - daily);
      }
      return {
        id: student.id,
        name: student.name,
        profile_icon: student.profile_icon || 'user',
        is_current_user: student.id === req.user.id,
        total_chars: totalChars,
        breakdown,
        points,
      };
    });

    series.sort((a, b) => b.total_chars - a.total_chars || a.name.localeCompare(b.name));
    res.json({ days: numDays, dates: dateKeys.map((key) => ({ key, label: formatShortISTDate(key) })), series });
  } catch (err) {
    console.error('Fetch leaderboard typing history error:', err);
    res.status(500).json({ error: 'Failed to fetch typing progress history.' });
  }
});

router.get('/teacher-coach', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const firstName = (req.user.name || 'Student').trim().split(/\s+/)[0];
    const todayKey = getISTDateKey(new Date());

    const diffDays = (laterKey, earlierKey) => {
      if (!earlierKey) return null;
      const [y1, m1, d1] = laterKey.split('-').map(Number);
      const [y2, m2, d2] = earlierKey.split('-').map(Number);
      return Math.max(0, Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000));
    };

    const [notesRows] = await pool.query('SELECT content, created_at FROM eng_notes WHERE user_id = ?', [userId]);
    const [commentRows] = await pool.query('SELECT content, created_at FROM eng_lesson_comments WHERE user_id = ?', [userId]);
    const [aiRows] = await pool.query(
      "SELECT content, created_at FROM eng_lesson_chat_messages WHERE user_id = ? AND role = 'user'",
      [userId]
    );

    const sevenDaysAgoKey = getISTDateKey(new Date(Date.now() - 6 * 86400000));
    let totalWordsAllTime = 0;
    let wordsLast7Days = 0;
    let latestWordDateKey = null;

    for (const row of [...notesRows, ...commentRows, ...aiRows]) {
      const w = countWords(row.content);
      if (w <= 0) continue;
      totalWordsAllTime += w;
      const key = getISTDateKey(row.created_at);
      if (!latestWordDateKey || key > latestWordDateKey) latestWordDateKey = key;
      if (key >= sevenDaysAgoKey) wordsLast7Days += w;
    }
    const daysSinceLastWord = diffDays(todayKey, latestWordDateKey);

    const [lessons] = await pool.query(
      'SELECT id, title, requires_revision, revision_count FROM eng_lessons WHERE status = 1 AND requires_revision != 0 ORDER BY lesson_date DESC, id DESC'
    );
    const lessonMap = new Map(lessons.map((l) => [l.id, l]));
    const [revs] = await pool.query(
      'SELECT lesson_id, current_stage, next_unlock_at, is_fully_completed, updated_at FROM eng_student_lesson_revisions WHERE user_id = ?',
      [userId]
    );

    const now = new Date();
    let totalReadsCompleted = 0;
    let latestReadDateKey = null;
    const dueLessons = [];

    for (const r of revs) {
      const lesson = lessonMap.get(r.lesson_id);
      if (!lesson) continue;
      const maxStages = lesson.revision_count || 4;
      const stage = Math.min(r.current_stage || 0, maxStages);
      totalReadsCompleted += stage;
      if (r.updated_at) {
        const key = getISTDateKey(r.updated_at);
        if (!latestReadDateKey || key > latestReadDateKey) latestReadDateKey = key;
      }
      const isCompleted = Boolean(r.is_fully_completed || stage >= maxStages);
      if (!isCompleted && stage > 0 && r.next_unlock_at && new Date(r.next_unlock_at) <= now) {
        dueLessons.push({ id: lesson.id, title: lesson.title, nextStage: stage + 1 });
      }
    }

    const daysSinceLastRead = diffDays(todayKey, latestReadDateKey);
    const daysInactive =
      daysSinceLastWord !== null && daysSinceLastRead !== null
        ? Math.min(daysSinceLastWord, daysSinceLastRead)
        : daysSinceLastWord ?? daysSinceLastRead;

    const [students] = await pool.query('SELECT id FROM users WHERE (role IS NULL OR role NOT IN (1, 2))');
    const [allRevs] = await pool.query('SELECT user_id, lesson_id, current_stage FROM eng_student_lesson_revisions');
    const [allComps] = await pool.query('SELECT user_id, lesson_id FROM eng_lesson_completions WHERE completed = 1');

    const readsByUser = new Map(students.map((s) => [s.id, 0]));
    const userLessonSeen = new Map();

    for (const r of allRevs) {
      const l = lessonMap.get(r.lesson_id);
      if (!l || !readsByUser.has(r.user_id)) continue;
      readsByUser.set(r.user_id, readsByUser.get(r.user_id) + Math.min(r.current_stage || 0, l.revision_count || 4));
      if (!userLessonSeen.has(r.user_id)) userLessonSeen.set(r.user_id, new Set());
      userLessonSeen.get(r.user_id).add(r.lesson_id);
    }
    for (const c of allComps) {
      if (!lessonMap.has(c.lesson_id) || !readsByUser.has(c.user_id)) continue;
      if (userLessonSeen.get(c.user_id)?.has(c.lesson_id)) continue;
      readsByUser.set(c.user_id, readsByUser.get(c.user_id) + 1);
    }

    const sortedScores = [...readsByUser.entries()].sort((a, b) => b[1] - a[1]);
    const rankIndex = sortedScores.findIndex(([id]) => id === userId);
    const rank = rankIndex >= 0 ? rankIndex + 1 : null;
    const topReads = sortedScores[0]?.[1] || 0;
    const myTotalReads = readsByUser.get(userId) || 0;
    const readsBehind = Math.max(0, topReads - myTotalReads);
    const latestLesson = lessons[0] || null;

    let tone = 'praise';
    let message = '';
    let tip = '';
    let cta = latestLesson
      ? { label: 'Open Latest Class', link: `/english/lessons/${latestLesson.id}` }
      : { label: 'Explore Lessons', link: '/english/lessons' };

    if (totalReadsCompleted === 0 && totalWordsAllTime === 0) {
      tone = 'welcome';
      message = `Welcome to class, ${firstName}! Aapne abhi tak apna pehla lesson ya note start nahi kiya hai. Aaj ki Latest Class kholo, ek chhota sa note likho, aur discussion mein hello bolo!`;
      tip = 'Tip: Roz sirf 2–3 sentences likhne se English bolne ka confidence bahut jaldi badhta hai.';
    } else if (daysSinceLastWord !== null && daysSinceLastWord >= 2) {
      tone = 'nudge';
      message = `Hi ${firstName}, aap bahut achha perform kar rahe the (${totalWordsAllTime.toLocaleString()} words likhe aur ${myTotalReads} reads complete kiye!), lekin pichle ${daysSinceLastWord} din se aapne ek bhi word nahi likha. Apna flow mat todo — aaj kam se kam ek chhota note likho ya AI Tutor mein ek sentence practice karo!`;
      tip =
        dueLessons.length > 0
          ? `Aapke ${dueLessons.length} revision ${dueLessons.length === 1 ? 'read' : 'reads'} bhi unlock ho chuke hain.`
          : 'Aaj sirf 5 minute likhne se bhi aapki English sharp rahegi.';
      if (dueLessons.length > 0) {
        cta = { label: `Revise "${dueLessons[0].title.slice(0, 26)}..."`, link: `/english/lessons/${dueLessons[0].id}` };
      }
    } else if (daysInactive !== null && daysInactive >= 2) {
      tone = 'nudge';
      message = `Hey ${firstName}! Aapka progress bahut achha chal raha tha (${myTotalReads} reads complete!), par pichle ${daysInactive} din se aap class mein nahi aaye. Aaj wapas shuru karo taaki aap peeche na reh jao!`;
      tip = rank && rank > 1 ? `Abhi aap #${rank} par ho — #1 se sirf ${readsBehind} reads peeche!` : 'Roz thoda-thoda practice karna hi asli secret hai!';
    } else if (dueLessons.length > 0) {
      tone = 'revision';
      message = `Class mein welcome, ${firstName}! Aaj aapke ${dueLessons.length} revision ${dueLessons.length === 1 ? 'read' : 'reads'} unlock ho gaye hain ("${dueLessons[0].title}"). Time par revise karne se words aur sentences hamesha ke liye yaad ho jaate hain!`;
      tip = `Pichle 7 din mein aapne ${wordsLast7Days.toLocaleString()} words likhe hain — bas aise hi lage raho!`;
      cta = {
        label: `Complete ${dueLessons[0].nextStage}${dueLessons[0].nextStage === 2 ? 'nd' : dueLessons[0].nextStage === 3 ? 'rd' : 'th'} Read`,
        link: `/english/lessons/${dueLessons[0].id}`,
      };
    } else if (rank === 1) {
      tone = 'praise';
      message = `Kamaal kar diya, ${firstName}! Aap #1 par class ko lead kar rahe ho — ${myTotalReads} reads aur is hafte ${wordsLast7Days.toLocaleString()} words likh chuke ho. Aise hi AI Tutor mein practice karte raho aur classmates ki help karo!`;
      tip = 'Neeche Akib Sir ke saath ek 5-turn English roleplay try karo.';
      cta = { label: 'View Leaderboard', link: '/english/leaderboard' };
    } else {
      tone = 'praise';
      message = `Bahut badhiya consistency, ${firstName}! Is hafte aapne ${wordsLast7Days.toLocaleString()} words likhe aur total ${myTotalReads} reads complete kiye${rank ? ` (Class Rank #${rank})` : ''}. ${readsBehind > 0 ? `#1 se aap sirf ${readsBehind} ${readsBehind === 1 ? 'read' : 'reads'} peeche ho — thoda aur push karo!` : 'Aise hi roz practice karte raho!'}`;
      tip = 'Classroom Discussion mein apne 2–3 example sentences zaroor share karo.';
      cta = { label: 'View Leaderboard', link: '/english/leaderboard' };
    }

    res.json({
      greeting: `Hi ${firstName},`,
      tone,
      message,
      tip,
      cta,
      today_ist: todayKey,
      stats: {
        rank,
        total_students: students.length,
        words_last_7_days: wordsLast7Days,
        total_words: totalWordsAllTime,
        days_inactive: daysInactive ?? 0,
        days_since_last_word: daysSinceLastWord ?? 0,
        revisions_due: dueLessons.length,
      },
    });
  } catch (err) {
    console.error('Teacher coach error:', err);
    res.status(500).json({ error: 'Failed to generate classroom check-in.' });
  }
});

export default router;
