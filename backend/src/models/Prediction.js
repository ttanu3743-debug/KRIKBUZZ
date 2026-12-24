import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      // String so PostgreSQL UUID user IDs work seamlessly with MongoDB Atlas
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
      default: 'Fan',
    },
    matchId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    matchCycle: {
      type: Number,
      default: 1,
      index: true,
    },
    predictionType: {
      type: String,
      required: true,
      enum: ['match_winner', 'next_ball'],
    },
    predictedValue: {
      type: String,
      required: true,
      trim: true,
    },
    // Used to target a specific upcoming delivery for next_ball predictions
    targetSeq: {
      type: Number,
      default: 0,
    },
    actualValue: {
      type: String,
      default: '',
    },
    points: {
      type: Number,
      default: 0,
    },
    isCorrect: {
      type: Boolean,
      default: null,
    },
    isSettled: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

// One prediction per user per match cycle (match_winner) OR per targetSeq (next_ball)
predictionSchema.index(
  { userId: 1, matchId: 1, matchCycle: 1, predictionType: 1, targetSeq: 1 },
  { unique: true }
);

predictionSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    userId: this.userId,
    userName: this.userName,
    matchId: this.matchId,
    matchCycle: this.matchCycle,
    predictionType: this.predictionType,
    predictedValue: this.predictedValue,
    targetSeq: this.targetSeq,
    actualValue: this.actualValue,
    points: this.points,
    isCorrect: this.isCorrect,
    isSettled: this.isSettled,
    createdAt: this.createdAt,
  };
};

export const Prediction = mongoose.model('Prediction', predictionSchema);
