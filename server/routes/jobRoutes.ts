import { Router, type Response } from 'express';
import { z } from 'zod';

import {
  getAdminFirestore,
  requireAuth,
  type AuthenticatedRequest
} from '../firebaseAdmin.ts';

import {
  categorizeMatchedJobs,
  matchJobsForCandidate
} from '../services/jobMatcher.ts';

import {
  collectAvailableJobs
} from '../services/jobProvider.ts';

import {
  SAFE_ID_PATTERN
} from '../utils/validators.ts';

// ============================================================
// VALIDATION SCHEMA
// ============================================================

const jobMatchSchema = z.object({
  analysis_id: z.string().max(128).nullable().optional(),

  candidate_skills: z
    .array(z.string().max(100))
    .default([]),

  resume_summary: z
    .string()
    .max(10000)
    .default(''),

  candidate_projects: z
    .array(
      z.union([
        z.string(),
        z.record(z.string(), z.unknown())
      ])
    )
    .default([]),

  candidate_certifications: z
    .array(z.string().max(200))
    .default([]),

  candidate_education: z
    .string()
    .max(300)
    .default(''),

  skill_progress: z
    .record(
      z.string(),
      z.number().min(0).max(100)
    )
    .default({}),

  has_experience: z.boolean().optional(),

  candidate_cgpa: z
    .number()
    .min(0)
    .max(10)
    .nullable()
    .optional(),

  role_filter: z.string().max(120).default(''),
  company_filter: z.string().max(120).default(''),
  location_filter: z.string().max(120).default(''),
  work_mode: z.string().max(40).default(''),
  job_type: z.string().max(40).default(''),
  experience_level: z.string().max(60).default(''),
  category_filter: z.string().max(40).default(''),
  platform_filter: z.string().max(60).default(''),

  min_match_percentage: z
    .number()
    .min(0)
    .max(100)
    .default(0)
});

// ============================================================
// ROUTER INITIALIZATION
// ============================================================

export const jobRouter = Router();

// ============================================================
// JOB MATCHING ENDPOINT
// POST /match
// ============================================================

