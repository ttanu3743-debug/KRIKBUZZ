import { isDbConnected } from '../config/db.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { callGemini } from '../services/gemini.service.js';
import { serializeMatch } from '../simulator/matchSimulator.js';

const MAX_QUESTION_LENGTH = 300;

const loadStoredMatchContext = async (matchId) => {
  if (!isDbConnected()) return null;

  try {
    const matchDoc = await Match.findOne({ matchId });
    const recentBallDocs = await Ball.find({ matchId })
      .sort({ seq: -1 })
      .limit(12);

    if (!matchDoc && recentBallDocs.length === 0) {
      return null;
    }

    const match = matchDoc ? serializeMatch(matchDoc) : null;
    const allBatters = match?.allBatters || [];
    const allBowlers = match?.allBowlers || [];

    const topScorer = [...allBatters].sort((a, b) => b.runs - a.runs)[0] || null;
    const mostBoundaries =
      [...allBatters].sort(
        (a, b) => b.fours + b.sixes - (a.fours + a.sixes)
      )[0] || null;
    const topBowler =
      [...allBowlers].sort(
        (a, b) => b.wickets - a.wickets || a.runs - b.runs
      )[0] || null;

    return {
      matchId,
      status: match?.status || 'live',
      innings: match?.innings ?? 1,
      matchCycle: match?.matchCycle ?? 1,
      battingTeam: match?.battingTeam?.code || null,
      bowlingTeam: match?.bowlingTeam?.code || null,
      score: match ? `${match.runs}/${match.wickets}` : null,
      runs: match?.runs ?? 0,
      wickets: match?.wickets ?? 0,
      overs: match?.overs || '0.0',
      currentRunRate: match?.runRate ?? 0,
      target: match?.target ?? null,
      runsRequired: match?.runsRequired ?? null,
      ballsRemaining: match?.ballsRemaining ?? null,
      requiredRunRate: match?.requiredRunRate ?? null,
      firstInningsSummary: match?.firstInningsSummary || null,
      lastResult: match?.lastResult || null,
      extras: match?.extras ?? 0,
      wides: match?.wides ?? 0,
      noBalls: match?.noBalls ?? 0,
      partnership: match?.partnership || null,
      activeBatters: match?.activeBatters || [],
      activeBowler: match?.activeBowler || null,
      topScorer: topScorer
        ? {
            name: topScorer.name,
            runs: topScorer.runs,
            balls: topScorer.balls,
            fours: topScorer.fours,
            sixes: topScorer.sixes,
          }
        : null,
      mostBoundaries: mostBoundaries
        ? {
            name: mostBoundaries.name,
            totalBoundaries: mostBoundaries.fours + mostBoundaries.sixes,
            fours: mostBoundaries.fours,
            sixes: mostBoundaries.sixes,
          }
        : null,
      topBowler: topBowler
        ? {
            name: topBowler.name,
            wickets: topBowler.wickets,
            runs: topBowler.runs,
            overs: topBowler.overs,
          }
        : null,
      battingScorecard: allBatters,
      bowlingScorecard: allBowlers,
      recentBalls: recentBallDocs
        .reverse()
        .map((b) => ({
          seq: b.seq,
          overBall: b.overBall,
          batter: b.batter,
          bowler: b.bowler,
          outcome: b.outcome,
          runs: b.runs,
          scoreAfter: b.scoreAfter,
          commentary: b.commentary || null,
        })),
    };
  } catch {
    return null;
  }
};

