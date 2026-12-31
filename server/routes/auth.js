import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import pool from '../config/db.js';
import { hashPassword, verifyUserPassword, isBcryptHash } from '../utils/password.js';
import { generateToken, requireAuth, requireAdmin, requireSuperAdmin } from '../middleware/auth.js';
import { provisionAllUserDefaults } from '../utils/userProvisioning.js';
import { logAudit } from '../modules/english/utils/auditLogger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AVATAR_DIR = path.resolve(__dirname, '../../uploads/avatars');

function removeOldUserAvatars(userId) {
  if (!fs.existsSync(AVATAR_DIR)) return;
  const prefix = `user-${userId}-`;
  for (const file of fs.readdirSync(AVATAR_DIR)) {
    if (file.startsWith(prefix)) {
      try {
        fs.unlinkSync(path.join(AVATAR_DIR, file));
      } catch {
        // ignore
      }
    }
  }
}

const router = Router();

function formatUser(row) {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    email_address: row.email,
    role: Number(row.role ?? 0),
    profile_icon: row.profile_icon || (Number(row.role ?? 0) >= 1 ? 'shield' : 'user'),
    created_at: row.created_at,
  };
}

async function handleRegister(req, res) {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || req.body.email_address || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = hashPassword(password);
    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, plain_password, role, profile_icon, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 'user', NOW(), NOW())`,
      [name, email, hash, password]
    );

    const userId = result.insertId;
    await provisionAllUserDefaults(userId, name);

    const user = formatUser({ id: userId, name, email, role: 0, profile_icon: 'user' });
    const token = generateToken(user);

    logAudit({
      user,
      action: 'signup',
      resource_type: 'auth',
      details: `New user registered in Space: ${user.name} (${email})`,
    });

    res.status(201).json({ user, token });
  } catch (err) {
    console.error('[POST /api/auth/register]', err);
    res.status(500).json({ error: 'Server error during registration.' });
  }
}

router.post('/register', handleRegister);
router.post('/signup', handleRegister);

// Unified Sign In (supports all Space users & admins, plus legacy bcrypt/scrypt hashes)
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || req.body.email_address || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const row = rows[0];
    const check = verifyUserPassword(password, row);
    if (!check.valid) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }

    // Transparently upgrade non-bcrypt legacy hashes to bcrypt on successful login
    if ((check.matchedPrimary && !isBcryptHash(row.password_hash)) || !row.plain_password) {
      const upgradedHash = !isBcryptHash(row.password_hash) ? hashPassword(password) : row.password_hash;
      await pool.query(
        'UPDATE users SET password_hash = ?, plain_password = COALESCE(plain_password, ?), updated_at = NOW() WHERE id = ?',
        [upgradedHash, password, row.id]
      );
    }

    const user = formatUser(row);
    const token = generateToken(user);

    if (user.role === 0) {
      logAudit({
        user,
        action: 'login',
        resource_type: 'auth',
        details: `Signed in to Space: ${user.name} (${email})`,
      });
    }

    res.json({ user, token });
  } catch (err) {
    console.error('[POST /api/auth/login]', err);
    res.status(500).json({ error: 'Server error during sign in.' });
  }
});

// Dedicated Admin Sign In (role 1 or 2)
router.post('/admin-login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Admin account not found.' });
    }

    const row = rows[0];
    if (Number(row.role) !== 1 && Number(row.role) !== 2) {
      return res.status(403).json({ error: 'Access denied. You do not have administrator permissions.' });
    }

    const check = verifyUserPassword(password, row);
    if (!check.valid) {
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    const user = formatUser(row);
    const token = generateToken(user);
    res.json({ user, token });
  } catch (err) {
    console.error('[POST /api/auth/admin-login]', err);
    res.status(500).json({ error: 'Server error during admin sign in.' });
  }
});

// Get Current User
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, role, profile_icon, plain_password, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Account not found.' });
    }
    const user = formatUser(rows[0]);
    res.json({ ...user, user, plain_password: rows[0].plain_password });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

// Update Profile (supports both PUT from English UI and PATCH from Sankalp UI)
async function handleProfileUpdate(req, res) {
  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Account not found.' });
    const current = rows[0];

    const updates = [];
    const values = [];

    const incomingName = req.body.name;
    if (incomingName !== undefined) {
      const cleanName = String(incomingName).trim();
      if (!cleanName) return res.status(400).json({ error: 'Name cannot be empty.' });
      updates.push('name = ?');
      values.push(cleanName);
    }

    const incomingEmail = req.body.email ?? req.body.email_address;
    if (incomingEmail !== undefined && String(incomingEmail).trim()) {
      const cleanEmail = String(incomingEmail).trim().toLowerCase();
      const [existing] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ?', [
        cleanEmail,
        req.user.id,
      ]);
      if (existing.length > 0) {
        return res.status(400).json({ error: 'This email is already in use by another account.' });
      }
      updates.push('email = ?');
      values.push(cleanEmail);
    }

    if (req.body.avatar_data && typeof req.body.avatar_data === 'string') {
      const match = req.body.avatar_data.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return res.status(400).json({ error: 'Invalid image format. Please upload PNG, JPEG, or WebP.' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 2 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image must be smaller than 2 MB.' });
      }

      fs.mkdirSync(AVATAR_DIR, { recursive: true });
      removeOldUserAvatars(req.user.id);
      const filename = `user-${req.user.id}-${Date.now()}.${ext}`;
      fs.writeFileSync(path.join(AVATAR_DIR, filename), buffer);

      updates.push('profile_icon = ?');
      values.push(`/uploads/avatars/${filename}`);
    } else if (req.body.remove_avatar) {
      removeOldUserAvatars(req.user.id);
      updates.push('profile_icon = ?');
      values.push('user');
    } else if (req.body.profile_icon) {
      updates.push('profile_icon = ?');
      values.push(String(req.body.profile_icon).trim());
    }

    const newPassword = req.body.new_password ?? req.body.password;
    if (newPassword !== undefined && String(newPassword).length > 0) {
      if (req.body.new_password !== undefined && req.body.current_password !== undefined) {
        const check = verifyUserPassword(req.body.current_password, current);
        if (!check.valid) {
          return res.status(400).json({ error: 'Current password is incorrect.' });
        }
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      updates.push('password_hash = ?');
      values.push(hashPassword(String(newPassword)));
      updates.push('legacy_alt_password_hash = NULL');
      updates.push('plain_password = ?');
      values.push(String(newPassword));
    }

    if (updates.length > 0) {
      values.push(req.user.id);
      await pool.query(`UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ?`, values);
    }

    const [updatedRows] = await pool.query(
      'SELECT id, name, email, role, profile_icon, plain_password, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    const user = formatUser(updatedRows[0]);
    const token = generateToken(user);
    res.json({ user: { ...user, plain_password: updatedRows[0].plain_password }, token });
  } catch (err) {
    console.error('[Profile Update]', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
}

router.put('/profile', requireAuth, handleProfileUpdate);
router.patch('/profile', requireAuth, handleProfileUpdate);

// Classmates for English Note Sharing
router.get('/classmates', requireAuth, async (req, res) => {
  try {
    const [students] = await pool.query(
      'SELECT id, name, email AS email_address, profile_icon FROM users WHERE (role IS NULL OR role NOT IN (1, 2)) AND id != ? ORDER BY name ASC',
      [req.user.id]
    );
    res.json(students);
  } catch {
    res.status(500).json({ error: 'Failed to fetch classmates.' });
  }
});

// Admin: List Students
router.get('/students', requireAdmin, async (_req, res) => {
  try {
    const [students] = await pool.query(
      'SELECT id, name, email AS email_address, role, profile_icon, plain_password, created_at FROM users WHERE (role IS NULL OR role NOT IN (1, 2)) ORDER BY created_at DESC'
    );
    res.json(students);
  } catch {
    res.status(500).json({ error: 'Failed to fetch students.' });
  }
});

// Admin: Create Student
router.post('/students', requireAdmin, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'A user with this email already exists.' });
    }

    const hash = hashPassword(password.trim());
    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, plain_password, role, profile_icon, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 'user', NOW(), NOW())`,
      [name.trim(), cleanEmail, hash, password.trim()]
    );
    await provisionAllUserDefaults(result.insertId, name.trim());

    res.status(201).json({
      id: result.insertId,
      name: name.trim(),
      email_address: cleanEmail,
      role: 0,
      plain_password: password.trim(),
    });
  } catch {
    res.status(500).json({ error: 'Failed to create student account.' });
  }
});

