import { Router } from 'express';
import {
  getChatMessages,
  postChatMessage,
} from '../controllers/chat.controller.js';
import { askTheMatch } from '../controllers/ask.controller.js';
import {
  getMatchBalls,
  getMatchById,
  getMatchCommentary,
  getMatchScorecard,
  getMatchSquad,
  listMatches,
  lookupPlayerPhotos,
  triggerMatchSync,
  triggerSimulation,
} from '../controllers/matches.controller.js';
import {
  createPrediction,
  getMatchLeaderboard,
} from '../controllers/prediction.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js';
import { chatRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.get('/', listMatches);
router.post('/sync', requireAuth, requireAdmin, triggerMatchSync);
router.post('/player-photos', lookupPlayerPhotos);

router.get('/:id', getMatchById);
router.get('/:id/scorecard', getMatchScorecard);
router.get('/:id/squad', getMatchSquad);
router.get('/:id/commentary', getMatchCommentary);
router.get('/:id/balls', getMatchBalls);
router.post('/:id/simulate', requireAuth, requireAdmin, triggerSimulation);

router.get('/:id/chat', getChatMessages);
router.post('/:id/chat', requireAuth, chatRateLimiter, postChatMessage);
router.post('/:id/ask', askTheMatch);
router.post('/:id/predictions', requireAuth, createPrediction);
router.get('/:id/leaderboard', getMatchLeaderboard);

export default router;
