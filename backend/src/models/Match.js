import mongoose from 'mongoose';

const batterStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: '' },
    onStrike: { type: Boolean, default: false },
  },
  { _id: false }
);

const bowlerStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    legalBalls: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    maidens: { type: Number, default: 0 },
  },
  { _id: false }
);

const inningsSummarySchema = new mongoose.Schema(
  {
    code: { type: String, default: '' },
    name: { type: String, default: '' },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    source: {
      type: String,
      enum: ['demo', 'cricketdata'],
      default: 'demo',
      index: true,
    },
    externalId: {
      type: String,
      default: '',
      index: true,
    },
    title: { type: String, default: '' },
    tournament: { type: String, default: 'T20 Showcase' },
    format: {
      type: String,
      enum: ['T20', 'ODI', 'TEST', 'OTHER'],
      default: 'T20',
      index: true,
    },
    series: { type: String, default: 'T20 Showcase · Live Demo Match' },
    venue: { type: String, default: 'Krikbuzz Arena, Mumbai' },
    status: {
      type: String,
      enum: ['live', 'upcoming', 'completed', 'paused'],
      default: 'live',
      index: true,
    },
    statusText: { type: String, default: '' },
    startTime: { type: Date, default: null, index: true },
    completedAt: { type: Date, default: null },
    year: { type: Number, default: () => new Date().getFullYear(), index: true },
    winnerTeam: { type: String, default: '' },
    winMargin: { type: String, default: '' },
    matchCycle: { type: Number, default: 1 },
    innings: { type: Number, default: 1 },
    maxOvers: { type: Number, default: 20 },
    target: { type: Number, default: null },
    battingTeam: {
      code: { type: String, required: true },
      name: { type: String, required: true },
      logoUrl: { type: String, default: '' },
    },
    bowlingTeam: {
      code: { type: String, required: true },
      name: { type: String, required: true },
      logoUrl: { type: String, default: '' },
    },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    lastSeq: { type: Number, default: 0 },
    nextBatterIdx: { type: Number, default: 2 },
    currentBowlerIdx: { type: Number, default: 0 },
    firstInningsSummary: { type: inningsSummarySchema, default: () => ({}) },
    inningsSummaries: { type: [inningsSummarySchema], default: [] },
    lastResult: { type: String, default: '' },
    activeBatters: { type: [batterStatSchema], default: [] },
    allBatters: { type: [batterStatSchema], default: [] },
    allBowlers: { type: [bowlerStatSchema], default: [] },
    partnershipRuns: { type: Number, default: 0 },
    partnershipBalls: { type: Number, default: 0 },
    lastOverRuns: { type: Number, default: 0 },
    rawSyncedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

matchSchema.index({ status: 1, isDemo: 1, startTime: -1 });
matchSchema.index({ format: 1, status: 1, year: -1 });

export const Match = mongoose.model('Match', matchSchema);
