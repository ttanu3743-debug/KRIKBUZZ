import { isDbConnected } from '../../config/db.js';
import { env } from '../../config/env.js';
import { Match } from '../../models/Match.js';
import {
  fetchCurrentMatchesFromProvider,
  isCricketApiConfigured,
  searchMatchesByQueryFromProvider,
} from './cricketDataProvider.js';

let syncTimerId = null;

const upsertNormalizedMatches = async (matches) => {
  let count = 0;
  for (const m of matches) {
    await Match.findOneAndUpdate(
      { matchId: m.matchId },
      { $set: m },
      { upsert: true, returnDocument: 'after' }
    );
    count += 1;
  }
  return count;
};

export const syncRealMatches = async () => {
  if (!isDbConnected() || !isCricketApiConfigured()) {
    return { synced: 0, configured: isCricketApiConfigured() };
  }

  try {
    const { matches } = await fetchCurrentMatchesFromProvider();
    const count = await upsertNormalizedMatches(matches);
    console.log(`[CricketAPI] Synced ${count} real matches from CricketData.org`);
    return { synced: count, configured: true };
  } catch (err) {
    console.warn('[CricketAPI] Sync skipped:', err.message);
    return { synced: 0, configured: true, error: err.message };
  }
};

export const syncCountrySearchMatches = async (query) => {
  if (!isDbConnected() || !isCricketApiConfigured() || !query) {
    return 0;
  }
  try {
    const matches = await searchMatchesByQueryFromProvider(query);
    if (matches.length === 0) return 0;
    return await upsertNormalizedMatches(matches);
  } catch (err) {
    console.warn(`[CricketAPI] Search sync failed for "${query}":`, err.message);
    return 0;
  }
};

export const startCricketApiSync = () => {
  if (syncTimerId || !isCricketApiConfigured()) {
    if (!isCricketApiConfigured()) {
      console.log(
        '[CricketAPI] CRICKET_API_KEY not set — running clearly labelled DEMO matches only.'
      );
    }
    return;
  }

  void syncRealMatches();
  syncTimerId = setInterval(() => {
    void syncRealMatches();
  }, env.cricketSyncIntervalMs);

  console.log(
    `[CricketAPI] Real match sync running every ${Math.round(
      env.cricketSyncIntervalMs / 1000
    )}s`
  );
};

export const stopCricketApiSync = () => {
  if (syncTimerId) {
    clearInterval(syncTimerId);
    syncTimerId = null;
  }
};
