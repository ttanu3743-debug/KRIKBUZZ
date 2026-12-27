import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export const isDbConnected = () => mongoose.connection.readyState === 1;

const isSrvLookupError = (err) =>
  typeof err?.message === 'string' &&
  (err.message.includes('querySrv') || err.message.includes('queryTxt'));

export const connectDatabase = async () => {
  if (!env.mongodbUri) {
    console.warn(
      '[MongoDB] MONGODB_URI is empty in backend/.env. Database-backed routes will return HTTP 503.'
    );
    return false;
  }

  if (/<db_password>|<password>|<username>/i.test(env.mongodbUri)) {
    console.error(
      '[MongoDB] MONGODB_URI in backend/.env still contains a placeholder (<db_password>/<password>/<username>). ' +
        'Replace it with your actual MongoDB Atlas database user password (and URL-encode special characters like @, #, %). ' +
        'Then restart the server.'
    );
    return false;
  }

  const options = { serverSelectionTimeoutMS: 6000 };

  try {
    await mongoose.connect(env.mongodbUri, options);
    console.log(`[MongoDB] Connected (${mongoose.connection.name})`);
    return true;
  } catch (err) {
    // Some Windows / ISP DNS resolvers block SRV lookups required by mongodb+srv://.
    // Retry once using public DNS resolvers (Google / Cloudflare).
    if (env.mongodbUri.startsWith('mongodb+srv://') && isSrvLookupError(err)) {
      try {
        console.warn(
          '[MongoDB] Default DNS blocked SRV lookup. Retrying with 8.8.8.8 / 1.1.1.1...'
        );
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(env.mongodbUri, options);
        console.log(`[MongoDB] Connected (${mongoose.connection.name})`);
        return true;
      } catch (retryErr) {
        console.error(
          `[MongoDB] Connection failed after DNS retry: ${retryErr.message}`
        );
        return false;
      }
    }

    console.error(
      `[MongoDB] Connection failed: ${err.message}. ` +
        'Check MONGODB_URI, database password, and MongoDB Atlas Network Access IP whitelist (0.0.0.0/0).'
    );
    return false;
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

let reconnectTimer = null;

/**
 * Periodically retries MongoDB connection if startup failed (e.g. while Atlas IP
 * allowlist propagates or network blips) and invokes `onConnected` once ready.
 */
export const startMongoReconnectLoop = (onConnected, intervalMs = 15_000) => {
  if (reconnectTimer || isDbConnected()) return;
  reconnectTimer = setInterval(async () => {
    if (isDbConnected()) {
      clearInterval(reconnectTimer);
      reconnectTimer = null;
      return;
    }
    const ok = await connectDatabase();
    if (ok) {
      clearInterval(reconnectTimer);
      reconnectTimer = null;
      if (typeof onConnected === 'function') onConnected();
    }
  }, intervalMs);
};

export const stopMongoReconnectLoop = () => {
  if (reconnectTimer) {
    clearInterval(reconnectTimer);
    reconnectTimer = null;
  }
};
