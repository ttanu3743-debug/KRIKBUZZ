const WINDOW_MS = 10_000; // 10 seconds
const MAX_MESSAGES_PER_WINDOW = 5;

const userBuckets = new Map();

/**
 * Allows at most 5 chat messages per user within a sliding 10-second window.
 * Returns HTTP 429 when exceeded.
 */
export const chatRateLimiter = (req, res, next) => {
  const userKey = req.user?.id || req.ip;
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  const timestamps = (userBuckets.get(userKey) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= MAX_MESSAGES_PER_WINDOW) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((timestamps[0] + WINDOW_MS - now) / 1000)
    );
    res.set('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      error: `Rate limit exceeded: max ${MAX_MESSAGES_PER_WINDOW} messages per 10 seconds. Try again in ${retryAfterSec}s.`,
    });
  }

  timestamps.push(now);
  userBuckets.set(userKey, timestamps);

  // Light cleanup so memory stays bounded
  if (userBuckets.size > 5000) {
    for (const [key, list] of userBuckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        userBuckets.delete(key);
      } else {
        userBuckets.set(key, fresh);
      }
    }
  }

  return next();
};
