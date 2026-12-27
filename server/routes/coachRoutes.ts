import { Router, type Response } from 'express';
import { z } from 'zod';

import {
  requireAuth,
  type AuthenticatedRequest
} from '../firebaseAdmin.ts';

import {
  askCareerCoach
} from '../services/coachService.ts';

import {
  aiRateLimiter
} from '../utils/security.ts';

// ============================================================
// VALIDATION SCHEMA
// ============================================================

const coachAskSchema = z.object({
  question: z
    .string()
    .min(2)
    .max(1500),

  target_role: z
    .string()
    .max(120)
    .optional(),

  candidate_skills: z
    .array(z.string().max(100))
    .default([]),

  projects: z
    .array(
      z.union([
        z.string(),
        z.record(z.string(), z.unknown())
      ])
    )
    .default([]),

  certifications: z
    .array(z.string().max(200))
    .default([]),

  overall_score: z
    .number()
    .min(0)
    .max(100)
    .optional(),

  skill_progress: z
    .record(
      z.string(),
      z.number().min(0).max(100)
    )
    .optional(),

  completed_milestones: z
    .number()
    .min(0)
    .max(50)
    .optional(),

  selected_job_title: z
    .string()
    .max(150)
    .optional()
});

// ============================================================
// ROUTER INITIALIZATION
// ============================================================

export const coachRouter = Router();

// ============================================================
// AI CAREER COACH ENDPOINT
// POST /ask
// ============================================================

coachRouter.post(
  '/ask',
  requireAuth,
  aiRateLimiter,

  async (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    // Get authenticated Firebase user
    const user = req.user!;

    // Validate request payload
    const parsed = coachAskSchema.safeParse(
      req.body ?? {}
    );

    if (!parsed.success) {
      res.status(400).json({
        detail: 'Please provide a valid career question.'
      });
      return;
    }

    try {
      // Generate AI Career Coach response
      const reply = await askCareerCoach(
        parsed.data
      );

      // Return AI response
      res.json({
        user_id: user.uid,
        ...reply
      });

    } catch (error) {
      console.error(
        'Career Coach request failed:',
        error
      );

      res.status(502).json({
        detail:
          'Unable to generate a Career Coach response. Please try again.'
      });
    }
  }
);
