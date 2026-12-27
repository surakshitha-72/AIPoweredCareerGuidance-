import { Router, type Response } from 'express';
import { z } from 'zod';

import {
  requireAuth,
  type AuthenticatedRequest
} from '../firebaseAdmin.ts';

import {
  computeDreamJobReadiness,
  recommendCareers
} from '../services/careerRecommender.ts';

// ============================================================
// VALIDATION SCHEMAS
// ============================================================

const careerRecommendSchema = z.object({
  technical_skills: z
    .record(z.string(), z.array(z.string()))
    .default({}),

  projects: z
    .array(z.record(z.string(), z.unknown()))
    .default([]),
});

const dreamReadinessSchema = z.object({
  target_role: z
    .string()
    .min(2)
    .max(120)
    .default('AI/ML Engineer'),

  existing_skills: z
    .array(z.string().max(100))
    .default([]),

  certifications: z
    .array(z.string().max(200))
    .default([]),

  projects_count: z
    .number()
    .min(0)
    .max(50)
    .default(0),

  skill_progress: z
    .record(
      z.string(),
      z.number().min(0).max(100)
    )
    .default({}),

  completed_milestones: z
    .number()
    .min(0)
    .max(50)
    .default(0),
});

// ============================================================
// ROUTER INITIALIZATION
// ============================================================

export const careerRouter = Router();

// ============================================================
// ROUTE 1: CAREER RECOMMENDATIONS
// POST /recommend
// ============================================================

careerRouter.post(
  '/recommend',
  requireAuth,
  (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const user = req.user!;

    // Validate request payload
    const parsed = careerRecommendSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        detail: 'Invalid career recommendation request payload.'
      });
      return;
    }

    // Generate career recommendations
    const recommendations = recommendCareers(
      parsed.data.technical_skills,
      parsed.data.projects
    );

    // Return recommendations
    res.json({
      user_id: user.uid,
      recommendations
    });
  }
);

// ============================================================
// ROUTE 2: DREAM JOB READINESS
// POST /dream-readiness
// ============================================================

careerRouter.post(
  '/dream-readiness',
  requireAuth,
  (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const user = req.user!;

    // Validate request payload
    const parsed = dreamReadinessSchema.safeParse(
      req.body ?? {}
    );

    if (!parsed.success) {
      res.status(400).json({
        detail: 'Invalid dream job readiness payload.'
      });
      return;
    }

    // Calculate dream job readiness
    const readiness = computeDreamJobReadiness({
      targetRole: parsed.data.target_role,

      existingSkills: parsed.data.existing_skills,

      certifications: parsed.data.certifications,

      projectsCount: parsed.data.projects_count,

      skillProficiencyMap: parsed.data.skill_progress,

      completedMilestoneCount: parsed.data.completed_milestones
    });

    // Return readiness report
    res.json({
      user_id: user.uid,
      ...readiness
    });
  }
);