// Admin: Update Student
router.put('/students/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email_address, email, password } = req.body;
    const updates = [];
    const values = [];

    if (name?.trim()) {
      updates.push('name = ?');
      values.push(name.trim());
    }

    const nextEmail = email_address ?? email;
    if (nextEmail?.trim()) {
      const cleanEmail = nextEmail.trim().toLowerCase();
      const [existing] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ?', [cleanEmail, id]);
      if (existing.length > 0) return res.status(400).json({ error: 'Email already taken.' });
      updates.push('email = ?');
      values.push(cleanEmail);
    }

    if (password?.trim()) {
      updates.push('password_hash = ?');
      values.push(hashPassword(password.trim()));
      updates.push('legacy_alt_password_hash = NULL');
      updates.push('plain_password = ?');
      values.push(password.trim());
    }

    if (updates.length > 0) {
      values.push(id);
      await pool.query(
        `UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ? AND (role IS NULL OR role NOT IN (1, 2))`,
        values
      );
    }

    const [student] = await pool.query(
      'SELECT id, name, email AS email_address, role, plain_password FROM users WHERE id = ?',
      [id]
    );
    res.json(student[0]);
  } catch {
    res.status(500).json({ error: 'Failed to update student.' });
  }
});

// Admin: Delete Student
router.delete('/students/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM users WHERE id = ? AND (role IS NULL OR role NOT IN (1, 2))', [req.params.id]);
    res.json({ success: true, message: 'Student removed successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete student.' });
  }
});

