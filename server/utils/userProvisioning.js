import pool from '../config/db.js';

const DEFAULT_EXAM_SUBJECTS = [
  { name: 'Math', color: 'indigo', sort_order: 1 },
  { name: 'Science', color: 'emerald', sort_order: 2 },
  { name: 'Social Science', color: 'amber', sort_order: 3 },
  { name: 'Hindi', color: 'rose', sort_order: 4 },
  { name: 'English', color: 'sky', sort_order: 5 },
  { name: 'Drawing', color: 'purple', sort_order: 6 },
];

const DEFAULT_DHAN_CATEGORIES = [
  { name: 'Food', sort_order: 1 },
  { name: 'Domestic', sort_order: 2 },
  { name: 'Special', sort_order: 3 },
  { name: 'Family', sort_order: 4 },
  { name: 'Bills', sort_order: 5 },
  { name: 'Travel', sort_order: 6 },
  { name: 'Other', sort_order: 7 },
];

const DEFAULT_DHAN_COMMON_ITEMS = [
  { name: 'Milk', default_price: 30, quantity: '500 ml', category: 'Food', emoji: '🥛', sort_order: 1 },
  { name: 'Curd / Dahi', default_price: 20, quantity: '250 gm', category: 'Food', emoji: '🥣', sort_order: 2 },
  { name: 'Tomatoes', default_price: 25, quantity: '500 gm', category: 'Food', emoji: '🍅', sort_order: 3 },
  { name: 'Potatoes', default_price: 30, quantity: '1 kg', category: 'Food', emoji: '🥔', sort_order: 4 },
  { name: 'Onions', default_price: 40, quantity: '1 kg', category: 'Food', emoji: '🧅', sort_order: 5 },
  { name: 'Rice', default_price: 60, quantity: '1 kg', category: 'Food', emoji: '🍚', sort_order: 6 },
  { name: 'Eggs', default_price: 48, quantity: '6 pcs', category: 'Food', emoji: '🥚', sort_order: 7 },
  { name: 'Bread', default_price: 35, quantity: '1 pack', category: 'Food', emoji: '🍞', sort_order: 8 },
  { name: 'Bananas', default_price: 40, quantity: '6 pcs', category: 'Food', emoji: '🍌', sort_order: 9 },
  { name: 'Drinking Water', default_price: 20, quantity: '20 L', category: 'Domestic', emoji: '💧', sort_order: 10 },
  { name: 'Detergent', default_price: 75, quantity: '500 gm', category: 'Domestic', emoji: '🧼', sort_order: 11 },
  { name: 'Cooking Oil', default_price: 130, quantity: '1 L', category: 'Food', emoji: '🫗', sort_order: 12 },
  { name: 'Tea / Coffee', default_price: 50, quantity: '100 gm', category: 'Food', emoji: '☕', sort_order: 13 },
  { name: 'Auto / Metro', default_price: 50, quantity: '', category: 'Travel', emoji: '🛺', sort_order: 14 },
  { name: 'Mobile Recharge', default_price: 299, quantity: '1 month', category: 'Bills', emoji: '📱', sort_order: 15 },
  { name: 'Room Rent', default_price: 12000, quantity: '1 month', category: 'Bills', emoji: '🏢', sort_order: 16 },
];

export async function ensureUserExamDefaults(userId, userName = 'Student') {
  const [[hasSettings]] = await pool.query(
    'SELECT id FROM exam_study_settings WHERE user_id = ?',
    [userId]
  );
  if (!hasSettings) {
    await pool.query(
      `INSERT INTO exam_study_settings (user_id, student_name, target_completion_date, exam_start_date, daily_goal_override)
       VALUES (?, ?, '2027-01-31', '2027-02-15', NULL)`,
      [userId, userName]
    );
  }

  const [[subjCountRow]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM exam_subjects WHERE user_id = ?',
    [userId]
  );
  if (Number(subjCountRow?.cnt || 0) === 0) {
    for (const s of DEFAULT_EXAM_SUBJECTS) {
      await pool.query(
        'INSERT INTO exam_subjects (user_id, name, color, status, sort_order) VALUES (?, ?, ?, ?, ?)',
        [userId, s.name, s.color, 'active', s.sort_order]
      );
    }
  }
}

export async function ensureUserDhanDefaults(userId) {
  const [[catCountRow]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM dhan_categories WHERE user_id = ?',
    [userId]
  );
  if (Number(catCountRow?.cnt || 0) === 0) {
    for (const c of DEFAULT_DHAN_CATEGORIES) {
      await pool.query(
        'INSERT IGNORE INTO dhan_categories (user_id, name, sort_order) VALUES (?, ?, ?)',
        [userId, c.name, c.sort_order]
      );
    }
  }

  const [[itemCountRow]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM dhan_common_items WHERE user_id = ?',
    [userId]
  );
  if (Number(itemCountRow?.cnt || 0) === 0) {
    for (const item of DEFAULT_DHAN_COMMON_ITEMS) {
      await pool.query(
        `INSERT INTO dhan_common_items (user_id, name, default_price, quantity, category, emoji, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, item.name, item.default_price, item.quantity, item.category, item.emoji, item.sort_order]
      );
    }
  }
}

export async function provisionAllUserDefaults(userId, userName) {
  try {
    await ensureUserExamDefaults(userId, userName);
    await ensureUserDhanDefaults(userId);
  } catch (err) {
    console.warn(`[Provisioning] Could not provision defaults for user ${userId}: ${err.message}`);
  }
}
