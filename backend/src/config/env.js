import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

let jwtSecret = (process.env.JWT_SECRET || '').trim();
if (!jwtSecret) {
  if (isProduction) {
    throw new Error('JWT_SECRET must be set in production environment.');
  }
  // Ephemeral dev secret so auth still works locally if JWT_SECRET is blank;
  // tokens reset on server restart until JWT_SECRET is added to backend/.env.
  jwtSecret = crypto.randomBytes(32).toString('hex');
  console.warn(
    '[WARN] JWT_SECRET is empty in backend/.env. Using a temporary secret for development only.'
  );
}

export const env = {
  nodeEnv,
  isProduction,
  port: parsePositiveInt(process.env.PORT, 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5175',
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
  ballIntervalMs: parsePositiveInt(process.env.BALL_INTERVAL_MS, 3000),
  cricketApiKey: (process.env.CRICKET_API_KEY || '').trim(),
  cricketApiBaseUrl: (process.env.CRICKET_API_BASE_URL || 'https://api.cricapi.com/v1').trim(),
  cricketSyncIntervalMs: parsePositiveInt(process.env.CRICKET_SYNC_INTERVAL_MS, 300_000),
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: parsePositiveInt(process.env.SMTP_PORT, 587),
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: (process.env.SMTP_PASS || '').trim(),
  smtpFrom: (process.env.SMTP_FROM || '').trim(),
};
