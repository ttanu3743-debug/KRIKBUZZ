import { Router } from 'express';
import {
  createPrediction,
  getMatchLeaderboard,
  getMyPredictions,
  getPredictionSummary,
} from '../controllers/prediction.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/', requireAuth, createPrediction);
router.get('/my', requireAuth, getMyPredictions);
router.get('/summary', getPredictionSummary);
router.get('/leaderboard', getMatchLeaderboard);

export default router;
