import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pool, { testConnection } from '../server/config/db.js';
import { ensureSpaceSchema } from '../server/config/migrations.js';
import { provisionAllUserDefaults } from '../server/utils/userProvisioning.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env'), override: true });
dotenv.config();

const RETAINED_EMAILS = new Set([
  'star@gmail.com',
  'akibu.pronto@gmail.com',
  'dancytailsofficial@gmail.com',
]);

/**
 * Parses a MariaDB/MySQL dump file and extracts rows per table from INSERT INTO statements.
 */
function parseSqlDumpInserts(sqlText) {
  const tables = new Map();
  const insertHeaderRe = /INSERT INTO `([^`]+)`\s*\(([^)]+)\)\s*VALUES\s*/g;

  let match;
  while ((match = insertHeaderRe.exec(sqlText)) !== null) {
    const tableName = match[1];
    const columns = match[2].split(',').map((c) => c.trim().replace(/^`|`$/g, ''));
    let pos = insertHeaderRe.lastIndex;

    const rows = tables.get(tableName) || [];
    while (pos < sqlText.length) {
      while (pos < sqlText.length && /\s|,/.test(sqlText[pos])) {
        pos++;
      }
      if (sqlText[pos] === ';') {
        pos++;
        break;
      }
      if (sqlText[pos] !== '(') break;

      pos++; // skip '('
      const values = [];
      while (pos < sqlText.length) {
        while (pos < sqlText.length && /\s/.test(sqlText[pos])) pos++;

        let val;
        if (sqlText[pos] === "'") {
          pos++; // skip opening quote
          let str = '';
          while (pos < sqlText.length) {
            const ch = sqlText[pos];
            if (ch === '\\') {
              const next = sqlText[pos + 1];
              if (next === 'n') str += '\n';
              else if (next === 'r') str += '\r';
              else if (next === 't') str += '\t';
              else if (next === '0') str += '\0';
              else if (next === 'Z') str += '\x1a';
              else str += next ?? '';
              pos += 2;
            } else if (ch === "'" && sqlText[pos + 1] === "'") {
              str += "'";
              pos += 2;
            } else if (ch === "'") {
              pos++;
              break;
            } else {
              str += ch;
              pos++;
            }
          }
          val = str;
        } else {
          let token = '';
          while (pos < sqlText.length && sqlText[pos] !== ',' && sqlText[pos] !== ')') {
            token += sqlText[pos];
            pos++;
          }
          token = token.trim();
          if (token.toUpperCase() === 'NULL') val = null;
          else if (/^-?\d+(\.\d+)?$/.test(token)) val = Number(token);
          else val = token;
        }

        values.push(val);
        while (pos < sqlText.length && /\s/.test(sqlText[pos])) pos++;
        if (sqlText[pos] === ',') {
          pos++;
        } else if (sqlText[pos] === ')') {
          pos++;
          break;
        }
      }

      const rowObj = {};
      for (let i = 0; i < columns.length; i++) {
        rowObj[columns[i]] = values[i] !== undefined ? values[i] : null;
      }
      rows.push(rowObj);
    }

    tables.set(tableName, rows);
    insertHeaderRe.lastIndex = pos;
  }

  return tables;
}

function sqlLiteral(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  const escaped = String(v)
    .replace(/\\/g, '\\\\')
    .replace(/\0/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/'/g, "\\'");
  return `'${escaped}'`;
}

function buildInsertSql(tableName, columns, rows) {
  if (!rows || rows.length === 0) return '';
  const colSql = columns.map((c) => `\`${c}\``).join(', ');
  const valueTuples = rows.map((r) => `(${columns.map((c) => sqlLiteral(r[c])).join(', ')})`);
  return `INSERT INTO \`${tableName}\` (${colSql}) VALUES\n${valueTuples.join(',\n')};\n`;
}

