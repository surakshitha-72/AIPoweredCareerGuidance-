import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import {
  getAdminFirestore,
  requireAuth,
  type AuthenticatedRequest
} from '../firebaseAdmin.ts';

import {
  buildSkillGapReport,
  recommendCareers
} from '../services/careerRecommender.ts';

import {
  analyzeResumeWithGemini
} from '../services/geminiService.ts';

import {
  computeExplainableScore
} from '../services/profileScoring.ts';

import {
  aiRateLimiter,
  redactSensitiveText
} from '../utils/security.ts';

import {
  HttpValidationError,
  validateSafeId
} from '../utils/validators.ts';


// ============================================================
// VALIDATION SCHEMAS
// ============================================================

const weightsSchema = z
  .object({
    projects: z.number().min(0).max(100).optional(),
    technicalSkills: z.number().min(0).max(100).optional(),
    academic: z.number().min(0).max(100).optional(),
    experience: z.number().min(0).max(100).optional(),
    achievements: z.number().min(0).max(100).optional(),
    certifications: z.number().min(0).max(100).optional(),
    participation: z.number().min(0).max(100).optional(),
  })
  .optional()
  .nullable();


const analysisRunSchema = z.object({
  resume_id: z.string().min(1).max(128),
  raw_text: z.string().min(20).max(45000),
  weights: weightsSchema,
});


const skillGapSchema = z.object({
  target_role: z.string().min(2).max(120),

  existing_skills: z
    .array(z.string().max(100))
    .default([]),

  job_required_skills: z
    .array(z.string().max(100))
    .default([]),
});


// ============================================================
// ROUTER INITIALIZATION
// ============================================================

export const analysisRouter = Router();


// ============================================================
// ROUTE 1: RESUME ANALYSIS
// POST /run
// ============================================================

