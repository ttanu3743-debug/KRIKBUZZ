import crypto from 'node:crypto';
import { isDbConnected } from '../../config/db.js';
import { env } from '../../config/env.js';
import { Ball } from '../../models/Ball.js';
import { Match } from '../../models/Match.js';
import { serializeMatch } from '../../simulator/matchSimulator.js';
import { broadcastRealMatchUpdate } from '../../socket/index.js';
import {
  fetchCurrentMatchesFromProvider,
  fetchMatchBbbFromProvider,
  fetchMatchScorecardFromProvider,
  fetchMatchSquadFromProvider,
  isCricketApiConfigured,
  searchMatchesByQueryFromProvider,
} from './cricketDataProvider.js';

let syncTimerId = null;
let blockedUntil = 0;
let blockedReason = '';

const COOLDOWN_MS = 16 * 60_000;
const DAILY_LIMIT_COOLDOWN_MS = 60 * 60_000;

const currentKeyFingerprint = () =>
  env.cricketApiKey
    ? crypto.createHash('sha256').update(env.cricketApiKey).digest('hex').slice(0, 16)
    : '';

const loadPersistedCooldown = async () => {
  if (!isDbConnected()) return;
  try {
    const doc = await Match.db.collection('sync_state').findOne({ _id: 'cricketdata' });
    if (!doc) return;
    const fp = currentKeyFingerprint();
    // If the user replaced CRICKET_API_KEY in backend/.env, clear the old key's cooldown immediately!
    if (doc.keyFingerprint && fp && doc.keyFingerprint !== fp) {
      blockedUntil = 0;
      blockedReason = '';
      await Match.db.collection('sync_state').deleteOne({ _id: 'cricketdata' });
      console.log('[CricketAPI] Detected new CRICKET_API_KEY — cleared previous cooldown.');
      return;
    }
    if (doc.blockedUntil) {
      const ts = new Date(doc.blockedUntil).getTime();
      if (ts > Date.now()) {
        blockedUntil = ts;
        blockedReason = doc.reason || '';
      } else {
        blockedUntil = 0;
        blockedReason = '';
      }
    }
  } catch {
    // Ignore
  }
};

