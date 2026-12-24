import { env } from '../config/env.js';
import { callGemini } from './gemini.service.js';

const buildFallbackCommentary = (ball) => {
  const { bowler, batter, outcome, runs, scoreAfter, overBall } = ball;
  switch (outcome) {
    case '4':
      return `(${overBall}) ${bowler} to ${batter}, FOUR! Pierces the gap cleanly to reach the rope (${scoreAfter}).`;
    case '6':
      return `(${overBall}) ${bowler} to ${batter}, SIX! Launched high over the boundary (${scoreAfter}).`;
    case 'W':
      return `(${overBall}) ${bowler} to ${batter}, OUT! Wicket falls as the bowling side strikes (${scoreAfter}).`;
    case 'Wd':
      return `(${overBall}) ${bowler} to ${batter}, WIDE! Extra run conceded down the side (${scoreAfter}).`;
    case 'Nb':
      return `(${overBall}) ${bowler} to ${batter}, NO BALL! Overstepped delivery adds ${runs} extra (${scoreAfter}).`;
    case '0':
      return `(${overBall}) ${bowler} to ${batter}, dot ball. Tight line gives away no run (${scoreAfter}).`;
    default:
      return `(${overBall}) ${bowler} to ${batter}, ${runs} run${runs === 1 ? '' : 's'} taken (${scoreAfter}).`;
  }
};

let lastGeminiCallAt = 0;
const MIN_GEMINI_COMMENTARY_INTERVAL_MS = 25_000; // Preserve free-tier RPM quota for Ask AI & Moderation

/**
 * Generates ONE short commentary line using ONLY actual ball data.
 * Calls Gemini for high-impact events (4, 6, W) at most once every 25s so
 * the continuous 3s simulator never exhausts the API quota.
 * Never throws; always falls back cleanly so live broadcasting is never affected.
 */
export const generateBallCommentary = async (ball) => {
  const fallback = buildFallbackCommentary(ball);
  const isKeyEvent = ball.outcome === '4' || ball.outcome === '6' || ball.outcome === 'W';
  const now = Date.now();

  if (
    !env.geminiApiKey ||
    !isKeyEvent ||
    now - lastGeminiCallAt < MIN_GEMINI_COMMENTARY_INTERVAL_MS
  ) {
    return { text: fallback, provider: 'fallback' };
  }

  lastGeminiCallAt = now;

  try {
    const line = await callGemini({
      systemInstruction:
        'You are a crisp T20 cricket commentator. Write EXACTLY ONE vivid, natural commentary sentence (max 22 words) using ONLY the supplied delivery JSON. Do not invent fielders, shot speeds, or unprovided details.',
      prompt: JSON.stringify({
        overBall: ball.overBall,
        batter: ball.batter,
        bowler: ball.bowler,
        outcome: ball.outcome,
        runs: ball.runs,
        isWicket: ball.isWicket,
        isLegal: ball.isLegal,
        scoreAfter: ball.scoreAfter,
      }),
      temperature: 0.5,
      maxOutputTokens: 60,
      timeoutMs: 12000,
    });

    const clean = line.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
    if (!clean) {
      return { text: fallback, provider: 'fallback' };
    }
    return { text: clean, provider: 'gemini' };
  } catch {
    return { text: fallback, provider: 'fallback' };
  }
};
