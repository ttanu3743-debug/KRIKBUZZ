import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    matchCycle: { type: Number, default: 1 },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    ballInOver: { type: Number, required: true },
    overBall: { type: String, required: true },
    outcome: {
      type: String,
      enum: ['0', '1', '2', '3', '4', '6', 'W', 'Wd', 'Nb'],
      required: true,
    },
    runs: { type: Number, required: true },
    batterRuns: { type: Number, required: true },
    extras: { type: Number, default: 0 },
    isLegal: { type: Boolean, required: true },
    isWicket: { type: Boolean, default: false },
    isBoundary: { type: Boolean, default: false },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    scoreAfter: { type: String, required: true },
    oversAfter: { type: String, required: true },
    commentary: { type: String, default: '' },
    commentaryProvider: { type: String, default: '' },
  },
  { timestamps: true }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

ballSchema.methods.toEventJSON = function toEventJSON() {
  return {
    type: 'ball',
    seq: this.seq,
    matchId: this.matchId,
    innings: this.innings,
    over: this.over,
    ballInOver: this.ballInOver,
    overBall: this.overBall,
    outcome: this.outcome,
    runs: this.runs,
    batterRuns: this.batterRuns,
    extras: this.extras,
    isLegal: this.isLegal,
    isWicket: this.isWicket,
    isBoundary: this.isBoundary,
    batter: this.batter,
    bowler: this.bowler,
    battingTeam: this.battingTeam,
    bowlingTeam: this.bowlingTeam,
    scoreAfter: this.scoreAfter,
    oversAfter: this.oversAfter,
    commentary: this.commentary,
    commentaryProvider: this.commentaryProvider,
    createdAt: this.createdAt,
  };
};

export const Ball = mongoose.model('Ball', ballSchema);
