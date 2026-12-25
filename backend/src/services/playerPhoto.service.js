import { isDbConnected } from '../config/db.js';
import { Match } from '../models/Match.js';

const memoryCache = new Map();
const LOCAL_PHOTOS = {
  'rohit sharma': '/players/ind-captain.jpg',
  'r. sharma': '/players/ind-captain.jpg',
  'pat cummins': '/players/aus-captain.jpg',
  'p. cummins': '/players/aus-captain.jpg',
};

const norm = (name = '') =>
  String(name)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const fetchWikipediaCricketerPhoto = async (name) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'KrikbuzzLive/1.0 (cricket match centre)' },
      }
    );
    if (!resp.ok) return '';
    const data = await resp.json();
    const desc = `${data.description || ''} ${(data.extract || '').slice(0, 160)}`;
    if (!/cricket/i.test(desc)) return '';
    return data.thumbnail?.source || '';
  } catch {
    return '';
  } finally {
    clearTimeout(timeout);
  }
};

export const resolvePlayerPhotos = async (names = []) => {
  const unique = [...new Set(names.map((n) => String(n || '').trim()).filter((n) => n.length >= 2))].slice(0, 40);
  const result = {};
  const missing = [];

  for (const name of unique) {
    const key = norm(name);
    if (LOCAL_PHOTOS[key]) {
      result[name] = LOCAL_PHOTOS[key];
      continue;
    }
    if (memoryCache.has(key)) {
      result[name] = memoryCache.get(key);
      continue;
    }
    missing.push({ name, key });
  }

  if (missing.length === 0) return result;

  // Check MongoDB persistent cache
  let dbHits = new Map();
  if (isDbConnected()) {
    try {
      const docs = await Match.db
        .collection('player_photos')
        .find({ _id: { $in: missing.map((m) => m.key) } })
        .toArray();
      dbHits = new Map(docs.map((d) => [d._id, d.url || '']));
    } catch {
      // Ignore cache read failures
    }
  }

  const toFetch = [];
  for (const item of missing) {
    if (dbHits.has(item.key)) {
      const cachedUrl = dbHits.get(item.key);
      memoryCache.set(item.key, cachedUrl);
      result[item.name] = cachedUrl;
    } else {
      toFetch.push(item);
    }
  }

  // Fetch up to 12 uncached players concurrently from Wikipedia REST API
  const batch = toFetch.slice(0, 12);
  await Promise.all(
    batch.map(async ({ name, key }) => {
      const url = await fetchWikipediaCricketerPhoto(name);
      memoryCache.set(key, url);
      result[name] = url;
      if (isDbConnected()) {
        try {
          await Match.db.collection('player_photos').updateOne(
            { _id: key },
            { $set: { name, url, updatedAt: new Date() } },
            { upsert: true }
          );
        } catch {
          // Ignore cache write errors
        }
      }
    })
  );

  return result;
};
