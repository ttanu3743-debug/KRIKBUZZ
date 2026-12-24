/**
 * STATIC UI PREVIEW DATA ONLY (Phase 1 Interface Showcase)
 * ---------------------------------------------------------
 * This module supplies sample display data so the Match Centre UI matches the
 * requested dark sports-app layout before Phases 2–7 connect real PostgreSQL,
 * simulator, WebSocket (/ws), predictions, chat, and Gemini AI endpoints.
 *
 * Real backend connectivity is verified live via GET /api/health.
 */

export const PREVIEW_MATCH = {
  id: 'demo',
  series: 'T20 Showcase · Demo Match',
  venue: 'Krikbuzz Arena, Mumbai',
  statusLabel: 'PREVIEW',
  chaseText: 'IND need 35 runs in 23 balls',
  target: 186,
  crr: 9.21,
  rrr: 9.13,
  partnership: { runs: 54, balls: 31 },
  lastEvent: {
    kind: 'four', // 'four' | 'six' | 'wicket' | 'normal'
    title: 'FOUR',
    subtitle: 'Crisp cover drive through the gap — 151/3 (16.1)',
    score: '151-3',
    overs: '16.1',
  },
  winProbability: {
    battingTeam: 'IND',
    bowlingTeam: 'AUS',
    battingPct: 73,
    bowlingPct: 27,
  },
  teams: {
    batting: {
      code: 'IND',
      name: 'India',
      score: '151/3',
      overs: '16.1',
      color: '#0284c7',
      accent: '#38bdf8',
    },
    bowling: {
      code: 'AUS',
      name: 'Australia',
      score: '185/6',
      overs: '20.0',
      color: '#eab308',
      accent: '#facc15',
    },
  },
  thisOver: {
    number: 17,
    runsSoFar: 4,
    slots: [
      { label: '4', kind: 'four' },
      null,
      null,
      null,
      null,
      null,
    ],
  },
  lastEightBalls: [
    { seq: 93, label: '1', kind: 'run' },
    { seq: 94, label: 'W', kind: 'wicket' },
    { seq: 95, label: 'Wd', kind: 'extra' },
    { seq: 96, label: '4', kind: 'four' },
    { seq: 97, label: '0', kind: 'dot' },
    { seq: 98, label: '6', kind: 'six' },
    { seq: 99, label: '2', kind: 'run' },
    { seq: 100, label: '4', kind: 'four' },
  ],
  activeBatters: [
    { name: 'V. Kohli', onStrike: true, runs: 62, balls: 38, fours: 6, sixes: 2, sr: 163.2 },
    { name: 'H. Pandya', onStrike: false, runs: 28, balls: 17, fours: 2, sixes: 2, sr: 164.7 },
  ],
  activeBowler: {
    name: 'M. Starc',
    overs: '3.1',
    maidens: 0,
    runs: 31,
    wickets: 1,
    econ: 9.79,
  },
};

export const PREVIEW_OVER_SUMMARIES = {
  16: {
    over: 16,
    runs: 11,
    scoreAfter: '147/3',
    crr: '9.19',
    balls: ['0', '2', '4', '1', 'Wd', '2', '1'],
    batters: 'V. Kohli 58(37) · H. Pandya 28(17)',
    bowler: 'P. Cummins 3.0-0-29-1',
  },
};

export const PREVIEW_COMMENTARY = [
  {
    seq: 100,
    overBall: '16.1',
    over: 16,
    badge: '4',
    kind: 'four',
    isLatest: true,
    timestamp: '21:22',
    scoreAfter: '151/3',
    headline: 'M. Starc to V. Kohli, FOUR!',
    text: 'Overpitched outside off, Kohli leans in with textbook balance and creams it through extra cover to the rope.',
    aiTag: true,
  },
  {
    seq: 99,
    overBall: '15.6',
    over: 15,
    badge: '1',
    kind: 'run',
    timestamp: '21:21',
    scoreAfter: '147/3',
    headline: 'P. Cummins to V. Kohli, 1 run',
    text: 'Hard length into the ribs, tucked softly towards square leg to retain the strike for the next over.',
    aiTag: true,
  },
  {
    seq: 98,
    overBall: '15.5',
    over: 15,
    badge: '2',
    kind: 'run',
    timestamp: '21:21',
    scoreAfter: '146/3',
    headline: 'P. Cummins to V. Kohli, 2 runs',
    text: 'Timed cleanly into the deep mid-wicket pocket and they push hard for the second run.',
    aiTag: true,
  },
  {
    seq: 97,
    overBall: '15.4',
    over: 15,
    badge: 'Wd',
    kind: 'extra',
    timestamp: '21:20',
    scoreAfter: '144/3',
    headline: 'P. Cummins to V. Kohli, WIDE',
    text: 'Slower bouncer drifts well down leg; umpire stretches both arms for an extra.',
    aiTag: false,
  },
  {
    seq: 96,
    overBall: '15.3',
    over: 15,
    badge: '4',
    kind: 'four',
    timestamp: '21:20',
    scoreAfter: '143/3',
    headline: 'P. Cummins to H. Pandya, FOUR!',
    text: 'Short and wide, Pandya throws his hands at it and slices it past backward point for four.',
    aiTag: true,
  },
  {
    seq: 95,
    overBall: '15.2',
    over: 15,
    badge: '0',
    kind: 'dot',
    timestamp: '21:19',
    scoreAfter: '139/3',
    headline: 'P. Cummins to H. Pandya, no run',
    text: 'Sharp back-of-a-length delivery on fourth stump; punched straight to cover.',
    aiTag: true,
  },
  {
    seq: 94,
    overBall: '15.1',
    over: 15,
    badge: 'W',
    kind: 'wicket',
    timestamp: '21:18',
    scoreAfter: '139/3',
    headline: 'P. Cummins to S. Yadav, OUT! Caught!',
    text: 'Attempted scoop straight to short fine leg. Clean diving grab breaks the third-wicket stand.',
    aiTag: true,
  },
];

