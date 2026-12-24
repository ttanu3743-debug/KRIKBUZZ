import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Please log in to send chat messages.',
    });
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({
      error: 'Authentication token is missing.',
    });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role === 'admin' ? 'admin' : 'fan',
    };
    return next();
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired session token. Please log in again.',
    });
  }
};

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      error: 'Forbidden: admin access is required for this action.',
    });
  }
  return next();
};
