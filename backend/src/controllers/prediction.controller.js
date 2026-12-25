import { isDbConnected } from '../config/db.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import {
  MATCH_WINNER_POINTS,
  NEXT_BALL_OPTIONS,
  NEXT_BALL_POINTS,
  buildLeaderboard,
  buildPredictionSummary,
} from '../services/prediction.service.js';

export const createPrediction = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' });
    }

    const matchId = (req.body?.matchId || req.params?.id || 'demo').trim();
    const predictionType =
      typeof req.body?.predictionType === 'string'
        ? req.body.predictionType.trim()
        : '';
    const rawValue =
      typeof req.body?.predictedValue === 'string'
        ? req.body.predictedValue.trim()
        : '';

    if (!matchId || !predictionType || !rawValue) {
      return res.status(400).json({
        error: 'matchId, predictionType, and predictedValue are required.',
      });
    }

    if (!['match_winner', 'next_ball'].includes(predictionType)) {
      return res.status(400).json({
        error: 'predictionType must be "match_winner" or "next_ball".',
      });
    }

    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (match.status === 'completed') {
      return res.status(400).json({
        error: 'This match has finished — winner picks are closed.',
      });
    }

    let predictedValue = rawValue.toUpperCase();
    let targetSeq = 0;

    if (predictionType === 'match_winner') {
      if (!['live', 'upcoming'].includes(match.status)) {
        return res.status(400).json({
          error: 'Winner picks are only open for live or upcoming matches.',
        });
      }
      const batCode = String(match.battingTeam?.code || '').trim().toUpperCase();
      const bowlCode = String(match.bowlingTeam?.code || '').trim().toUpperCase();
      const hasPlaceholderTeams =
        !batCode ||
        !bowlCode ||
        batCode === 'TBC' ||
        bowlCode === 'TBC' ||
        batCode === bowlCode;
      if (hasPlaceholderTeams) {
        return res.status(400).json({
          error: 'Teams are not confirmed yet for this fixture — choose another match.',
        });
      }
      const validTeams = new Set([batCode, bowlCode]);
      if (!validTeams.has(predictedValue)) {
        return res.status(400).json({
          error: `predictedValue must be one of: ${[...validTeams].join(', ')}.`,
        });
      }
      targetSeq = 0;
    } else {
      if (match.status !== 'live') {
        return res.status(400).json({
          error: 'Next-ball predictions are only available for live matches.',
        });
      }
      if (!match.isDemo && match.source !== 'demo') {
        return res.status(400).json({
          error: 'Next-ball predictions are only available on the live ball-by-ball demo stream.',
        });
      }
      // next_ball prediction targets the next unbowled delivery
      if (!NEXT_BALL_OPTIONS.includes(predictedValue)) {
        return res.status(400).json({
          error: `predictedValue must be one of: ${NEXT_BALL_OPTIONS.join(', ')}.`,
        });
      }
      const requestedSeq = Number.parseInt(String(req.body?.targetSeq ?? ''), 10);
      const nextSeq = (match.lastSeq || 0) + 1;

      if (!Number.isNaN(requestedSeq) && requestedSeq <= (match.lastSeq || 0)) {
        return res.status(409).json({
          error: `Ball #${requestedSeq} has already been bowled. Predict Ball #${nextSeq} instead.`,
        });
      }

      targetSeq =
        !Number.isNaN(requestedSeq) && requestedSeq >= nextSeq
          ? requestedSeq
          : nextSeq;
    }

    const prediction = await Prediction.create({
      userId: String(req.user.id),
      userName: req.user.name || 'Fan',
      matchId,
      matchCycle: match.matchCycle || 1,
      predictionType,
      predictedValue,
      targetSeq,
    });

    const summary = await buildPredictionSummary(
      matchId,
      match.matchCycle || 1,
      (match.lastSeq || 0) + 1
    );

    return res.status(201).json({
      message:
        predictionType === 'match_winner'
          ? `Match winner pick locked in: ${predictedValue} (+${MATCH_WINNER_POINTS} pts if correct).`
          : `Ball #${targetSeq} pick locked in: ${predictedValue} (+${NEXT_BALL_POINTS} pts if correct).`,
      prediction: prediction.toPublicJSON(),
      summary,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        error: 'You have already locked in a prediction for this slot.',
      });
    }
    return next(error);
  }
};

export const getMyPredictions = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.', predictions: [] });
    }

    const matchId = typeof req.query.matchId === 'string' ? req.query.matchId.trim() : '';
    const filter = { userId: String(req.user.id) };
    if (matchId) filter.matchId = matchId;

    const docs = await Prediction.find(filter).sort({ createdAt: -1 }).limit(30);
    const totalPointsAgg = await Prediction.aggregate([
      { $match: { userId: String(req.user.id) } },
      { $group: { _id: null, points: { $sum: '$points' } } },
    ]);

    return res.status(200).json({
      predictions: docs.map((d) => d.toPublicJSON()),
      totalPoints: totalPointsAgg[0]?.points || 0,
    });
  } catch (error) {
    return next(error);
  }
};

export const getPredictionSummary = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' });
    }

    const matchId = (req.query.matchId || req.params?.id || 'demo').trim();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const summary = await buildPredictionSummary(
      matchId,
      match.matchCycle || 1,
      (match.lastSeq || 0) + 1
    );
    return res.status(200).json({ summary });
  } catch (error) {
    return next(error);
  }
};

export const getMatchLeaderboard = async (req, res, next) => {
  try {
    if (!isDbConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.', leaderboard: [] });
    }

    const matchId = (req.params?.id || req.query.matchId || 'demo').trim();
    const leaderboard = await buildLeaderboard(matchId, 20);
    return res.status(200).json({ leaderboard });
  } catch (error) {
    return next(error);
  }
};
