import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { isPostgresConnected, prisma } from '../config/postgres.js';
import { env } from '../config/env.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const toSafeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const signToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

const postgresUnavailableResponse = (res) =>
  res.status(503).json({
    error:
      'PostgreSQL is not connected. Set a valid DATABASE_URL in backend/.env, run `npx prisma db push`, and restart the server.',
  });

/**
 * POST /api/auth/signup
 * Creates a new fan account in PostgreSQL using bcrypt password hashing.
 */
export const signup = async (req, res, next) => {
  try {
    if (!isPostgresConnected()) {
      return postgresUnavailableResponse(res);
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({
        error: 'Name must be between 2 and 60 characters.',
      });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters long.',
      });
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Always force 'fan' role server-side; never trust role supplied by the client.
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'fan',
      },
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: toSafeUser(user),
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }
    return next(err);
  }
};

/**
 * POST /api/auth/login
 * Verifies credentials against PostgreSQL bcrypt hash and issues a JWT.
 */
export const login = async (req, res, next) => {
  try {
    if (!isPostgresConnected()) {
      return postgresUnavailableResponse(res);
    }

    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }
    if (!password) {
      return res.status(400).json({
        error: 'Password is required.',
      });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const token = signToken(user);
    return res.status(200).json({
      token,
      user: toSafeUser(user),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/auth/me
 * Validates the current Bearer token against PostgreSQL.
 */
export const getMe = async (req, res, next) => {
  try {
    if (!isPostgresConnected()) {
      return postgresUnavailableResponse(res);
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });
    if (!user) {
      return res.status(401).json({
        error: 'Account no longer exists. Please log in again.',
      });
    }

    return res.status(200).json({ user: toSafeUser(user) });
  } catch (err) {
    return next(err);
  }
};
