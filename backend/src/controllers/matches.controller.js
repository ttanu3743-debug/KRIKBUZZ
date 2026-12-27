import { isDbConnected } from '../config/db.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { isCricketApiConfigured } from '../services/cricketApi/cricketDataProvider.js';
import {
  getRateLimitInfo,
  syncCountrySearchMatches,
  syncMatchDetails,
  syncRealMatches,
} from '../services/cricketApi/matchSync.service.js';
import { resolvePlayerPhotos } from '../services/playerPhoto.service.js';
import {
  ensureDemoMatch,
  serializeMatch,
  simulateOneBall,
} from '../simulator/matchSimulator.js';
import { classifyMatchCategory } from '../utils/matchCategory.js';
import { buildKnownTeamSquads } from '../services/knownSquads.service.js';

const isValidUpcomingDoc = (doc) => {
  if (!doc || doc.isDemo || doc.status !== 'upcoming') return true;
  const batName = String(doc.battingTeam?.name || doc.battingTeam?.code || '').trim().toLowerCase();
  const bowlName = String(doc.bowlingTeam?.name || doc.bowlingTeam?.code || '').trim().toLowerCase();
  const isTbc = (v) =>
    !v || v === 'tbc' || v === 'team tbc' || v === 'team a' || v === 'team b';
  if (isTbc(batName) || isTbc(bowlName) || batName === bowlName) return false;
  const startMs = doc.startTime ? new Date(doc.startTime).getTime() : NaN;
  if (Number.isNaN(startMs)) return false;
  return startMs >= Date.now() - 15 * 60_000;
};

const isStaleLiveDoc = (doc) => {
  if (!doc || doc.isDemo || doc.status !== 'live') return false;
  const now = Date.now();
  const syncedMs = doc.rawSyncedAt ? new Date(doc.rawSyncedAt).getTime() : 0;
  const startMs = doc.startTime ? new Date(doc.startTime).getTime() : 0;
  const staleSync = !syncedMs || now - syncedMs > 2 * 60 * 60_000;
  if (!staleSync) return false;
  const fmt = String(doc.format || '').toUpperCase();
  if (fmt === 'T20' && startMs && now - startMs > 4 * 60 * 60_000) return true;
  if (fmt === 'ODI' && startMs && now - startMs > 9 * 60 * 60_000) return true;
  return Boolean(syncedMs && now - syncedMs > 6 * 60 * 60_000);
};

// Short-lived in-memory caches so Schedule & Home switches respond in <5ms
// instead of repeatedly re-scanning MongoDB Atlas on every tab/filter click.
const LIST_CACHE_TTL_MS = 15_000;
const responseCache = new Map();
let summaryCache = { expiresAt: 0, counts: null, availableCountries: null };

export const invalidateMatchesCache = () => {
  responseCache.clear();
  summaryCache = { expiresAt: 0, counts: null, availableCountries: null };
};

/**
 * GET /api/matches?status=live|upcoming|completed&format=&q=&year=&includeDemo=true&page=1&limit=30
 */