export const PREVIEW_SCORECARD = {
  batting: [
    { name: 'R. Sharma (c)', status: 'c Maxwell b Hazlewood', r: 34, b: 22, f: 4, s: 2, sr: 154.5 },
    { name: 'S. Gill', status: 'lbw b Zampa', r: 19, b: 14, f: 2, s: 0, sr: 135.7 },
    { name: 'V. Kohli', status: 'batting', r: 62, b: 38, f: 6, s: 2, sr: 163.2, notOut: true },
    { name: 'S. Yadav', status: 'c Starc b Cummins', r: 8, b: 6, f: 1, s: 0, sr: 133.3 },
    { name: 'H. Pandya', status: 'batting', r: 28, b: 17, f: 2, s: 2, sr: 164.7, notOut: true },
  ],
  bowling: [
    { name: 'M. Starc', o: '3.1', m: 0, r: 31, w: 1, econ: '9.79' },
    { name: 'J. Hazlewood', o: '4.0', m: 0, r: 30, w: 1, econ: '7.50' },
    { name: 'P. Cummins', o: '3.0', m: 0, r: 29, w: 1, econ: '9.67' },
    { name: 'A. Zampa', o: '4.0', m: 0, r: 36, w: 0, econ: '9.00' },
    { name: 'G. Maxwell', o: '2.0', m: 0, r: 25, w: 0, econ: '12.50' },
  ],
  extras: 'Extras: 0 (b 0, lb 0, w 0, nb 0)',
};

export const PREVIEW_PREDICTIONS = {
  targetOver: 18,
  innings: 2,
  locksIn: 'Next over start',
  buckets: [
    { id: '0-5', label: '0–5 runs', hint: 'Tight over', pickedPct: 24 },
    { id: '6-10', label: '6–10 runs', hint: 'Balanced', pickedPct: 47 },
    { id: '11+', label: '11+ runs', hint: 'Big over', pickedPct: 29 },
  ],
  scoringRule: 'Exact: 10 pts · Adjacent: 3 pts · Miss: 0 pts',
};

export const PREVIEW_LEADERBOARD = [
  { rank: 1, name: 'StokesFan12', points: 48, trend: 'up', delta: '+10', initials: 'SF', accent: 'from-amber-400 to-orange-500' },
  { rank: 2, name: 'CricketPulse', points: 41, trend: 'up', delta: '+3', initials: 'CP', accent: 'from-slate-300 to-slate-500' },
  { rank: 3, name: 'YorkerKing', points: 36, trend: 'down', delta: '0', initials: 'YK', accent: 'from-amber-600 to-amber-800' },
  { rank: 4, name: 'CoverDrive99', points: 29, trend: 'up', delta: '+10', initials: 'CD', accent: 'from-sky-500 to-blue-600' },
  { rank: 5, name: 'SpinWizard', points: 26, trend: 'down', delta: '+3', initials: 'SW', accent: 'from-emerald-500 to-teal-600' },
  { rank: 6, name: 'You (Preview)', points: 13, trend: 'up', delta: '+3', initials: 'YO', accent: 'from-violet-500 to-indigo-600', isMe: true },
];

export const PREVIEW_CHAT = [
  { id: 1, user: 'YorkerKing', role: 'fan', time: '21:21', text: 'Kohli looking unstoppable through extra cover tonight!' },
  { id: 2, user: 'SpinWizard', role: 'fan', time: '21:21', text: '11+ runs prediction for Over 18 is tempting with Pandya set.' },
  { id: 3, user: 'CricketPulse', role: 'fan', time: '21:22', text: 'Starc needs a tight yorker length here to pull this back.' },
];

export const PREVIEW_FIELDERS = [
  { id: 'wk', label: 'WK', name: 'A. Carey', x: 50, y: 31 },
  { id: 'bowler', label: 'BWL', name: 'M. Starc', x: 50, y: 69 },
  { id: 'slip', label: 'SL', name: 'S. Smith', x: 42, y: 24 },
  { id: 'point', label: 'PT', name: 'G. Maxwell', x: 24, y: 42 },
  { id: 'cover', label: 'CV', name: 'T. Head', x: 26, y: 58 },
  { id: 'mid-off', label: 'MO', name: 'P. Cummins', x: 39, y: 69 },
  { id: 'mid-on', label: 'MN', name: 'M. Marsh', x: 63, y: 69 },
  { id: 'sq-leg', label: 'SL', name: 'M. Wade', x: 75, y: 45 },
  { id: 'deep-cv', label: 'DC', name: 'J. Hazlewood', x: 14, y: 68 },
  { id: 'long-on', label: 'LO', name: 'A. Zampa', x: 72, y: 84 },
  { id: 'fine-leg', label: 'FL', name: 'T. David', x: 79, y: 24 },
];

export const ASK_SUGGESTIONS = [
  'Who is the top scorer?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'Which batter scored the most boundaries?',
];