// Super Admin: List Admins
router.get('/admins', requireSuperAdmin, async (_req, res) => {
  try {
    const [admins] = await pool.query(
      'SELECT id, name, email AS email_address, role, created_at FROM users WHERE role IN (1, 2) ORDER BY role DESC, created_at ASC'
    );
    res.json(admins);
  } catch {
    res.status(500).json({ error: 'Failed to fetch administrator accounts.' });
  }
});

// Super Admin: Create Admin
router.post('/admins', requireSuperAdmin, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) return res.status(400).json({ error: 'An account with this email already exists.' });

    const hash = hashPassword(password.trim());
    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, plain_password, role, profile_icon, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 'shield', NOW(), NOW())`,
      [name.trim(), cleanEmail, hash, password.trim()]
    );
    await provisionAllUserDefaults(result.insertId, name.trim());

    res.status(201).json({
      id: result.insertId,
      name: name.trim(),
      email_address: cleanEmail,
      role: 1,
    });
  } catch {
    res.status(500).json({ error: 'Failed to create admin.' });
  }
});

// Super Admin: Update Admin
router.put('/admins/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email_address, email, password } = req.body;
    const updates = [];
    const values = [];

    if (name?.trim()) {
      updates.push('name = ?');
      values.push(name.trim());
    }
    const nextEmail = email_address ?? email;
    if (nextEmail?.trim()) {
      const cleanEmail = nextEmail.trim().toLowerCase();
      const [existing] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ?', [cleanEmail, id]);
      if (existing.length > 0) return res.status(400).json({ error: 'Email already taken.' });
      updates.push('email = ?');
      values.push(cleanEmail);
    }
    if (password?.trim()) {
      updates.push('password_hash = ?');
      values.push(hashPassword(password.trim()));
      updates.push('legacy_alt_password_hash = NULL');
      updates.push('plain_password = ?');
      values.push(password.trim());
    }
    if (updates.length > 0) {
      values.push(id);
      await pool.query(`UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ?`, values);
    }
    const [admin] = await pool.query('SELECT id, name, email AS email_address, role FROM users WHERE id = ?', [id]);
    res.json(admin[0]);
  } catch {
    res.status(500).json({ error: 'Failed to update admin account.' });
  }
});

// Super Admin: Delete Admin
router.delete('/admins/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (parseInt(id, 10) === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own super administrator account.' });
    }
    await pool.query('DELETE FROM users WHERE id = ? AND role = 1', [id]);
    res.json({ success: true, message: 'Admin removed successfully.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete admin.' });
  }
});

export default router;
