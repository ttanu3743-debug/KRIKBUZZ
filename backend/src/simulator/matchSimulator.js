import { isDbConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { generateBallCommentary } from '../services/commentary.service.js';
import {
  settleMatchWinnerPredictions,
  settleNextBallPredictions,
} from '../services/prediction.service.js';
import {
  broadcastBallEvent,
  broadcastCommentaryUpdate,
} from '../socket/index.js';
import { classifyMatchCategory } from '../utils/matchCategory.js';

const TEAMS = {
  IND: {
    code: 'IND',
    name: 'India',
    batters: [
      'R. Sharma',
      'S. Gill',
      'V. Kohli',
      'S. Yadav',
      'H. Pandya',
      'R. Pant',
      'R. Jadeja',
      'A. Patel',
      'K. Yadav',
      'J. Bumrah',
      'M. Siraj',
    ],
    bowlers: ['J. Bumrah', 'M. Siraj', 'H. Pandya', 'R. Jadeja', 'K. Yadav'],
  },
  AUS: {
    code: 'AUS',
    name: 'Australia',
    batters: [
      'T. Head',
      'M. Marsh',
      'S. Smith',
      'G. Maxwell',
      'M. Stoinis',
      'J. Inglis',
      'T. David',
      'P. Cummins',
      'M. Starc',
      'A. Zampa',
      'J. Hazlewood',
    ],
    bowlers: ['M. Starc', 'J. Hazlewood', 'P. Cummins', 'A. Zampa', 'G. Maxwell'],
  },
};

const WEIGHTED_OUTCOMES = [
  { outcome: '0', weight: 28, runs: 0, batterRuns: 0, extras: 0, isLegal: true, isWicket: false },
  { outcome: '1', weight: 29, runs: 1, batterRuns: 1, extras: 0, isLegal: true, isWicket: false },
  { outcome: '2', weight: 10, runs: 2, batterRuns: 2, extras: 0, isLegal: true, isWicket: false },
  { outcome: '3', weight: 2, runs: 3, batterRuns: 3, extras: 0, isLegal: true, isWicket: false },
  { outcome: '4', weight: 12, runs: 4, batterRuns: 4, extras: 0, isLegal: true, isWicket: false },
  { outcome: '6', weight: 7, runs: 6, batterRuns: 6, extras: 0, isLegal: true, isWicket: false },
  { outcome: 'W', weight: 5, runs: 0, batterRuns: 0, extras: 0, isLegal: true, isWicket: true },
  { outcome: 'Wd', weight: 5, runs: 1, batterRuns: 0, extras: 1, isLegal: false, isWicket: false },
  { outcome: 'Nb', weight: 2, runs: 1, batterRuns: 0, extras: 1, isLegal: false, isWicket: false },
];

const TOTAL_WEIGHT = WEIGHTED_OUTCOMES.reduce((sum, item) => sum + item.weight, 0);

const pickRandomOutcome = () => {
  let roll = Math.random() * TOTAL_WEIGHT;
  for (const item of WEIGHTED_OUTCOMES) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return WEIGHTED_OUTCOMES[0];
};

const formatOvers = (legalBalls) => {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
};

const computeRunRate = (runs, legalBalls) => {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
};

const makeFreshInningsState = (battingCode, bowlingCode) => {
  const batTeam = TEAMS[battingCode];
  const bowlTeam = TEAMS[bowlingCode];

  const opener1 = {
    name: batTeam.batters[0],
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    dismissal: '',
    onStrike: true,
  };
  const opener2 = {
    name: batTeam.batters[1],
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    dismissal: '',
    onStrike: false,
  };

  return {
    battingTeam: { code: batTeam.code, name: batTeam.name },
    bowlingTeam: { code: bowlTeam.code, name: bowlTeam.name },
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: 0,
    wides: 0,
    noBalls: 0,
    nextBatterIdx: 2,
    currentBowlerIdx: 0,
    activeBatters: [opener1, opener2],
    allBatters: [opener1, opener2],
    allBowlers: bowlTeam.bowlers.map((name) => ({
      name,
      legalBalls: 0,
      runs: 0,
      wickets: 0,
      maidens: 0,
    })),
    partnershipRuns: 0,
    partnershipBalls: 0,
    lastOverRuns: 0,
  };
};

export const ensureDemoMatch = async (matchId = env.demoMatchId) => {
  let match = await Match.findOne({ matchId });
  if (!match) {
    const initial = makeFreshInningsState('IND', 'AUS');
    match = await Match.create({
      matchId,
      isDemo: true,
      source: 'demo',
      format: 'T20',
      tournament: 'T20 Showcase',
      title: 'IND vs AUS · Live Demo Match',
      series: 'T20 Showcase · Demo Match',
      venue: 'Krikbuzz Arena, Mumbai',
      status: 'live',
      startTime: new Date(),
      year: new Date().getFullYear(),
      matchCycle: 1,
      innings: 1,
      maxOvers: 20,
      target: null,
      lastSeq: 0,
      ...initial,
    });
  } else if (!match.isDemo && matchId === env.demoMatchId) {
    match.isDemo = true;
    match.source = 'demo';
    match.format = match.format || 'T20';
    match.tournament = match.tournament || 'T20 Showcase';
    if (!match.title) match.title = 'IND vs AUS · Live Demo Match';
    if (!match.startTime) match.startTime = match.createdAt || new Date();
    await match.save();
  }

  // Keep two clearly labelled DEMO upcoming fixtures in MongoDB so Upcoming overview works out-of-the-box
  await ensureDemoUpcomingFixtures();

  return match;
};

const ensureDemoUpcomingFixtures = async () => {
  const now = Date.now();
  const fixtures = [
    {
      matchId: 'demo-upcoming-1',
      title: '2nd T20I · India vs Australia',
      tournament: 'T20 Showcase',
      series: 'T20 Showcase · Demo Fixture',
      format: 'T20',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      startTime: new Date(now + 2 * 60 * 60 * 1000 + 35 * 60 * 1000),
      battingTeam: { code: 'IND', name: 'India' },
      bowlingTeam: { code: 'AUS', name: 'Australia' },
    },
    {
      matchId: 'demo-upcoming-2',
      title: '1st ODI · England vs South Africa',
      tournament: 'Bilateral ODI Series',
      series: 'Bilateral ODI Series · Demo Fixture',
      format: 'ODI',
      venue: "Lord's, London",
      startTime: new Date(now + 18 * 60 * 60 * 1000),
      battingTeam: { code: 'ENG', name: 'England' },
      bowlingTeam: { code: 'RSA', name: 'South Africa' },
    },
  ];

  for (const fx of fixtures) {
    const existing = await Match.findOne({ matchId: fx.matchId });
    if (!existing) {
      await Match.create({
        ...fx,
        isDemo: true,
        source: 'demo',
        status: 'upcoming',
        year: fx.startTime.getFullYear(),
        maxOvers: fx.format === 'ODI' ? 50 : 20,
      });
    } else if (existing.startTime && existing.startTime.getTime() < now - 5 * 60_000) {
      // Keep demo countdowns in the future for development/testing
      existing.startTime = fx.startTime;
      await existing.save();
    }
  }
};

const parseOversToBalls = (oversStr) => {
  const parts = String(oversStr || '0').split('.');
  const full = Number.parseInt(parts[0], 10) || 0;
  const rem = Number.parseInt(parts[1] || '0', 10) || 0;
  return full * 6 + Math.min(5, Math.max(0, rem));
};

export const serializeMatch = (match) => {
  const maxBalls = match.maxOvers * 6;
  const isDemo = Boolean(
    match.isDemo || match.source === 'demo' || match.matchId.startsWith('demo')
  );
  const derivedBalls =
    match.legalBalls > 0 ? match.legalBalls : parseOversToBalls(match.overs);
  const computedRunRate =
    match.runRate > 0
      ? match.runRate
      : !isDemo && derivedBalls > 0
        ? computeRunRate(match.runs || 0, derivedBalls)
        : 0;
  const ballsRemaining = Math.max(0, maxBalls - derivedBalls);
  const runsRequired =
    match.innings === 2 && match.target ? Math.max(0, match.target - match.runs) : null;
  const reqRunRate =
    runsRequired !== null && ballsRemaining > 0
      ? Number(((runsRequired * 6) / ballsRemaining).toFixed(2))
      : 0;

  const inningsMismatch = (() => {
    if (isDemo) return false;
    const scInns = Array.isArray(match.scorecardInnings) ? match.scorecardInnings : [];
    if (scInns.length === 0) return false;
    const latestInnName = String(scInns[scInns.length - 1]?.inning || '').trim().toLowerCase();
    const batName = String(match.battingTeam?.name || '').trim().toLowerCase();
    if (!latestInnName || !batName) return false;
    return !latestInnName.includes(batName);
  })();

  const isStaleLive = (() => {
    if (isDemo || match.status !== 'live') return false;
    const now = Date.now();
    const syncedMs = match.rawSyncedAt ? new Date(match.rawSyncedAt).getTime() : 0;
    const startMs = match.startTime ? new Date(match.startTime).getTime() : 0;
    if (!syncedMs || now - syncedMs <= 2 * 60 * 60_000) return false;
    const fmt = String(match.format || '').toUpperCase();
    if (fmt === 'T20' && startMs && now - startMs > 4 * 60 * 60_000) return true;
    if (fmt === 'ODI' && startMs && now - startMs > 9 * 60 * 60_000) return true;
    return Boolean(now - syncedMs > 6 * 60 * 60_000);
  })();
  const effectiveStatus = isStaleLive ? 'completed' : match.status;

  return {
    id: match.matchId,
    matchId: match.matchId,
    isDemo,
    source: match.source || 'demo',
    title:
      match.title ||
      `${match.battingTeam?.code || 'T1'} vs ${match.bowlingTeam?.code || 'T2'}`,
    tournament: match.tournament || 'T20 Showcase',
    category: isDemo ? 'demo' : classifyMatchCategory(match),
    format: match.format || 'T20',
    series: match.series,
    venue: match.venue,
    status: effectiveStatus,
    statusText: isStaleLive
      ? 'Match concluded — final scorecard syncing soon'
      : match.statusText || match.lastResult || '',
    startTime: match.startTime || match.createdAt || null,
    completedAt: match.completedAt || null,
    rawSyncedAt: match.rawSyncedAt || null,
    year: match.year || new Date().getFullYear(),
    winnerTeam: match.winnerTeam || '',
    winMargin: match.winMargin || '',
    matchCycle: match.matchCycle,
    innings: match.innings,
    maxOvers: match.maxOvers,
    target: match.target,
    runsRequired,
    ballsRemaining,
    requiredRunRate: reqRunRate,
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam,
    runs: match.runs,
    wickets: match.wickets,
    legalBalls: match.legalBalls,
    overs: match.overs,
    runRate: computedRunRate,
    extras: match.extras,
    wides: match.wides,
    noBalls: match.noBalls,
    lastSeq: match.lastSeq,
    firstInningsSummary:
      match.firstInningsSummary?.code ||
      match.firstInningsSummary?.runs > 0 ||
      match.firstInningsSummary?.wickets > 0
        ? match.firstInningsSummary
        : null,
    inningsSummaries: Array.isArray(match.inningsSummaries)
      ? match.inningsSummaries
      : [],
    squads: Array.isArray(match.squads) ? match.squads : [],
    scorecardInnings: Array.isArray(match.scorecardInnings)
      ? match.scorecardInnings
      : [],
    squadsSyncedAt: match.squadsSyncedAt || null,
    scorecardSyncedAt: match.scorecardSyncedAt || null,
    recentUpdates: Array.isArray(match.recentUpdates) ? match.recentUpdates : [],
    lastResult: match.lastResult || '',
    partnership: {
      runs: match.partnershipRuns || 0,
      balls: match.partnershipBalls || 0,
    },
    activeBatters: inningsMismatch
      ? []
      : (match.activeBatters || []).map((b) => ({
          name: b.name,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          onStrike: b.onStrike,
          sr: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
        })),
    allBatters: (match.allBatters || []).map((b) => ({
      name: b.name,
      runs: b.runs,
      balls: b.balls,
      fours: b.fours,
      sixes: b.sixes,
      isOut: b.isOut,
      dismissal: b.dismissal || (b.isOut ? 'out' : 'batting'),
      sr: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
    })),
    allBowlers: (match.allBowlers || []).map((bw) => ({
      name: bw.name,
      overs: formatOvers(bw.legalBalls),
      legalBalls: bw.legalBalls,
      maidens: bw.maidens,
      runs: bw.runs,
      wickets: bw.wickets,
      econ:
        bw.legalBalls > 0
          ? Number(((bw.runs * 6) / bw.legalBalls).toFixed(2))
          : 0,
    })),
    activeBowler: (() => {
      if (inningsMismatch || match.currentBowlerIdx < 0) return null;
      const bw = match.allBowlers?.[match.currentBowlerIdx];
      if (!bw || !bw.name) return null;
      return {
        name: bw.name,
        overs: formatOvers(bw.legalBalls),
        maidens: bw.maidens,
        runs: bw.runs,
        wickets: bw.wickets,
        econ:
          bw.legalBalls > 0
            ? Number(((bw.runs * 6) / bw.legalBalls).toFixed(2))
            : 0,
      };
    })(),
    updatedAt: match.updatedAt,
  };
};

let timerId = null;
let isTicking = false;

export const simulateOneBall = async (matchId = env.demoMatchId) => {
  if (!isDbConnected()) return null;

  const match = await ensureDemoMatch(matchId);
  const batSquad = TEAMS[match.battingTeam.code] || TEAMS.IND;
  const event = pickRandomOutcome();

  // Compute over.ball label BEFORE incrementing legalBalls for legal deliveries
  const currentOver = Math.floor(match.legalBalls / 6);
  const ballInOver = (match.legalBalls % 6) + 1;
  const overBall = `${currentOver}.${ballInOver}`;

  // Identify striker & non-striker
  let strikerIdx = match.activeBatters.findIndex((b) => b.onStrike);
  if (strikerIdx === -1) strikerIdx = 0;
  const striker = match.activeBatters[strikerIdx];
  const bowler = match.allBowlers[match.currentBowlerIdx];

  // Update score & extras
  match.runs += event.runs;
  if (event.extras > 0) {
    match.extras += event.extras;
    if (event.outcome === 'Wd') match.wides += 1;
    if (event.outcome === 'Nb') match.noBalls += 1;
  }

  // Update bowler stats
  if (bowler) {
    bowler.runs += event.runs;
    if (event.isLegal) bowler.legalBalls += 1;
    if (event.isWicket) bowler.wickets += 1;
  }

  // Update striker stats
  if (striker) {
    if (event.outcome !== 'Wd') {
      striker.balls += 1;
    }
    striker.runs += event.batterRuns;
    if (event.outcome === '4') striker.fours += 1;
    if (event.outcome === '6') striker.sixes += 1;

    const fullBatter = match.allBatters.find((b) => b.name === striker.name);
    if (fullBatter) {
      fullBatter.runs = striker.runs;
      fullBatter.balls = striker.balls;
      fullBatter.fours = striker.fours;
      fullBatter.sixes = striker.sixes;
    }
  }

  // Update partnership
  if (event.isWicket) {
    match.partnershipRuns = 0;
    match.partnershipBalls = 0;
  } else {
    match.partnershipRuns += event.runs;
    if (event.isLegal) match.partnershipBalls += 1;
  }

  // Advance legal ball counter
  if (event.isLegal) {
    match.legalBalls += 1;
  }

  // Capture ball metadata before any innings transition resets match counters
  const scoreAfter = `${match.runs}/${match.wickets + (event.isWicket ? 1 : 0)}`;
  const oversAfter = formatOvers(match.legalBalls);
  const batterName = striker?.name || 'Batter';
  const bowlerName = bowler?.name || 'Bowler';
  const inningsForBall = match.innings;
  const cycleForBall = match.matchCycle;
  const batCodeForBall = match.battingTeam.code;
  const bowlCodeForBall = match.bowlingTeam.code;

  // Handle wicket
  if (event.isWicket) {
    match.wickets += 1;
    if (striker) {
      striker.isOut = true;
      striker.dismissal = `b ${bowlerName}`;
      const fullBatter = match.allBatters.find((b) => b.name === striker.name);
      if (fullBatter) {
        fullBatter.isOut = true;
        fullBatter.dismissal = `b ${bowlerName}`;
      }
    }

    if (match.wickets < 10 && match.nextBatterIdx < batSquad.batters.length) {
      const nextName = batSquad.batters[match.nextBatterIdx];
      match.nextBatterIdx += 1;
      const incoming = {
        name: nextName,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: '',
        onStrike: true,
      };
      match.activeBatters[strikerIdx] = incoming;
      match.allBatters.push(incoming);
    }
  } else if (event.batterRuns % 2 === 1 && match.activeBatters.length === 2) {
    // Rotate strike on odd batter runs
    match.activeBatters.forEach((b) => {
      b.onStrike = !b.onStrike;
    });
  }

  // End of over rotation (only on legal deliveries finishing a 6-ball over)
  const completedOver = event.isLegal && match.legalBalls > 0 && match.legalBalls % 6 === 0;
  if (completedOver) {
    if (match.activeBatters.length === 2) {
      match.activeBatters.forEach((b) => {
        b.onStrike = !b.onStrike;
      });
    }
    match.currentBowlerIdx = (match.currentBowlerIdx + 1) % match.allBowlers.length;
  }

  match.overs = formatOvers(match.legalBalls);
  match.runRate = computeRunRate(match.runs, match.legalBalls);

  // Increment strictly unique sequence number (safe even if lastSeq lagged behind Ball collection)
  const latestBallDoc = await Ball.findOne({ matchId: match.matchId })
    .sort({ seq: -1 })
    .select({ seq: 1 })
    .lean();
  const nextSeq = Math.max(match.lastSeq || 0, latestBallDoc?.seq || 0) + 1;
  match.lastSeq = nextSeq;

  // Save ball record first (guaranteed unique by { matchId, seq })
  const savedBall = await Ball.create({
    matchId: match.matchId,
    seq: nextSeq,
    matchCycle: cycleForBall,
    innings: inningsForBall,
    over: currentOver,
    ballInOver,
    overBall,
    outcome: event.outcome,
    runs: event.runs,
    batterRuns: event.batterRuns,
    extras: event.extras,
    isLegal: event.isLegal,
    isWicket: event.isWicket,
    isBoundary: event.outcome === '4' || event.outcome === '6',
    batter: batterName,
    bowler: bowlerName,
    battingTeam: batCodeForBall,
    bowlingTeam: bowlCodeForBall,
    scoreAfter,
    oversAfter,
  });

  // Check innings / match transitions for continuous indefinite demo play
  const maxBalls = match.maxOvers * 6;
  const inningsEnded = match.wickets >= 10 || match.legalBalls >= maxBalls;
  const chasedDown = match.innings === 2 && match.target && match.runs >= match.target;

  let completedWinnerCode = null;

  if (chasedDown || (match.innings === 2 && inningsEnded)) {
    completedWinnerCode = chasedDown
      ? match.battingTeam.code
      : match.runs === match.target - 1
        ? 'TIE'
        : match.bowlingTeam.code;

    const winnerText = chasedDown
      ? `${match.battingTeam.code} won by ${10 - match.wickets} wickets`
      : match.runs === match.target - 1
        ? 'Match tied!'
        : `${match.bowlingTeam.code} won by ${match.target - 1 - match.runs} runs`;

    const winMargin = chasedDown
      ? `${10 - match.wickets} wickets`
      : match.runs === match.target - 1
        ? 'Tie'
        : `${match.target - 1 - match.runs} runs`;

    // Archive completed demo match record so Finished tab shows real history (clearly labelled DEMO)
    const archivedId = `demo-done-${cycleForBall}`;
    await Match.findOneAndUpdate(
      { matchId: archivedId },
      {
        $set: {
          matchId: archivedId,
          isDemo: true,
          source: 'demo',
          format: 'T20',
          tournament: 'T20 Showcase',
          title: `Match #${cycleForBall} · ${match.firstInningsSummary?.code || 'IND'} vs ${match.battingTeam.code}`,
          series: `T20 Showcase · Demo Match #${cycleForBall}`,
          venue: match.venue,
          status: 'completed',
          statusText: winnerText,
          lastResult: winnerText,
          winnerTeam: completedWinnerCode,
          winMargin,
          startTime: match.createdAt || new Date(),
          completedAt: new Date(),
          year: new Date().getFullYear(),
          matchCycle: cycleForBall,
          innings: 2,
          maxOvers: match.maxOvers,
          target: match.target,
          battingTeam: match.battingTeam,
          bowlingTeam: match.bowlingTeam,
          runs: match.runs,
          wickets: match.wickets,
          overs: match.overs,
          runRate: match.runRate,
          firstInningsSummary: match.firstInningsSummary,
          allBatters: match.allBatters,
          allBowlers: match.allBowlers,
        },
      },
      { upsert: true }
    );

    const fresh = makeFreshInningsState('IND', 'AUS');
    match.lastResult = winnerText;
    match.matchCycle += 1;
    match.innings = 1;
    match.target = null;
    match.firstInningsSummary = {
      code: null,
      name: null,
      runs: 0,
      wickets: 0,
      overs: '0.0',
    };
    Object.assign(match, fresh);
  } else if (match.innings === 1 && inningsEnded) {
    match.firstInningsSummary = {
      code: match.battingTeam.code,
      name: match.battingTeam.name,
      runs: match.runs,
      wickets: match.wickets,
      overs: match.overs,
    };
    match.target = match.runs + 1;
    match.innings = 2;
    const second = makeFreshInningsState(
      match.bowlingTeam.code,
      match.battingTeam.code
    );
    Object.assign(match, second);
  }

  match.markModified('activeBatters');
  match.markModified('allBatters');
  match.markModified('allBowlers');
  await match.save();

  const ballEvent = savedBall.toEventJSON();
  const matchSnapshot = serializeMatch(match);

  // Broadcast immediately — never wait for AI commentary or prediction settlement!
  broadcastBallEvent(match.matchId, ballEvent, matchSnapshot);

  // Settle next_ball predictions (and match_winner if this ball finished the match)
  void settleNextBallPredictions(match.matchId, cycleForBall, ballEvent);
  if (completedWinnerCode) {
    void settleMatchWinnerPredictions(
      match.matchId,
      cycleForBall,
      completedWinnerCode
    );
  }

  // Fire-and-forget async AI commentary
  void generateBallCommentary(ballEvent).then(async ({ text, provider }) => {
    try {
      await Ball.updateOne(
        { _id: savedBall._id },
        { $set: { commentary: text, commentaryProvider: provider } }
      );
      broadcastCommentaryUpdate(match.matchId, {
        seq: nextSeq,
        commentary: text,
        commentaryProvider: provider,
      });
    } catch (err) {
      console.error('[Simulator] Failed to persist commentary:', err.message);
    }
  });

  return { ball: ballEvent, match: matchSnapshot };
};

export const startDemoSimulator = () => {
  if (timerId) return;

  const runTick = async () => {
    if (isTicking || !isDbConnected()) return;
    isTicking = true;
    try {
      await simulateOneBall(env.demoMatchId);
    } catch (err) {
      console.error('[Simulator] Tick error:', err.message);
    } finally {
      isTicking = false;
    }
  };

  // Seed/start immediately so Ask AI & Live scoreboard have real data right away
  void runTick();
  timerId = setInterval(runTick, env.ballIntervalMs);
  console.log(
    `[Simulator] Auto demo match '${env.demoMatchId}' running every ${env.ballIntervalMs}ms`
  );
};

export const stopDemoSimulator = () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
};
