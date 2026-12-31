import pool from '../../../config/db.js';

export async function createNotification({ user_id, actor_id = null, type, title, message, link = null }) {
  try {
    if (!user_id) return;
    if (actor_id && String(actor_id) === String(user_id)) return;

    const [userRows] = await pool.query('SELECT role FROM users WHERE id = ?', [user_id]);
    if (userRows.length === 0 || Number(userRows[0].role) > 0) return;

    await pool.query(
      `INSERT INTO eng_notifications (user_id, actor_id, type, title, message, link, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, NOW())`,
      [user_id, actor_id, type, title, message, link]
    );
  } catch (err) {
    console.error('[Notification] Failed to create notification:', err);
  }
}

export async function notifyAllStudents({ actor_id = null, type, title, message, link = null }) {
  try {
    const [students] = await pool.query(
      'SELECT id FROM users WHERE role = 0 AND id != ?',
      [actor_id || 0]
    );
    if (students.length === 0) return;

    const values = students.map((s) => [s.id, actor_id, type, title, message, link, 0]);
    await pool.query(
      `INSERT INTO eng_notifications (user_id, actor_id, type, title, message, link, is_read)
       VALUES ?`,
      [values]
    );
  } catch (err) {
    console.error('[Notification] Failed to broadcast notification:', err);
  }
}

export const notifyAllUsers = notifyAllStudents;
