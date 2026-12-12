import { Router, type Response } from 'express';
import { optionalAuth, type AuthenticatedRequest } from '../firebaseAdmin.ts';
import { getMarketIntelligenceSnapshot, refreshMarketPulse } from '../services/marketIntelligence.ts';

export const marketRouter = Router();

marketRouter.get('/intelligence', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const snapshot = getMarketIntelligenceSnapshot();
  res.json({
    user_id: req.user!.uid,
    ...snapshot,
  });
});

marketRouter.post('/refresh', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const snapshot = refreshMarketPulse();
  res.json({
    user_id: req.user!.uid,
    refreshed: true,
    ...snapshot,
  });
});
