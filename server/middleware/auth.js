import jwt from 'jsonwebtoken';

function getJwtSecret() {
  return process.env.JWT_SECRET || process.env.AUTH_SECRET || 'space_super_secret_jwt_key_change_in_production';
}

export function generateToken(user) {
  return jwt.sign(
    {
      id: Number(user.id),
      name: user.name,
      email: user.email || user.email_address,
      role: Number(user.role ?? 0),
    },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

export function verifyJwtToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.id) return null;
    return {
      id: Number(decoded.id),
      name: decoded.name,
      email: decoded.email,
      role: Number(decoded.role ?? 0),
    };
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice(7).trim();
  const decoded = verifyJwtToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }

  req.user = decoded;
  next();
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user && (req.user.role === 1 || req.user.role === 2)) {
      next();
    } else {
      res.status(403).json({ error: 'Forbidden. Administrator privileges required.' });
    }
  });
}

export function requireSuperAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user && req.user.role === 2) {
      next();
    } else {
      res.status(403).json({ error: 'Forbidden. Exclusive Super Administrator privileges required.' });
    }
  });
}