analysisRouter.post(
  '/run',
  requireAuth,
  aiRateLimiter,

  async (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const user = req.user!;

    // --------------------------------------------------------
    // VALIDATE REQUEST
    // --------------------------------------------------------

    const parsed = analysisRunSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        detail: 'Invalid analysis request payload.'
      });
      return;
    }

    try {
      validateSafeId(
        parsed.data.resume_id,
        'resume_id'
      );

    } catch (err) {

      if (err instanceof HttpValidationError) {
        res.status(err.statusCode).json({
          detail: err.message
        });
        return;
      }

      throw err;
    }


    // --------------------------------------------------------
    // GEMINI RESUME ANALYSIS
    // --------------------------------------------------------

    let geminiOutput;

    try {

      geminiOutput = await analyzeResumeWithGemini(
        parsed.data.raw_text
      );

    } catch (err) {

      const statusCode =
        (err as Error & {
          statusCode?: number
        }).statusCode;

      const message =
        err instanceof Error
          ? err.message
          : 'AI analysis request failed.';

      if (statusCode === 503) {
        res.status(503).json({
          detail: message
        });
        return;
      }

      console.error(
        `Gemini analysis error for resume_id=${parsed.data.resume_id}:`,
        redactSensitiveText(message)
      );

      res.status(502).json({
        detail:
          `AI analysis request failed: ${
            redactSensitiveText(message)
          }`
      });

      return;
    }


    // --------------------------------------------------------
    // COMPUTE EXPLAINABLE SCORE
    // --------------------------------------------------------

    const {
      overallScore,
      scoreExplanation,
      parameterScores
    } = computeExplainableScore(

      geminiOutput.parameter_evaluations as unknown as
        Record<string, Record<string, unknown>>,

      parsed.data.weights
    );


    // --------------------------------------------------------
    // EXTRACT TECHNICAL SKILLS
    // --------------------------------------------------------

    const techSkills =
      geminiOutput.technical_skills || {

        languages: [],
        frameworks: [],
        databases: [],
        aiMl: [],
        cloud: [],
        tools: []

      };


    // --------------------------------------------------------
    // EXTRACT PROJECTS
    // --------------------------------------------------------

    const projects =
      (geminiOutput.projects || []) as unknown as
        Array<Record<string, unknown>>;


    // --------------------------------------------------------
    // CAREER RECOMMENDATIONS
    // --------------------------------------------------------

    const careerPaths = recommendCareers(

      techSkills as unknown as
        Record<string, string[]>,

      projects

    );


    // --------------------------------------------------------
    // GENERATE ANALYSIS ID
    // --------------------------------------------------------

    const analysisId =
      `ana_${crypto.randomBytes(8).toString('hex')}`;


    // --------------------------------------------------------
    // BUILD RESPONSE
    // --------------------------------------------------------

    const responsePayload = {

      analysis_id: analysisId,

      resume_id: parsed.data.resume_id,

      overall_score: overallScore,

      score_explanation: scoreExplanation,

      parameter_scores: parameterScores,

      candidate_profile:
        geminiOutput.candidate_profile || {},

      academic_profile:
        geminiOutput.academic_profile || {},

      technical_skills: techSkills,

      projects,

      participation:
        geminiOutput.participation || [],

      achievements:
        geminiOutput.achievements || [],

      certifications:
        geminiOutput.certifications || [],

      experience:
        geminiOutput.experience || [],

      strengths:
        geminiOutput.strengths || [],

      weaknesses:
        geminiOutput.weaknesses || [],

      missing_skills:
        geminiOutput.missing_skills || [],

      recommended_career_paths:
        careerPaths,

      improvement_suggestions:
        geminiOutput.improvement_suggestions || [],

      auth_mode: user.authMode,

      warning:
        user.authWarning || null

    };


    // --------------------------------------------------------
    // SAVE ANALYSIS TO FIRESTORE
    // --------------------------------------------------------

    try {

      const db = getAdminFirestore();

      if (db) {

        await db
          .collection('resume_analyses')
          .doc(analysisId)
          .set({

            analysisId,

            userId: user.uid,

            resumeId:
              parsed.data.resume_id,

            overallScore,

            parameterScores,

            candidateProfile:
              responsePayload.candidate_profile,

            academicProfile:
              responsePayload.academic_profile,

            technicalSkills:
              responsePayload.technical_skills,

            projects:
              responsePayload.projects,

            participation:
              responsePayload.participation,

            achievements:
              responsePayload.achievements,

            certifications:
              responsePayload.certifications,

            experience:
              responsePayload.experience,

            strengths:
              responsePayload.strengths,

            weaknesses:
              responsePayload.weaknesses,

            missingSkills:
              responsePayload.missing_skills,

            improvementSuggestions:
              responsePayload.improvement_suggestions,

            createdAt:
              FieldValue.serverTimestamp(),

            updatedAt:
              FieldValue.serverTimestamp()

          });

      }

    } catch (error) {

      console.warn(
        'Firestore analysis persistence failed:',
        error instanceof Error
          ? error.message
          : 'Unknown error'
      );

      // The client may persist the record under
      // its own Firestore security rules.
    }


    // --------------------------------------------------------
    // SEND ANALYSIS RESPONSE
    // --------------------------------------------------------

    res.json(responsePayload);

  }
);


// ============================================================
// ROUTE 2: SKILL GAP ANALYSIS
// POST /skill-gap
// ============================================================

analysisRouter.post(
  '/skill-gap',
  requireAuth,

  (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const user = req.user!;

    // --------------------------------------------------------
    // VALIDATE REQUEST
    // --------------------------------------------------------

    const parsed = skillGapSchema.safeParse(req.body);

    if (!parsed.success) {

      res.status(400).json({
        detail: 'Invalid skill gap request payload.'
      });

      return;
    }


    // --------------------------------------------------------
    // GENERATE SKILL GAP REPORT
    // --------------------------------------------------------

    const report = buildSkillGapReport(

      parsed.data.target_role,

      parsed.data.existing_skills,

      parsed.data.job_required_skills

    );


    // --------------------------------------------------------
    // SEND RESPONSE
    // --------------------------------------------------------

    res.json({

      user_id: user.uid,

      ...report

    });

  }
);
