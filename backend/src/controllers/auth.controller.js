import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { isPostgresConnected, prisma } from '../config/postgres.js';
import { env } from '../config/env.js';
import {
  isEmailConfigured,
  sendPasswordResetEmail,
} from '../services/email.service.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TOKEN_TTL_MS = 15 * 60_000;

const hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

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

/**
 * POST /api/auth/forgot-password
 * Generates a single-use 15-minute reset token (SHA-256 hashed in PostgreSQL).
 * Always returns HTTP 200 to prevent account enumeration.
 */
export const forgotPassword = async (req, res, next) => {
  try {
    if (!isPostgresConnected()) {
      return postgresUnavailableResponse(res);
    }

    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const emailConfigured = isEmailConfigured();
    const genericMessage = emailConfigured
      ? 'If an account exists for this email, we have sent a password reset link to your inbox.'
      : 'If an account exists for this email, password reset instructions are ready.';

    if (!user) {
      return res.status(200).json({
        message: genericMessage,
        emailConfigured,
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = hashResetToken(rawToken);
    const resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetTokenHash,
        resetTokenExpiresAt,
      },
    });

    const primaryOrigin = env.clientOrigin.split(',')[0].trim().replace(/\/+$/, '');
    const resetUrl = `${primaryOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`;

    if (emailConfigured) {
      try {
        await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });
        console.log(`[Auth] Password reset email sent to ${email}`);
        return res.status(200).json({
          message: genericMessage,
          emailConfigured: true,
        });
      } catch (mailErr) {
        console.error('[Auth] Failed to send reset email:', mailErr.message);
        return res.status(502).json({
          error: 'Could not send reset email. Please check SMTP settings in backend/.env.',
        });
      }
    }

    console.log(`[Auth] Password reset requested for ${email}. Reset link (15m): ${resetUrl}`);

    // Never expose raw reset tokens in production HTTP responses; in local development
    // (when no SMTP email provider is configured), return the dev preview link clearly labelled.
    return res.status(200).json({
      message: genericMessage,
      emailConfigured: false,
      ...(env.isProduction
        ? {}
        : {
            devResetUrl: `/reset-password?token=${encodeURIComponent(rawToken)}`,
            expiresInMinutes: 15,
          }),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/reset-password
 * Verifies the SHA-256 hashed reset token & expiry, updates password with bcrypt,
 * and clears the token so it can only be used once.
 */
export const resetPassword = async (req, res, next) => {
  try {
    if (!isPostgresConnected()) {
      return postgresUnavailableResponse(res);
    }

    const token =
      typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!token) {
      return res.status(400).json({
        error: 'Reset token is required.',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        error: 'New password must be at least 8 characters long.',
      });
    }

    const tokenHash = hashResetToken(token);
    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
      },
    });

    if (!user) {
      return res.status(400).json({
        error: 'This reset link is invalid or has expired. Please request a new one.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    return res.status(200).json({
      message: 'Password reset successful. You can now sign in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/change-password
 * Secure in-app password change for authenticated users (requires current password).
 */
export const changePassword = async (req, res, next) => {
  try {
    if (!isPostgresConnected()) {
      return postgresUnavailableResponse(res);
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({
        error: 'New password must be at least 8 characters long.',
      });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(401).json({ error: 'Account not found. Please sign in again.' });
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, resetTokenHash: null, resetTokenExpiresAt: null },
    });

    return res.status(200).json({ message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
};