export async function runLegacyMigration({ sqlOnly = false } = {}) {
  const engDumpPath = path.join(ROOT_DIR, 'z_doc/akibdemo_english.sql');
  const sankalpDumpPath = path.join(ROOT_DIR, 'z_doc/akibdemo_sankalp.sql');

  if (!fs.existsSync(engDumpPath) || !fs.existsSync(sankalpDumpPath)) {
    throw new Error('Missing z_doc/akibdemo_english.sql or z_doc/akibdemo_sankalp.sql');
  }

  const engData = parseSqlDumpInserts(fs.readFileSync(engDumpPath, 'utf8'));
  const sankalpData = parseSqlDumpInserts(fs.readFileSync(sankalpDumpPath, 'utf8'));

  // 1. Build unified user list & old->new ID maps
  const engUsers = engData.get('users') || [];
  const sankalpUsers = sankalpData.get('users') || [];

  const unifiedUsersByEmail = new Map();
  const engUserIdMap = new Map();
  const sankalpUserIdMap = new Map();

  let nextUserId = 1;

  for (const eu of engUsers) {
    const email = String(eu.email_address || '').trim().toLowerCase();
    if (!RETAINED_EMAILS.has(email)) continue;

    const newId = nextUserId++;
    engUserIdMap.set(eu.id, newId);
    unifiedUsersByEmail.set(email, {
      id: newId,
      name: eu.name,
      email,
      password_hash: eu.password_digest,
      legacy_alt_password_hash: null,
      plain_password: eu.plain_password || null,
      role: Number(eu.role ?? 0),
      profile_icon: eu.profile_icon || (Number(eu.role ?? 0) >= 1 ? 'shield' : 'user'),
      created_at: eu.created_at,
      updated_at: eu.updated_at,
    });
  }

  for (const su of sankalpUsers) {
    const email = String(su.email || '').trim().toLowerCase();
    if (!RETAINED_EMAILS.has(email)) continue;

    if (unifiedUsersByEmail.has(email)) {
      const existing = unifiedUsersByEmail.get(email);
      sankalpUserIdMap.set(su.id, existing.id);
      existing.legacy_alt_password_hash = su.password_hash;
      // Prefer full name from Sankalp if English name looks split/casual, or keep existing
      if (su.name && su.name.trim().length > existing.name.trim().length) {
        existing.name = su.name.trim();
      }
    } else {
      const newId = nextUserId++;
      sankalpUserIdMap.set(su.id, newId);
      unifiedUsersByEmail.set(email, {
        id: newId,
        name: su.name,
        email,
        password_hash: su.password_hash,
        legacy_alt_password_hash: null,
        plain_password: null,
        role: 0,
        profile_icon: 'user',
        created_at: su.created_at,
        updated_at: su.updated_at,
      });
    }
  }

  const unifiedUsers = Array.from(unifiedUsersByEmail.values());
  const adminFallbackId =
    unifiedUsers.find((u) => u.role === 2)?.id || unifiedUsers[0]?.id || 1;

  // 2. Transform English module rows
  const engCategories = engData.get('categories') || [];
  const engLessons = (engData.get('lessons') || []).map((l) => ({
    ...l,
    author_id: l.author_id && engUserIdMap.has(l.author_id) ? engUserIdMap.get(l.author_id) : adminFallbackId,
  }));
  const validEngLessonIds = new Set(engLessons.map((l) => l.id));

  const engLessonCompletions = (engData.get('lesson_completions') || [])
    .filter((r) => engUserIdMap.has(r.user_id) && validEngLessonIds.has(r.lesson_id))
    .map((r) => ({ ...r, user_id: engUserIdMap.get(r.user_id) }));

  const engRevisions = (engData.get('student_lesson_revisions') || [])
    .filter((r) => engUserIdMap.has(r.user_id) && validEngLessonIds.has(r.lesson_id))
    .map((r) => ({ ...r, user_id: engUserIdMap.get(r.user_id) }));

  const rawComments = (engData.get('lesson_comments') || []).filter(
    (r) => engUserIdMap.has(r.user_id) && validEngLessonIds.has(r.lesson_id)
  );
  const validCommentIds = new Set(rawComments.map((c) => c.id));
  const engComments = rawComments.map((c) => ({
    ...c,
    user_id: engUserIdMap.get(c.user_id),
    parent_id: c.parent_id && validCommentIds.has(c.parent_id) ? c.parent_id : null,
  }));

  const engChatSessions = (engData.get('chat_sessions') || [])
    .filter((r) => engUserIdMap.has(r.user_id))
    .map((r) => ({ ...r, user_id: engUserIdMap.get(r.user_id) }));
  const validSessionIds = new Set(engChatSessions.map((s) => s.id));

  const engChatMessages = (engData.get('lesson_chat_messages') || [])
    .filter(
      (r) =>
        engUserIdMap.has(r.user_id) &&
        (r.lesson_id === null || validEngLessonIds.has(r.lesson_id))
    )
    .map((r) => ({
      ...r,
      user_id: engUserIdMap.get(r.user_id),
      session_id: r.session_id && validSessionIds.has(r.session_id) ? r.session_id : null,
    }));

  const engNotes = (engData.get('notes') || [])
    .filter(
      (r) =>
        engUserIdMap.has(r.user_id) &&
        (r.lesson_id === null || validEngLessonIds.has(r.lesson_id))
    )
    .map((r) => ({ ...r, user_id: engUserIdMap.get(r.user_id) }));
  const validEngNoteIds = new Set(engNotes.map((n) => n.id));

  const engNoteShares = (engData.get('note_shares') || [])
    .filter((r) => engUserIdMap.has(r.user_id) && validEngNoteIds.has(r.note_id))
    .map((r) => ({ ...r, user_id: engUserIdMap.get(r.user_id) }));

  const engNotifications = (engData.get('notifications') || [])
    .filter((r) => engUserIdMap.has(r.user_id))
    .map((r) => ({
      ...r,
      user_id: engUserIdMap.get(r.user_id),
      actor_id: r.actor_id && engUserIdMap.has(r.actor_id) ? engUserIdMap.get(r.actor_id) : null,
      link:
        r.link && !String(r.link).startsWith('/english')
          ? `/english${String(r.link).startsWith('/') ? '' : '/'}${r.link}`
          : r.link,
    }));

  const engActivityLogs = (engData.get('activity_logs') || [])
    .filter((r) => engUserIdMap.has(r.user_id))
    .map((r) => ({ ...r, user_id: engUserIdMap.get(r.user_id) }));

  // 3. Transform Sankalp module rows
  const sankalpCategories = (sankalpData.get('categories') || [])
    .filter((r) => sankalpUserIdMap.has(r.user_id))
    .map((r) => ({ ...r, user_id: sankalpUserIdMap.get(r.user_id) }));
  const validSankalpCatIds = new Set(sankalpCategories.map((c) => c.id));

  const sankalpSubcategories = (sankalpData.get('subcategories') || []).filter((r) =>
    validSankalpCatIds.has(r.category_id)
  );
  const validSankalpSubcatIds = new Set(sankalpSubcategories.map((sc) => sc.id));

  const sankalps = (sankalpData.get('sankalps') || [])
    .filter((r) => sankalpUserIdMap.has(r.user_id))
    .map((r) => ({ ...r, user_id: sankalpUserIdMap.get(r.user_id) }));
  const validSankalpIds = new Set(sankalps.map((s) => s.id));

  const sankalpTasks = (sankalpData.get('tasks') || []).filter((r) =>
    validSankalpIds.has(r.sankalp_id)
  );
  const validSankalpTaskIds = new Set(sankalpTasks.map((t) => t.id));

  const sankalpSubtasks = (sankalpData.get('subtasks') || []).filter((r) =>
    validSankalpTaskIds.has(r.task_id)
  );
  const validSankalpSubtaskIds = new Set(sankalpSubtasks.map((st) => st.id));

  const sankalpTaskCompletions = (sankalpData.get('task_completions') || []).filter((r) =>
    validSankalpTaskIds.has(r.task_id)
  );
  const sankalpSubtaskCompletions = (sankalpData.get('subtask_completions') || []).filter((r) =>
    validSankalpSubtaskIds.has(r.subtask_id)
  );
  const sankalpNotes = (sankalpData.get('notes') || [])
    .filter((r) => sankalpUserIdMap.has(r.user_id))
    .map((r) => ({
      ...r,
      user_id: sankalpUserIdMap.get(r.user_id),
      category_id: r.category_id && validSankalpCatIds.has(r.category_id) ? r.category_id : null,
      subcategory_id:
        r.subcategory_id && validSankalpSubcatIds.has(r.subcategory_id) ? r.subcategory_id : null,
    }));

  // 4. Generate portable SQL seed file (z_doc/space_migrated_seed.sql)
  const sqlBlocks = [
    '-- ============================================================================',
    '-- Space Unified Migrated Data Seed (generated by scripts/migrate_legacy_data.js)',
    '-- Retained users: star@gmail.com, akibu.pronto@gmail.com, dancytailsofficial@gmail.com',
    '-- ============================================================================',
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;\n',
    buildInsertSql(
      'users',
      ['id', 'name', 'email', 'password_hash', 'legacy_alt_password_hash', 'plain_password', 'role', 'profile_icon', 'created_at', 'updated_at'],
      unifiedUsers
    ),
    buildInsertSql(
      'eng_categories',
      ['id', 'name', 'slug', 'icon', 'description', 'order_index', 'created_at', 'updated_at'],
      engCategories
    ),
    buildInsertSql(
      'eng_lessons',
      ['id', 'title', 'lesson_date', 'topic', 'status', 'author_id', 'category_id', 'lesson_type', 'content', 'created_at', 'updated_at', 'requires_revision', 'revision_count', 'revision_intervals'],
      engLessons
    ),
    buildInsertSql(
      'eng_lesson_completions',
      ['id', 'user_id', 'lesson_id', 'completed', 'needs_revision', 'completed_at', 'created_at', 'updated_at'],
      engLessonCompletions
    ),
    buildInsertSql(
      'eng_student_lesson_revisions',
      ['id', 'user_id', 'lesson_id', 'current_stage', 'max_stages', 'stages_data', 'next_unlock_at', 'notified_unlock_stage', 'is_fully_completed', 'completed_at', 'created_at', 'updated_at'],
      engRevisions
    ),
    buildInsertSql(
      'eng_lesson_comments',
      ['id', 'lesson_id', 'user_id', 'parent_id', 'content', 'reactions', 'created_at', 'updated_at'],
      engComments
    ),
    buildInsertSql(
      'eng_chat_sessions',
      ['id', 'user_id', 'title', 'created_at', 'updated_at'],
      engChatSessions
    ),
    buildInsertSql(
      'eng_lesson_chat_messages',
      ['id', 'lesson_id', 'session_id', 'user_id', 'role', 'content', 'audio_url', 'created_at', 'updated_at'],
      engChatMessages
    ),
    buildInsertSql(
      'eng_notes',
      ['id', 'user_id', 'lesson_id', 'content', 'is_global', 'reactions', 'created_at', 'updated_at'],
      engNotes
    ),
    buildInsertSql(
      'eng_note_shares',
      ['id', 'note_id', 'user_id', 'can_edit', 'status', 'created_at', 'updated_at'],
      engNoteShares
    ),
    buildInsertSql(
      'eng_notifications',
      ['id', 'user_id', 'actor_id', 'type', 'title', 'message', 'link', 'is_read', 'created_at'],
      engNotifications
    ),
    buildInsertSql(
      'eng_activity_logs',
      ['id', 'user_id', 'user_name', 'user_email', 'user_role', 'action', 'resource_type', 'resource_id', 'resource_title', 'details', 'created_at'],
      engActivityLogs
    ),
    buildInsertSql(
      'sankalp_categories',
      ['id', 'user_id', 'title', 'created_at', 'updated_at'],
      sankalpCategories
    ),
    buildInsertSql(
      'sankalp_subcategories',
      ['id', 'category_id', 'title', 'created_at', 'updated_at'],
      sankalpSubcategories
    ),
    buildInsertSql(
      'sankalps',
      ['id', 'user_id', 'title', 'start_date', 'end_date', 'status', 'retired_at', 'created_at', 'updated_at'],
      sankalps
    ),
    buildInsertSql(
      'sankalp_tasks',
      ['id', 'sankalp_id', 'title', 'status', 'retired_at', 'created_at', 'updated_at'],
      sankalpTasks
    ),
    buildInsertSql(
      'sankalp_subtasks',
      ['id', 'task_id', 'title', 'created_at', 'updated_at'],
      sankalpSubtasks
    ),
    buildInsertSql(
      'sankalp_task_completions',
      ['id', 'task_id', 'completed_date', 'created_at'],
      sankalpTaskCompletions
    ),
    buildInsertSql(
      'sankalp_subtask_completions',
      ['id', 'subtask_id', 'completed_date', 'created_at'],
      sankalpSubtaskCompletions
    ),
    buildInsertSql(
      'sankalp_notes',
      ['id', 'user_id', 'category_id', 'subcategory_id', 'title', 'content', 'created_at', 'updated_at'],
      sankalpNotes
    ),
    'SET FOREIGN_KEY_CHECKS = 1;\n',
  ]
    .filter(Boolean)
    .join('\n');

  const outSqlPath = path.join(ROOT_DIR, 'z_doc/space_migrated_seed.sql');
  fs.writeFileSync(outSqlPath, sqlBlocks, 'utf8');

  const summary = {
    users: unifiedUsers.map((u) => ({ id: u.id, email: u.email, role: u.role })),
    english: {
      categories: engCategories.length,
      lessons: engLessons.length,
      revisions: engRevisions.length,
      comments: engComments.length,
      chat_sessions: engChatSessions.length,
      chat_messages: engChatMessages.length,
      notes: engNotes.length,
      notifications: engNotifications.length,
      activity_logs: engActivityLogs.length,
    },
    sankalp: {
      sankalps: sankalps.length,
      tasks: sankalpTasks.length,
      subtasks: sankalpSubtasks.length,
      task_completions: sankalpTaskCompletions.length,
      subtask_completions: sankalpSubtaskCompletions.length,
      notes: sankalpNotes.length,
    },
    sqlFile: outSqlPath,
  };

  if (sqlOnly) {
    console.log('[Migration] Generated SQL seed only (--sql-only):', JSON.stringify(summary, null, 2));
    return summary;
  }

  // 5. Apply directly to MySQL / MariaDB
  const connected = await testConnection();
  if (!connected) {
    throw new Error('Cannot connect to MySQL. Configure .env first or pass --sql-only.');
  }
  await ensureSpaceSchema();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    const truncateOrder = [
      'dhan_incomes', 'dhan_expenses', 'dhan_common_items', 'dhan_categories',
      'exam_daily_progress_logs', 'exam_exercises', 'exam_lessons', 'exam_subjects', 'exam_study_settings',
      'sankalp_notes', 'sankalp_subtask_completions', 'sankalp_task_completions', 'sankalp_subtasks', 'sankalp_tasks', 'sankalps', 'sankalp_subcategories', 'sankalp_categories',
      'eng_notifications', 'eng_activity_logs', 'eng_note_shares', 'eng_notes', 'eng_lesson_chat_messages', 'eng_chat_sessions', 'eng_lesson_comments', 'eng_student_lesson_revisions', 'eng_lesson_completions', 'eng_lessons', 'eng_categories',
      'users',
    ];
    for (const tbl of truncateOrder) {
      await conn.query(`TRUNCATE TABLE \`${tbl}\``);
    }

    const statements = sqlBlocks
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('--'));
    for (const stmt of statements) {
      await conn.query(stmt);
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  for (const u of unifiedUsers) {
    await provisionAllUserDefaults(u.id, u.name);
  }

  console.log('[Migration] Completed successfully:', JSON.stringify(summary, null, 2));
  return summary;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isCli) {
  const sqlOnly = process.argv.includes('--sql-only');
  runLegacyMigration({ sqlOnly })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration Failed]', err);
      process.exit(1);
    });
}
