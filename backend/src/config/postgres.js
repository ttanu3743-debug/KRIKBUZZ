import { env } from './env.js';

export let prisma = null;

let postgresReady = false;

export const isPostgresConnected = () => postgresReady && prisma !== null;

export const hasPostgresPlaceholder = (url) =>
  !url || /USER:PASSWORD|HOST|your-password|replace-with/i.test(url);

export const connectPostgres = async () => {
  if (!env.databaseUrl || hasPostgresPlaceholder(env.databaseUrl)) {
    postgresReady = false;
    console.warn(
      '[PostgreSQL] DATABASE_URL is missing or uses a placeholder in backend/.env. ' +
        'Auth routes (/api/auth/signup, /api/auth/login) will return HTTP 503 until DATABASE_URL is configured and `npx prisma db push` is run.'
    );
    return false;
  }

  try {
    const { PrismaClient } = await import('@prisma/client');
    prisma = new PrismaClient();
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    postgresReady = true;
    console.log('[PostgreSQL] Connected via Prisma');
    return true;
  } catch (err) {
    postgresReady = false;
    prisma = null;
    console.error(
      `[PostgreSQL] Connection failed: ${err.message}. ` +
        'Check DATABASE_URL in backend/.env, run `npx prisma generate` and `npx prisma db push`, and ensure PostgreSQL is running.'
    );
    return false;
  }
};

export const disconnectPostgres = async () => {
  if (!prisma) return;
  try {
    await prisma.$disconnect();
  } catch {
    // Ignore disconnect errors on shutdown
  } finally {
    postgresReady = false;
  }
};
