import { isDbConnected } from '../config/db.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { isCricketApiConfigured } from '../services/cricketApi/cricketDataProvider.js';
import {
  syncCountrySearchMatches,
  syncRealMatches,
} from '../services/cricketApi/matchSync.service.js';
import {
  ensureDemoMatch,
  serializeMatch,
  simulateOneBall,
} from '../simulator/matchSimulator.js';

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

    await ensureDemoMatch();

    const filter = {};
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const format = typeof req.query.format === 'string' ? req.query.format.trim().toUpperCase() : '';
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
    const yearRaw = Number.parseInt(String(req.query.year ?? ''), 10);
    const includeDemo = req.query.includeDemo !== 'false';
    const onlyReal = req.query.source === 'real' || req.query.includeDemo === 'false';
    const searchTerm = country || query;

    // Live-search CricketData.org (cached 5 min) so users can find matches in ANY country
    if (searchTerm && searchTerm.length >= 2 && isCricketApiConfigured()) {
      await syncCountrySearchMatches(searchTerm);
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
    if (onlyReal) {
      filter.isDemo = false;
    } else if (!includeDemo) {
      filter.isDemo = false;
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
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? '30'), 10) || 30));
    const skip = (page - 1) * limit;

    const sort =
      status === 'upcoming'
        ? { startTime: 1 }
        : status === 'completed'
          ? { completedAt: -1, updatedAt: -1 }
          : { isDemo: 1, updatedAt: -1 };

    const [docs, total, batNames, bowlNames] = await Promise.all([
      Match.find(filter).sort(sort).skip(skip).limit(limit),
      Match.countDocuments(filter),
      Match.distinct('battingTeam.name'),
      Match.distinct('bowlingTeam.name'),
    ]);

    const availableCountries = [
      ...new Set(
        [...batNames, ...bowlNames]
          .filter((n) => n && n.toLowerCase() !== 'tbc' && n.toLowerCase() !== 'team a' && n.toLowerCase() !== 'team b')
          .map((n) => n.trim())
      ),
    ].sort((a, b) => a.localeCompare(b));

    return res.status(200).json({
      matches: docs.map(serializeMatch),
      availableCountries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      providerConfigured: isCricketApiConfigured(),
    });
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
    const doc = await Match.findOne({ matchId });
    if (!doc) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    return res.status(200).json({ match: serializeMatch(doc) });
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
    const doc = await Match.findOne({ matchId });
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
      batting: m.allBatters,
      bowling: m.allBowlers,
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
