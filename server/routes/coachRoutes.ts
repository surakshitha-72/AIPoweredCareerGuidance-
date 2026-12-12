import { Router, type Response } from 'express';
import { z } from 'zod';
import { optionalAuth, type AuthenticatedRequest } from '../firebaseAdmin.ts';
import { askCareerCoach } from '../services/coachService.ts';
import { aiRateLimiter } from '../utils/security.ts';

const coachAskSchema = z.object({
  question: z.string().min(2).max(1500),
  target_role: z.string().max(120).optional(),
  candidate_skills: z.array(z.string().max(100)).default([]),
  projects: z.array(z.union([z.string(), z.record(z.string(), z.unknown())])).default([]),
  certifications: z.array(z.string().max(200)).default([]),
  overall_score: z.number().min(0).max(100).optional(),
  skill_progress: z.record(z.string(), z.number().min(0).max(100)).optional(),
  completed_milestones: z.number().min(0).max(50).optional(),
  selected_job_title: z.string().max(150).optional(),
});

export const coachRouter = Router();

coachRouter.post('/ask', optionalAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const parsed = coachAskSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ detail: 'Please provide a valid career question.' });
    return;
  }

  const reply = await askCareerCoach(parsed.data);
  res.json({
    user_id: user.uid,
    ...reply,
  });
});
