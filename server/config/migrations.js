import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Ensures all Space unified tables exist on server startup by executing schema.sql statements idempotently.
 */
export async function ensureSpaceSchema() {
  try {
    const schemaPath = path.resolve(__dirname, '../../schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    // Strip SQL line comments and split by semicolon at statement boundaries
    const cleaned = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');

    const statements = cleaned
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      await pool.query(stmt);
    }

    // Ensure profile_icon can store uploaded avatar URLs
    const [colRows] = await pool.query(
      `SELECT CHARACTER_MAXIMUM_LENGTH AS max_len
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'profile_icon'`
    );
    if (colRows[0] && Number(colRows[0].max_len || 0) < 500) {
      await pool.query(
        "ALTER TABLE users MODIFY COLUMN profile_icon VARCHAR(500) NOT NULL DEFAULT 'user'"
      );
    }

    console.log('[DB Schema] Unified Space schema verified.');
  } catch (err) {
    console.error('[DB Schema Error] Could not verify schema:', err.message);
    throw err;
  }
}
