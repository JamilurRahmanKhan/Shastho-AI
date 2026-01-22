import mongoose from 'mongoose';

const ChatSessionSchema = new mongoose.Schema(
  {
    userUid: { type: String, required: true, index: true },
    title: { type: String, default: 'X-ray Assistant' },
  },
  { timestamps: true }
);

export const ChatSession = mongoose.model('ChatSession', ChatSessionSchema);
