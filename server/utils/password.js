import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export function hashPassword(password) {
  return bcrypt.hashSync(String(password), 10);
}

/**
 * Verifies a password against:
 * 1) bcrypt ($2a$, $2b$, $2y$) - English App & unified Space format
 * 2) scrypt$<salt>$<hex>         - Sankalp App format
 * 3) <salt>:<hex>                - 10th Exam App format
 */
export function verifyPasswordFormat(rawPassword, storedHash) {
  if (!rawPassword || !storedHash || typeof storedHash !== 'string') return false;
  const raw = String(rawPassword);

  // 1. bcrypt
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$') || storedHash.startsWith('$2y$')) {
    try {
      return bcrypt.compareSync(raw, storedHash);
    } catch {
      return false;
    }
  }

  // 2. scrypt$<salt>$<hex> (Sankalp)
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, originalHex] = parts;
    if (!salt || !originalHex) return false;
    try {
      const derived = crypto.scryptSync(raw, salt, 64);
      const original = Buffer.from(originalHex, 'hex');
      if (derived.length !== original.length) return false;
      return crypto.timingSafeEqual(derived, original);
    } catch {
      return false;
    }
  }

  // 3. <salt>:<hex> (10th Exam)
  if (storedHash.includes(':')) {
    const [salt, originalHex] = storedHash.split(':');
    if (!salt || !originalHex) return false;
    try {
      const derived = crypto.scryptSync(raw, salt, 64);
      const original = Buffer.from(originalHex, 'hex');
      if (derived.length !== original.length) return false;
      return crypto.timingSafeEqual(derived, original);
    } catch {
      return false;
    }
  }

  return false;
}

export function verifyUserPassword(rawPassword, userRow) {
  if (!userRow) return { valid: false, matchedPrimary: false };
  if (verifyPasswordFormat(rawPassword, userRow.password_hash)) {
    return { valid: true, matchedPrimary: true };
  }
  if (userRow.legacy_alt_password_hash && verifyPasswordFormat(rawPassword, userRow.legacy_alt_password_hash)) {
    return { valid: true, matchedPrimary: false };
  }
  return { valid: false, matchedPrimary: false };
}

export function isBcryptHash(hash) {
  return typeof hash === 'string' && (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$'));
}