jobRouter.post(
  '/match',
  requireAuth,

  async (
    req: AuthenticatedRequest,
    res: Response
  ) => {

    const user = req.user!;

    // --------------------------------------------------------
    // VALIDATE REQUEST
    // --------------------------------------------------------

    const parsed = jobMatchSchema.safeParse(
      req.body ?? {}
    );

    if (!parsed.success) {
      res.status(400).json({
        detail: 'Invalid job matching request payload.'
      });
      return;
    }

    const body = parsed.data;

    // --------------------------------------------------------
    // INITIALIZE CANDIDATE DATA
    // --------------------------------------------------------

    const skills = [...body.candidate_skills];

    let summary = body.resume_summary;

    let projects = [...body.candidate_projects] as Array<
      string | {
        title?: string;
        technologies?: string[];
        problemStatement?: string;
        outcomesAndImpact?: string;
      }
    >;

    let certifications = [
      ...body.candidate_certifications
    ];

    let education = body.candidate_education;

    let cgpaVal: number | null =
      body.candidate_cgpa ?? null;

    let hasExp = Boolean(
      body.has_experience
    );

    // --------------------------------------------------------
    // LOAD SAVED RESUME ANALYSIS
    // --------------------------------------------------------

    if (
      body.analysis_id &&
      SAFE_ID_PATTERN.test(body.analysis_id) &&
      skills.length === 0
    ) {
      try {
        const db = getAdminFirestore();

        if (db) {
          const snap = await db
            .collection('resume_analyses')
            .doc(body.analysis_id)
            .get();

          if (
            snap.exists &&
            snap.data()?.userId === user.uid
          ) {
            const data =
              snap.data() as Record<string, unknown>;

            const tech =
              (data.technicalSkills || {}) as
                Record<string, unknown>;

            for (const vals of Object.values(tech)) {
              if (Array.isArray(vals)) {
                for (const value of vals) {
                  skills.push(String(value));
                }
              }
            }

            hasExp =
              Array.isArray(data.experience) &&
              data.experience.length > 0;

            const acad =
              (data.academicProfile || {}) as
                Record<string, unknown>;

            const cgpaRaw = String(
              acad.cgpaOrPercentage || ''
            );

            if (!education && acad.qualification) {
              education = String(
                acad.qualification
              );
            }

            const match = cgpaRaw.match(
              /([0-9]+(?:\.[0-9]+)?)/
            );

            if (
              match &&
              Number.parseFloat(match[1]) <= 10.0
            ) {
              cgpaVal = Number.parseFloat(
                match[1]
              );
            }

            if (Array.isArray(data.projects)) {
              projects =
                data.projects as typeof projects;

              summary = data.projects
                .map((project) =>
                  JSON.stringify(project)
                )
                .join(' ');
            }

            if (Array.isArray(data.certifications)) {
              certifications =
                data.certifications.map(
                  (certification) =>
                    String(certification)
                );
            }
          }
        }
      } catch (error) {
        console.warn(
          'Unable to load saved resume analysis:',
          error
        );
      }
    }

    // --------------------------------------------------------
    // COLLECT AVAILABLE JOBS
    // --------------------------------------------------------

    const jobs = await collectAvailableJobs();

    // --------------------------------------------------------
    // MATCH JOBS TO CANDIDATE PROFILE
    // --------------------------------------------------------

    const matched = await matchJobsForCandidate({
      jobs,
      candidateSkills: skills,
      resumeSummary: summary,
      candidateProjects: projects,
      candidateCertifications: certifications,
      candidateEducation: education,
      candidateCgpa: cgpaVal,
      hasExperience: hasExp,
      skillProficiencyMap: body.skill_progress
    });

    // --------------------------------------------------------
    // PREPARE FILTERS
    // --------------------------------------------------------

    const roleQ =
      body.role_filter.trim().toLowerCase();

    const compQ =
      body.company_filter.trim().toLowerCase();

    const locQ =
      body.location_filter.trim().toLowerCase();

    const modeQ =
      body.work_mode.trim().toLowerCase();

    const typeQ =
      body.job_type.trim().toLowerCase();

    const expQ =
      body.experience_level.trim().toLowerCase();

    const catQ =
      body.category_filter.trim().toLowerCase();

    const platQ =
      body.platform_filter.trim().toLowerCase();

    // --------------------------------------------------------
    // FILTER MATCHED JOBS
    // --------------------------------------------------------

    const filtered = matched.filter((job) => {

      if (
        roleQ &&
        !`${job.title} ${job.description}`
          .toLowerCase()
          .includes(roleQ)
      ) {
        return false;
      }

      if (
        compQ &&
        !job.company.toLowerCase().includes(compQ)
      ) {
        return false;
      }

      if (
        locQ &&
        !`${job.location} ${job.work_mode}`
          .toLowerCase()
          .includes(locQ)
      ) {
        return false;
      }

      if (
        modeQ &&
        job.work_mode.toLowerCase() !== modeQ
      ) {
        return false;
      }

      if (
        typeQ &&
        job.job_type.toLowerCase() !== typeQ
      ) {
        return false;
      }

      if (
        expQ &&
        !job.experience_level
          .toLowerCase()
          .includes(expQ)
      ) {
        return false;
      }

      if (
        catQ &&
        job.category !== catQ
      ) {
        return false;
      }

      if (
        platQ &&
        !job.platform
          .toLowerCase()
          .includes(platQ)
      ) {
        return false;
      }

      if (
        job.overall_fit_score <
        body.min_match_percentage
      ) {
        return false;
      }

      return true;
    });

    // --------------------------------------------------------
    // CATEGORIZE MATCHED JOBS
    // --------------------------------------------------------

    const {
      eligible_now,
      needs_skill_upgrade,
      long_term_goals,
      summary: catSummary
    } = categorizeMatchedJobs(filtered);

    // --------------------------------------------------------
    // SEND RESPONSE
    // --------------------------------------------------------

    res.json({
      user_id: user.uid,

      jobs: filtered,

      categorized: {
        eligible_now,
        needs_skill_upgrade,
        long_term_goals
      },

      summary: catSummary
    });
  }
);
