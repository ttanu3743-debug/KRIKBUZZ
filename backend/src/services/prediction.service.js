import { Prediction } from '../models/Prediction.js';
import { broadcastPredictionSettled } from '../socket/index.js';

export const NEXT_BALL_POINTS = 10;
export const MATCH_WINNER_POINTS = 25;

export const NEXT_BALL_OPTIONS = ['0', '1', '2', '3', '4', '6', 'W', 'EX'];

const normalizeBallOutcome = (outcome) =>
  outcome === 'Wd' || outcome === 'Nb' ? 'EX' : outcome;

/**
 * Settles all unsettled next_ball predictions targeting `ball.seq`.
 */
export const settleNextBallPredictions = async (matchId, matchCycle, ball) => {
  try {
    const pending = await Prediction.find({
      matchId,
      matchCycle,
      predictionType: 'next_ball',
      targetSeq: ball.seq,
      isSettled: false,
    });

    if (pending.length === 0) return [];

    const actualNormalized = normalizeBallOutcome(ball.outcome);
    const settled = [];

    for (const pred of pending) {
      const predVal = pred.predictedValue.toUpperCase();
      const isCorrect =
        predVal === ball.outcome.toUpperCase() || predVal === actualNormalized;
      pred.actualValue = ball.outcome;
      pred.isCorrect = isCorrect;
      pred.points = isCorrect ? NEXT_BALL_POINTS : 0;
      pred.isSettled = true;
      await pred.save();
      settled.push(pred.toPublicJSON());
    }

    broadcastPredictionSettled(matchId, {
      predictionType: 'next_ball',
      targetSeq: ball.seq,
      actualValue: ball.outcome,
      settled,
    });

    return settled;
  } catch (err) {
    console.error('[Predictions] Error settling next_ball:', err.message);
    return [];
  }
};

/**
 * Settles all unsettled match_winner predictions when a match cycle concludes.
 */
export const settleMatchWinnerPredictions = async (
  matchId,
  matchCycle,
  winnerCode // e.g. 'IND', 'AUS', or 'TIE'
) => {
  try {
    const pending = await Prediction.find({
      matchId,
      matchCycle,
      predictionType: 'match_winner',
      isSettled: false,
    });

    if (pending.length === 0) return [];

    const settled = [];
    for (const pred of pending) {
      const isCorrect =
        winnerCode !== 'TIE' &&
        pred.predictedValue.toUpperCase() === winnerCode.toUpperCase();
      pred.actualValue = winnerCode;
      pred.isCorrect = winnerCode === 'TIE' ? false : isCorrect;
      pred.points = isCorrect ? MATCH_WINNER_POINTS : 0;
      pred.isSettled = true;
      await pred.save();
      settled.push(pred.toPublicJSON());
    }

    broadcastPredictionSettled(matchId, {
      predictionType: 'match_winner',
      matchCycle,
      actualValue: winnerCode,
      settled,
    });

    return settled;
  } catch (err) {
    console.error('[Predictions] Error settling match_winner:', err.message);
    return [];
  }
};

/**
 * Computes community pick percentages and leaderboard standings from MongoDB.
 */
export const buildPredictionSummary = async (matchId, matchCycle, nextSeq) => {
  const [winnerAgg, ballAgg] = await Promise.all([
    Prediction.aggregate([
      {
        $match: {
          matchId,
          matchCycle,
          predictionType: 'match_winner',
        },
      },
      { $group: { _id: '$predictedValue', count: { $sum: 1 } } },
    ]),
    Prediction.aggregate([
      {
        $match: {
          matchId,
          matchCycle,
          predictionType: 'next_ball',
          targetSeq: nextSeq,
        },
      },
      { $group: { _id: '$predictedValue', count: { $sum: 1 } } },
    ]),
  ]);

  const toPctMap = (rows, keys) => {
    const total = rows.reduce((sum, r) => sum + r.count, 0);
    const counts = {};
    for (const k of keys) counts[k] = 0;
    for (const r of rows) counts[r._id] = r.count;
    const pcts = {};
    for (const k of keys) {
      pcts[k] = total > 0 ? Math.round((counts[k] * 100) / total) : 0;
    }
    return { total, counts, pcts };
  };

  return {
    matchId,
    matchCycle,
    nextSeq,
    matchWinner: toPctMap(winnerAgg, ['IND', 'AUS']),
    nextBall: toPctMap(ballAgg, ['0', '1', '2', '4', '6', 'W', 'EX']),
  };
};

export const buildLeaderboard = async (matchId, limit = 20) => {
  const rows = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        points: { $sum: '$points' },
        totalPredictions: { $sum: 1 },
        correctCount: {
          $sum: { $cond: [{ $eq: ['$isCorrect', true] }, 1, 0] },
        },
        settledCount: {
          $sum: { $cond: [{ $eq: ['$isSettled', true] }, 1, 0] },
        },
      },
    },
    { $sort: { points: -1, correctCount: -1, totalPredictions: -1 } },
    { $limit: limit },
  ]);

  return rows.map((row, index) => ({
    rank: index + 1,
    userId: row._id,
    name: row.userName || 'Fan',
    points: row.points,
    correct: row.correctCount,
    settled: row.settledCount,
    total: row.totalPredictions,
  }));
};