export const listMatches = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({
        error: 'MongoDB is not connected.',
        matches: [],
      });
    }

    const filter = { isDemo: false };
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const format = typeof req.query.format === 'string' ? req.query.format.trim().toUpperCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
    const yearRaw = Number.parseInt(String(req.query.year ?? ''), 10);
    const includeDemo = req.query.includeDemo === 'true';
    const remoteSearch = req.query.remote === 'true';

    if (includeDemo) {
      delete filter.isDemo;
      await ensureDemoMatch();
    }

    // Only hit external CricketData.org search when explicitly requested (prevents quota exhaustion)
    if (remoteSearch && (country || query) && isCricketApiConfigured()) {
      await syncCountrySearchMatches(country || query);
    }

    if (['live', 'upcoming', 'completed'].includes(status)) {
      filter.status = status;
    }
    if (['T20', 'ODI', 'TEST'].includes(format)) {
      filter.format = format;
    }
    if (!Number.isNaN(yearRaw) && yearRaw >= 1900 && yearRaw <= 2100) {
      filter.year = yearRaw;
    }

    const andClauses = [];
    if (country) {
      const crx = new RegExp(country.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      andClauses.push({
        $or: [
          { 'battingTeam.name': crx },
          { 'battingTeam.code': crx },
          { 'bowlingTeam.name': crx },
          { 'bowlingTeam.code': crx },
          { venue: crx },
          { tournament: crx },
          { title: crx },
        ],
      });
    }
    if (query) {
      const qrx = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      andClauses.push({
        $or: [
          { title: qrx },
          { tournament: qrx },
          { series: qrx },
          { venue: qrx },
          { 'battingTeam.name': qrx },
          { 'battingTeam.code': qrx },
          { 'bowlingTeam.name': qrx },
          { 'bowlingTeam.code': qrx },
        ],
      });
    }
    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(250, Math.max(1, Number.parseInt(String(req.query.limit ?? '100'), 10) || 100));
    const skip = (page - 1) * limit;

    const cacheKey = `${status}|${format}|${category}|${query}|${country}|${Number.isNaN(yearRaw) ? '' : yearRaw}|${includeDemo}|${page}|${limit}`;
    const nowMs = Date.now();
    if (!remoteSearch) {
      const cached = responseCache.get(cacheKey);
      if (cached && cached.expiresAt > nowMs) {
        return res.status(200).json(cached.payload);
      }
    }

    const sort =
      status === 'upcoming'
        ? { startTime: 1 }
        : status === 'completed'
          ? { completedAt: -1, updatedAt: -1 }
          : { isDemo: 1, updatedAt: -1 };

    const needSummary = summaryCache.expiresAt <= nowMs;
    const [allRealDocs, docs] = await Promise.all([
      needSummary
        ? Match.find({ isDemo: false })
            .select('status format startTime rawSyncedAt tournament series title battingTeam.name battingTeam.code bowlingTeam.name bowlingTeam.code')
            .lean()
        : Promise.resolve(null),
      Match.find(filter)
        .select('-squads -scorecardInnings -allBatters -allBowlers -recentUpdates')
        .sort(sort)
        .lean(),
    ]);

    let counts = summaryCache.counts;
    let availableCountries = summaryCache.availableCountries;

    if (needSummary && allRealDocs) {
      // Derive distinct team names in memory from allRealDocs (saves 2 MongoDB round-trips!)
      const teamNameSet = new Set();
      for (const d of allRealDocs) {
        if (d.battingTeam?.name) teamNameSet.add(d.battingTeam.name.trim());
        if (d.bowlingTeam?.name) teamNameSet.add(d.bowlingTeam.name.trim());
      }

      // Compute accurate counts across the 3 categories & 3 statuses (excluding stale stuck-live matches)
      counts = {
        total: { live: 0, upcoming: 0, completed: 0, all: 0 },
        india_state: { live: 0, upcoming: 0, completed: 0, all: 0 },
        india_intl: { live: 0, upcoming: 0, completed: 0, all: 0 },
        international: { live: 0, upcoming: 0, completed: 0, all: 0 },
      };
      for (const d of allRealDocs) {
        if (d.status === 'upcoming' && !isValidUpcomingDoc(d)) continue;
        const cat = classifyMatchCategory(d);
        const effectiveStatus = isStaleLiveDoc(d) ? 'completed' : d.status;
        if (counts[cat] && ['live', 'upcoming', 'completed'].includes(effectiveStatus)) {
          counts[cat][effectiveStatus] += 1;
          counts[cat].all += 1;
          counts.total[effectiveStatus] += 1;
          counts.total.all += 1;
        }
      }

      availableCountries = [...teamNameSet]
        .filter((n) => n && n.toLowerCase() !== 'tbc' && n.toLowerCase() !== 'team a' && n.toLowerCase() !== 'team b')
        .sort((a, b) => a.localeCompare(b));

      summaryCache = {
        expiresAt: nowMs + LIST_CACHE_TTL_MS,
        counts,
        availableCountries,
      };
    }

    let filteredDocs = ['india_state', 'india_intl', 'international'].includes(category)
      ? docs.filter((d) => classifyMatchCategory(d) === category)
      : docs;
    if (status === 'live') {
      filteredDocs = filteredDocs.filter((d) => !isStaleLiveDoc(d));
    } else if (status === 'upcoming') {
      filteredDocs = filteredDocs.filter(isValidUpcomingDoc);
    } else if (!status) {
      filteredDocs = filteredDocs.filter(
        (d) => d.status !== 'upcoming' || isValidUpcomingDoc(d)
      );
    }

    const total = filteredDocs.length;
    const pagedDocs = filteredDocs.slice(skip, skip + limit);

    const payload = {
      matches: pagedDocs.map(serializeMatch),
      counts,
      availableCountries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      providerConfigured: isCricketApiConfigured(),
    };

    if (!remoteSearch) {
      if (responseCache.size > 60) responseCache.clear();
      responseCache.set(cacheKey, { expiresAt: nowMs + LIST_CACHE_TTL_MS, payload });
    }

    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/matches/:id
 */
export const getMatchById = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' });
    }
    const matchId = req.params.id?.trim();
    if (!matchId) {
      return res.status(400).json({ error: 'Match ID is required.' });
    }
    if (matchId === 'demo') {
      await ensureDemoMatch('demo');
    }
    const { match: doc, rateLimited, retryInSec, error: syncError } = await syncMatchDetails(matchId, {
      needSquad: true,
      needScorecard: true,
    });
    if (!doc) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const serialized = serializeMatch(doc);
    if (!serialized.isDemo && serialized.squads.length === 0) {
      const known = await buildKnownTeamSquads(doc);
      if (known.squads.length > 0) {
        serialized.squads = known.squads;
        serialized.squadSource = known.squadSource;
      }
    }
    return res.status(200).json({
      match: serialized,
      rateLimited: Boolean(rateLimited),
      retryInSec: retryInSec || 0,
      syncError: syncError || '',
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/matches/:id/scorecard
 */
export const getMatchScorecard = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' });
    }
    const matchId = req.params.id?.trim();
    const { match: doc, rateLimited, retryInSec, error: syncError } = await syncMatchDetails(matchId, {
      needSquad: false,
      needScorecard: true,
    });
    if (!doc) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const m = serializeMatch(doc);
    return res.status(200).json({
      matchId: m.matchId,
      isDemo: m.isDemo,
      status: m.status,
      battingTeam: m.battingTeam,
      bowlingTeam: m.bowlingTeam,
      score: `${m.runs}/${m.wickets}`,
      overs: m.overs,
      extras: m.extras,
      wides: m.wides,
      noBalls: m.noBalls,
      firstInningsSummary: m.firstInningsSummary,
      inningsSummaries: doc.inningsSummaries || [],
      scorecardInnings: doc.scorecardInnings || [],
      batting: m.allBatters,
      bowling: m.allBowlers,
      activeBatters: m.activeBatters,
      activeBowler: m.activeBowler,
      squads: doc.squads || [],
      scorecardSyncedAt: doc.scorecardSyncedAt || null,
      rateLimited: Boolean(rateLimited),
      retryInSec: retryInSec || 0,
      syncError: syncError || '',
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/matches/:id/squad
 */
export const getMatchSquad = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.', squads: [] });
    }
    const matchId = req.params.id?.trim();
    const { match: doc, rateLimited, retryInSec, error: syncError } = await syncMatchDetails(matchId, {
      needSquad: true,
      needScorecard: true,
    });
    if (!doc) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    const m = serializeMatch(doc);
    const rl = getRateLimitInfo();
    return res.status(200).json({
      matchId: m.matchId,
      isDemo: m.isDemo,
      squads: doc.squads || [],
      scorecardInnings: doc.scorecardInnings || [],
      activeBatters: m.activeBatters,
      activeBowler: m.activeBowler,
      allBatters: m.allBatters,
      allBowlers: m.allBowlers,
      squadsSyncedAt: doc.squadsSyncedAt || null,
      scorecardSyncedAt: doc.scorecardSyncedAt || null,
      rateLimited: Boolean(rateLimited || rl.rateLimited),
      retryInSec: retryInSec || rl.retryInSec || 0,
      syncError: syncError || '',
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/matches/:id/commentary
 */
export const getMatchCommentary = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.', commentary: [] });
    }
    const matchId = req.params.id?.trim();
    const docs = await Ball.find({ matchId }).sort({ seq: -1 }).limit(60);
    return res.status(200).json({
      matchId,
      commentary: docs.map((d) => d.toEventJSON()),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/matches/sync (admin only — manually refresh external Cricket API cache)
 */
export const triggerMatchSync = async (_req, res, next) => {
  try {
    const result = await syncRealMatches();
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/matches/:id/balls?since=<seq>
 * Exact contract: { "balls": [...] }
 */
export const getMatchBalls = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({
        error: 'MongoDB is not connected.',
        balls: [],
      });
    }

    const matchId = req.params.id?.trim();
    if (!matchId) {
      return res.status(400).json({ error: 'Match ID is required.' });
    }

    const rawSince = Number.parseInt(String(req.query.since ?? '0'), 10);
    const since = Number.isNaN(rawSince) || rawSince < 0 ? 0 : rawSince;

    const docs = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .limit(500);

    return res.status(200).json({
      balls: docs.map((doc) => doc.toEventJSON()),
    });
  } catch (err) {
    return next(err);
  }
};

export const lookupPlayerPhotos = async (req, res, next) => {
  try {
    const names = Array.isArray(req.body?.names) ? req.body.names : [];
    const photos = await resolvePlayerPhotos(names);
    return res.status(200).json({ photos });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/matches/:id/simulate (admin only)
 */
export const triggerSimulation = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' });
    }

    const matchId = req.params.id?.trim() || 'demo';
    const result = await simulateOneBall(matchId);
    if (!result) {
      return res.status(503).json({ error: 'Simulator could not generate a ball.' });
    }

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
};
