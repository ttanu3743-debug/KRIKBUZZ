import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    userId: {
      // Stored as string to support PostgreSQL UUID user IDs seamlessly
      type: String,
      required: true,
      trim: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    role: {
      type: String,
      enum: ['fan', 'admin'],
      default: 'fan',
    },
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 280,
    },
  },
  { timestamps: true }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

chatMessageSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    matchId: this.matchId,
    userId: this.userId.toString(),
    user: this.userName,
    role: this.role,
    text: this.text,
    createdAt: this.createdAt,
  };
};

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
