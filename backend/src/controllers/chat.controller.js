import { isDbConnected } from '../config/db.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { moderateChatMessage } from '../services/moderation.service.js';
import { broadcastChatMessage } from '../socket/index.js';

const MAX_MESSAGE_LENGTH = 280;
const HISTORY_LIMIT = 50;

const sanitizeText = (raw) =>
  raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const getChatMessages = async (req, res, next) => {
  try {
    const matchId = req.params.id?.trim();
    if (!matchId) {
      return res.status(400).json({ error: 'Match ID is required.' });
    }

    if (!isDbConnected()) {
      return res.status(503).json({
        error:
          'MongoDB is not connected. Start MongoDB or update MONGODB_URI in backend/.env.',
        messages: [],
      });
    }

    const docs = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(HISTORY_LIMIT);

    const messages = docs.reverse().map((doc) => doc.toPublicJSON());
    return res.status(200).json({ messages });
  } catch (err) {
    return next(err);
  }
};

export const postChatMessage = async (req, res, next) => {
  try {
    const matchId = req.params.id?.trim();
    if (!matchId) {
      return res.status(400).json({ error: 'Match ID is required.' });
    }

    if (!isDbConnected()) {
      return res.status(503).json({
        error:
          'MongoDB is not connected. Start MongoDB or update MONGODB_URI in backend/.env to send and save chat messages.',
      });
    }

    const rawInput =
      typeof req.body?.text === 'string'
        ? req.body.text
        : typeof req.body?.message === 'string'
          ? req.body.message
          : '';

    const text = sanitizeText(rawInput);

    if (!text) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    if (text.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      });
    }

    if (!req.user?.id || typeof req.user.id !== 'string') {
      return res.status(401).json({
        error: 'Invalid user session. Please log in again.',
      });
    }

    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      return res.status(422).json({
        error: moderation.reason || 'Message rejected by AI moderation.',
        moderated: true,
        provider: moderation.provider,
      });
    }

    const saved = await ChatMessage.create({
      matchId,
      userId: req.user.id,
      userName: req.user.name,
      role: req.user.role,
      text,
    });

    const publicMessage = saved.toPublicJSON();
    broadcastChatMessage(matchId, publicMessage);

    return res.status(201).json({ message: publicMessage });
  } catch (err) {
    return next(err);
  }
};
