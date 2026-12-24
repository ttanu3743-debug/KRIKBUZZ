import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import matchesRoutes from './matches.routes.js';
import predictionRoutes from './prediction.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/matches', matchesRoutes);
router.use('/predictions', predictionRoutes);

export default router;
