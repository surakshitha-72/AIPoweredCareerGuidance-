import { Router, type Response } from 'express';

import {
  requireAuth,
  type AuthenticatedRequest
} from '../firebaseAdmin.ts';

import {
  getMarketIntelligenceSnapshot,
  refreshMarketPulse
} from '../services/marketIntelligence.ts';

// ============================================================
// ROUTER INITIALIZATION
// ============================================================

export const marketRouter = Router();

// ============================================================
// ROUTE 1: GET MARKET INTELLIGENCE
// GET /intelligence
// ============================================================

marketRouter.get(
  '/intelligence',
  requireAuth,

  (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const snapshot = getMarketIntelligenceSnapshot();

    res.json({
      user_id: req.user!.uid,
      ...snapshot
    });
  }
);

// ============================================================
// ROUTE 2: REFRESH MARKET INTELLIGENCE
// POST /refresh
// ============================================================

marketRouter.post(
  '/refresh',
  requireAuth,

  (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const snapshot = refreshMarketPulse();

    res.json({
      user_id: req.user!.uid,
      refreshed: true,
      ...snapshot
    });
  }
);