const buildDeterministicStatAnswer = (question, ctx) => {
  if (!ctx) return null;
  const q = question.toLowerCase();

  if (q.includes('top scorer') || q.includes('most runs') || q.includes('highest score')) {
    return ctx.topScorer
      ? `Top scorer for ${ctx.battingTeam} is ${ctx.topScorer.name} with ${ctx.topScorer.runs} runs off ${ctx.topScorer.balls} balls (${ctx.topScorer.fours} fours, ${ctx.topScorer.sixes} sixes).`
      : 'No batting runs have been recorded yet in this innings.';
  }
  if (q.includes('boundar') || q.includes('four') || q.includes('six')) {
    return ctx.mostBoundaries
      ? `${ctx.mostBoundaries.name} has hit the most boundaries with ${ctx.mostBoundaries.totalBoundaries} (${ctx.mostBoundaries.fours} fours, ${ctx.mostBoundaries.sixes} sixes).`
      : 'No boundary statistics are recorded yet.';
  }
  if (q.includes('wicket')) {
    return `${ctx.wickets} wicket${ctx.wickets === 1 ? ' has' : 's have'} fallen so far. ${ctx.battingTeam} is ${ctx.score} in ${ctx.overs} overs.`;
  }
  if (q.includes('run rate') || q.includes('crr') || q.includes('rrr')) {
    const reqPart =
      ctx.target && ctx.requiredRunRate
        ? ` Required run rate is ${ctx.requiredRunRate}.`
        : '';
    return `The current run rate is ${ctx.currentRunRate} (${ctx.battingTeam} ${ctx.score} in ${ctx.overs} overs).${reqPart}`;
  }
  if (q.includes('require') || q.includes('target') || q.includes('need')) {
    return ctx.target
      ? `${ctx.battingTeam} needs ${ctx.runsRequired} runs from ${ctx.ballsRemaining} balls to reach the target of ${ctx.target}.`
      : `${ctx.battingTeam} is batting first (${ctx.score} in ${ctx.overs} overs), so no chase target has been set yet.`;
  }
  if (q.includes('bowler') || q.includes('bowling')) {
    return ctx.topBowler
      ? `Leading bowler is ${ctx.topBowler.name} with ${ctx.topBowler.wickets} wicket${ctx.topBowler.wickets === 1 ? '' : 's'} for ${ctx.topBowler.runs} runs in ${ctx.topBowler.overs} overs.`
      : 'No bowling figures are recorded yet.';
  }
  if (q.includes('score') || q.includes('over')) {
    return `${ctx.battingTeam} is currently ${ctx.score} in ${ctx.overs} overs (CRR ${ctx.currentRunRate}).`;
  }

  return `${ctx.battingTeam} is currently ${ctx.score} in ${ctx.overs} overs (CRR ${ctx.currentRunRate}, ${ctx.wickets} wicket${ctx.wickets === 1 ? '' : 's'} fallen).`;
};

/**
 * POST /api/matches/:id/ask
 * Exact contract: { "answer": "..." }
 * Retrieves verified match statistics from MongoDB; never invents numbers.
 */
export const askTheMatch = async (req, res, next) => {
  try {
    const matchId = req.params.id?.trim() || 'demo';
    const rawQuestion =
      typeof req.body?.question === 'string'
        ? req.body.question
        : typeof req.body?.q === 'string'
          ? req.body.q
          : '';
    const question = rawQuestion.trim();

    if (!question) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        error: `Question must be ${MAX_QUESTION_LENGTH} characters or fewer.`,
      });
    }

    const matchContext = await loadStoredMatchContext(matchId);

    const systemInstruction = matchContext
      ? 'You are Krikbuzz Live AI, a concise, accurate cricket match assistant. ' +
        'Answer questions about this live match using ONLY the verified JSON match data provided below (retrieved directly from MongoDB). ' +
        'NEVER invent, guess, or alter any score, wicket, player stat, or boundary count. ' +
        'If a specific stat is null or unavailable in the JSON (e.g., runsRequired during innings 1 when target is null), state that clearly. ' +
        'Keep answers concise (1–3 sentences) and cite exact figures from the data.'
      : 'You are Krikbuzz Live AI, a concise cricket assistant. ' +
        'There are currently NO stored live match statistics in MongoDB for this match. ' +
        'Never invent scores, wickets, run rates, or player stats. ' +
        'If asked about match stats, state clearly that MongoDB has no stored data for this match yet. ' +
        'For general cricket rules or terminology questions, answer helpfully in 2–3 sentences.';

    const prompt = matchContext
      ? `Verified live match data (MongoDB):\n${JSON.stringify(matchContext, null, 2)}\n\nUser question: ${question}`
      : `Match ID: ${matchId}\nStored MongoDB match data: NONE\n\nUser question: ${question}`;

    try {
      const answer = await callGemini({
        prompt,
        systemInstruction,
        temperature: 0.15,
        maxOutputTokens: 240,
        timeoutMs: 25000,
      });

      return res.status(200).json({
        answer,
        hasMatchData: Boolean(matchContext),
        provider: 'gemini',
      });
    } catch (aiErr) {
      // If Gemini hits rate limit/quota (429) or timeout, answer directly from verified MongoDB stats.
      const fallbackAnswer = buildDeterministicStatAnswer(question, matchContext);
      if (fallbackAnswer) {
        return res.status(200).json({
          answer: fallbackAnswer,
          hasMatchData: true,
          provider: 'mongodb-stats',
        });
      }
      throw aiErr;
    }
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return next(err);
  }
};
