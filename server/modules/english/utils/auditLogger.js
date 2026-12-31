import pool from '../../../config/db.js';
import { verifyJwtToken } from '../../../middleware/auth.js';

export async function logAudit({
  user,
  action,
  resource_type,
  resource_id = null,
  resource_title = null,
  details = '',
}) {
  try {
    if (!user) return;
    const roleNum = Number(user.role);
    if (roleNum === 1 || roleNum === 2 || user.role === 'admin' || user.role === 'super_admin') {
      return;
    }

    const logId = `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await pool.query(
      `INSERT INTO eng_activity_logs (id, user_id, user_name, user_email, user_role, action, resource_type, resource_id, resource_title, details, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, NOW())`,
      [
        logId,
        user.id,
        user.name || 'Student',
        user.email_address || user.email || '',
        action,
        resource_type,
        resource_id ? String(resource_id) : null,
        resource_title || null,
        details || `${action} ${resource_type}`,
      ]
    );
  } catch (err) {
    console.error('[AuditLogger] Failed to record audit log:', err);
  }
}

export function studentAuditMiddleware(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }

  res.on('finish', () => {
    if (res.statusCode >= 200 && res.statusCode < 400 && !res.locals.auditLogged) {
      let user = req.user;
      if (!user && req.headers.authorization?.startsWith('Bearer ')) {
        user = verifyJwtToken(req.headers.authorization.split(' ')[1]);
      }
      if (!user) return;

      const roleNum = Number(user.role);
      if (roleNum === 1 || roleNum === 2) return;

      const path = req.originalUrl || req.url;
      if (!path.startsWith('/api/english')) return;

      let action = 'create';
      if (req.method === 'PUT' || req.method === 'PATCH') action = 'update';
      if (req.method === 'DELETE') action = 'destroy';

      let resource_type = 'student_activity';
      let details = `${req.method} ${path}`;

      if (path.includes('/ai/chat')) {
        resource_type = 'chat';
        action = 'chat';
        details = req.body?.user_message
          ? `Asked AI Tutor: "${String(req.body.user_message).substring(0, 70)}"`
          : 'Sent speech practice to AI Tutor';
      } else if (path.includes('/ai/history') || path.includes('/chat')) {
        resource_type = 'chat';
        details = 'Cleared AI Tutor chat history';
      } else if (path.includes('/messages/')) {
        resource_type = 'chat';
        details = 'Deleted an AI chat message';
      } else if (path.includes('/reactions')) {
        resource_type = 'reaction';
        action = 'reaction';
        details = `Reacted ${req.body?.emoji || ''} on ${path.includes('/notes') ? 'note' : path.includes('/comments') ? 'comment' : 'lesson'}`;
      } else if (path.includes('/comments')) {
        resource_type = 'comment';
        if (action === 'create') details = `Posted comment: "${String(req.body?.content || '').substring(0, 70)}"`;
        else if (action === 'update') details = `Updated comment: "${String(req.body?.content || '').substring(0, 70)}"`;
        else if (action === 'destroy') details = 'Deleted a discussion comment';
      } else if (path.includes('/notes')) {
        resource_type = 'note';
        if (action === 'create') details = `Created note: "${String(req.body?.content || '').substring(0, 70)}"`;
        else if (action === 'update') details = `Updated note: "${String(req.body?.content || '').substring(0, 70)}"`;
        else if (action === 'destroy') details = 'Deleted a study note';
      } else if (path.includes('/notifications')) {
        resource_type = 'notification';
        details = 'Marked notification(s) as read';
      }

      logAudit({ user, action, resource_type, details });
    }
  });

  next();
}