const setCooldown = async (reason = '') => {
  const isDailyLimit = /exceeded hits limit|hits limit/i.test(reason);
  const ms = isDailyLimit ? DAILY_LIMIT_COOLDOWN_MS : COOLDOWN_MS;
  blockedUntil = Date.now() + ms;
  blockedReason = isDailyLimit
    ? 'Daily free-tier limit (100 hits/day) reached on CricketData.org. Quota resets at midnight UTC (5:30 AM IST), or paste a new/upgraded CRICKET_API_KEY in backend/.env to sync immediately.'
    : reason || 'CricketData.org is temporarily rate limited.';
  if (!isDbConnected()) return;
  try {
    await Match.db.collection('sync_state').updateOne(
      { _id: 'cricketdata' },
      {
        $set: {
          blockedUntil: new Date(blockedUntil),
          reason: blockedReason,
          isDailyLimit,
          keyFingerprint: currentKeyFingerprint(),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
  } catch {
    // Ignore
  }
};

export const getRateLimitInfo = () => ({
  rateLimited: Date.now() < blockedUntil,
  retryInSec: Date.now() < blockedUntil ? Math.ceil((blockedUntil - Date.now()) / 1000) : 0,
  limitMessage: Date.now() < blockedUntil ? blockedReason : '',
});

const upsertNormalizedMatches = async (matches) => {
  let count = 0;
  for (const m of matches) {
    const existing = await Match.findOne({ matchId: m.matchId }).select(
      'status runs wickets overs statusText recentUpdates'
    );
    const nextScore = `${m.runs}/${m.wickets}`;
    const prevScore = existing ? `${existing.runs}/${existing.wickets}` : '';
    const wentLive = (!existing || existing.status !== 'live') && m.status === 'live';
    const changed =
      !existing ||
      existing.status !== m.status ||
      prevScore !== nextScore ||
      existing.overs !== m.overs ||
      existing.statusText !== m.statusText;

    const updateDoc = { $set: m };
    if (changed && m.status !== 'upcoming') {
      const entry = {
        score: nextScore,
        overs: m.overs || '0.0',
        statusText: m.statusText || '',
        recordedAt: new Date(),
      };
      updateDoc.$push = {
        recentUpdates: {
          $each: [entry],
          $slice: -20,
        },
      };
    }

    const updated = await Match.findOneAndUpdate(
      { matchId: m.matchId },
      updateDoc,
      { upsert: true, returnDocument: 'after' }
    );
    if (updated && updated.status === 'live') {
      broadcastRealMatchUpdate(serializeMatch(updated), { wentLive });
    }
    count += 1;
  }
  return count;
};

export const syncRealMatches = async () => {
  if (!isDbConnected() || !isCricketApiConfigured()) {
    return { synced: 0, configured: isCricketApiConfigured() };
  }

  if (Date.now() < blockedUntil) {
    return {
      synced: 0,
      configured: true,
      rateLimited: true,
      retryInSec: Math.ceil((blockedUntil - Date.now()) / 1000),
    };
  }

  try {
    const { matches } = await fetchCurrentMatchesFromProvider();
    const count = await upsertNormalizedMatches(matches);
    console.log(`[CricketAPI] Synced ${count} real matches from CricketData.org`);
    return { synced: count, configured: true };
  } catch (err) {
    if (err.isRateLimited || /blocked|limit|quota/i.test(err.message)) {
      await setCooldown(err.message);
      console.warn(`[CricketAPI] ${blockedReason || err.message}`);
    } else {
      console.warn('[CricketAPI] Sync skipped:', err.message);
    }
    return { synced: 0, configured: true, error: err.message };
  }
};

export const syncCountrySearchMatches = async (query) => {
  if (!isDbConnected() || !isCricketApiConfigured() || !query || Date.now() < blockedUntil) {
    return 0;
  }
  try {
    const matches = await searchMatchesByQueryFromProvider(query);
    if (matches.length === 0) return 0;
    return await upsertNormalizedMatches(matches);
  } catch (err) {
    if (err.isRateLimited || /blocked|limit|quota/i.test(err.message)) {
      await setCooldown();
    }
    return 0;
  }
};

/**
 * Lazily fetches & caches full player squads (with photos) and live scorecard
 * when a user opens/clicks a specific real match. Respects MongoDB staleness windows
 * and global rate-limit backoff so repeated clicks use 0 extra API quota.
 */
export const syncMatchDetails = async (matchId, { needSquad = true, needScorecard = true } = {}) => {
  if (!isDbConnected() || !matchId) return { match: null, rateLimited: false, error: '' };

  const match = await Match.findOne({ matchId });
  if (!match) return { match: null, rateLimited: false, error: '' };

  if (match.isDemo || match.source === 'demo' || !match.externalId || !isCricketApiConfigured()) {
    return { match, rateLimited: false, error: '' };
  }

  const now = Date.now();
  const isCompleted = match.status === 'completed';
  const squadAgeMs = match.squadsSyncedAt ? now - new Date(match.squadsSyncedAt).getTime() : Infinity;
  const scorecardAgeMs = match.scorecardSyncedAt
    ? now - new Date(match.scorecardSyncedAt).getTime()
    : Infinity;

  const shouldFetchSquad =
    needSquad &&
    match.status !== 'upcoming' &&
    (match.squadsSyncedAt == null || squadAgeMs > 12 * 60 * 60_000);
  const shouldFetchScorecard =
    needScorecard &&
    match.status !== 'upcoming' &&
    (match.scorecardSyncedAt == null ||
      (!isCompleted && scorecardAgeMs > 10 * 60_000) ||
      (isCompleted && scorecardAgeMs > 7 * 24 * 60 * 60_000));
  const bbbAgeMs = match.bbbSyncedAt ? now - new Date(match.bbbSyncedAt).getTime() : Infinity;
  const shouldFetchBbb =
    process.env.ENABLE_CRICKET_BBB === 'true' &&
    needScorecard &&
    match.status !== 'upcoming' &&
    ((!isCompleted && bbbAgeMs > 15 * 60_000) || (isCompleted && bbbAgeMs > 7 * 24 * 60 * 60_000));

  if (!shouldFetchSquad && !shouldFetchScorecard && !shouldFetchBbb) {
    return { match, ...getRateLimitInfo(), error: '' };
  }

  if (now < blockedUntil) {
    const rl = getRateLimitInfo();
    return {
      match,
      ...rl,
      error: rl.limitMessage || 'CricketData API is temporarily rate limited.',
    };
  }

  let updated = false;
  let lastError = '';

  if (shouldFetchSquad) {
    try {
      const squads = await fetchMatchSquadFromProvider(match.externalId);
      // Always stamp squadsSyncedAt even when API returns [] so empty responses never burn quota repeatedly
      match.squadsSyncedAt = new Date();
      updated = true;
      if (Array.isArray(squads) && squads.length > 0) {
        match.squads = squads;
      }
    } catch (err) {
      lastError = err.message;
      if (err.isRateLimited || /blocked|limit|quota/i.test(err.message)) {
        await setCooldown(err.message);
        const rl = getRateLimitInfo();
        return { match, ...rl, error: rl.limitMessage || err.message };
      }
    }
  }

  if (shouldFetchScorecard) {
    try {
      const sc = await fetchMatchScorecardFromProvider(
        match.externalId,
        isCompleted,
        match.battingTeam?.name || ''
      );
      // Always stamp scorecardSyncedAt so matches without scorecards aren't re-fetched on every click
      match.scorecardSyncedAt = new Date();
      updated = true;
      if (sc && Array.isArray(sc.scorecardInnings) && sc.scorecardInnings.length > 0) {
        match.scorecardInnings = sc.scorecardInnings;
        match.activeBatters = sc.activeBatters;
        match.allBatters = sc.allBatters;
        match.allBowlers = sc.allBowlers;
        match.currentBowlerIdx = sc.currentBowlerIdx;
        match.extras = sc.extras;
        match.wides = sc.wides;
        match.noBalls = sc.noBalls;
      }
    } catch (err) {
      lastError = err.message;
      if (err.isRateLimited || /blocked|limit|quota/i.test(err.message)) {
        await setCooldown(err.message);
      }
    }
  }

  if (shouldFetchBbb) {
    try {
      const bbbItems = await fetchMatchBbbFromProvider(match.externalId, isCompleted);
      match.bbbSyncedAt = new Date();
      updated = true;
      if (Array.isArray(bbbItems) && bbbItems.length > 0) {
        for (const b of bbbItems) {
          await Ball.updateOne(
            { matchId: match.matchId, seq: b.seq },
            {
              $set: {
                matchId: match.matchId,
                seq: b.seq,
                over: b.over,
                overBall: b.overBall,
                battingTeam: match.battingTeam?.code || '',
                bowlingTeam: match.bowlingTeam?.code || '',
                batter: b.batter,
                bowler: b.bowler,
                outcome: b.outcome,
                runs: b.runs,
                isLegal: b.isLegal,
                isWicket: b.isWicket,
                scoreAfter: b.scoreAfter,
                oversAfter: b.oversAfter,
                commentary: b.commentary,
                commentaryProvider: 'cricketdata',
              },
            },
            { upsert: true }
          );
        }
      }
    } catch (err) {
      if (err.isRateLimited || /blocked|limit|quota/i.test(err.message)) {
        await setCooldown(err.message);
      }
    }
  }

  if (updated) {
    match.markModified('squads');
    match.markModified('scorecardInnings');
    match.markModified('activeBatters');
    match.markModified('allBatters');
    match.markModified('allBowlers');
    await match.save();
    if (match.status === 'live') {
      broadcastRealMatchUpdate(serializeMatch(match));
    }
  }

  return { match, ...getRateLimitInfo(), error: lastError };
};

export const startCricketApiSync = () => {
  if (syncTimerId || !isCricketApiConfigured()) {
    if (!isCricketApiConfigured()) {
      console.log(
        '[CricketAPI] CRICKET_API_KEY not set — serving cached/DEMO matches only.'
      );
    }
    return;
  }

  // Safe 15-minute interval with 1-hit cricScore endpoint (~96 hits/24h max, under 100/day free tier)
  const intervalMs = Math.max(env.cricketSyncIntervalMs, 15 * 60_000);
  void (async () => {
    await loadPersistedCooldown();
    if (Date.now() < blockedUntil) {
      const mins = Math.ceil((blockedUntil - Date.now()) / 60_000);
      console.log(
        `[CricketAPI] Cooldown active (~${mins}m left). Skipping startup sync to avoid resetting CricketData block.`
      );
      return;
    }
    // Skip startup call if MongoDB already has freshly synced real matches (< 10 min old)
    const latestReal = await Match.findOne({ isDemo: false, rawSyncedAt: { $ne: null } })
      .sort({ rawSyncedAt: -1 })
      .select('rawSyncedAt');
    const ageMs = latestReal?.rawSyncedAt
      ? Date.now() - new Date(latestReal.rawSyncedAt).getTime()
      : Infinity;
    if (ageMs < intervalMs) {
      console.log(
        `[CricketAPI] Real matches synced ${Math.round(ageMs / 60_000)}m ago — using MongoDB cache.`
      );
      return;
    }
    await syncRealMatches();
  })();
  syncTimerId = setInterval(() => {
    void syncRealMatches();
  }, intervalMs);

  console.log(
    `[CricketAPI] Real match sync running every ${Math.round(intervalMs / 1000)}s`
  );
};

export const stopCricketApiSync = () => {
  if (syncTimerId) {
    clearInterval(syncTimerId);
    syncTimerId = null;
  }
};
