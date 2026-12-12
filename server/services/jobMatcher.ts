import { getConfig } from '../config.ts';
import { createGeminiClient } from './geminiService.ts';
import type { JobListingRecord } from './jobProvider.ts';

export type JobFitCategory = 'eligible_now' | 'needs_skill_upgrade' | 'long_term_goals';

export interface CandidateProjectInput {
  title?: string;
  problemStatement?: string;
  technologies?: string[];
  outcomesAndImpact?: string;
}

export interface ScoreBreakdownWeights {
  skills_weight: number;
  projects_weight: number;
  certifications_weight: number;
  education_weight: number;
}

export interface MatchedJobListing {
  job_id: string;
  title: string;
  company: string;
  platform: string;
  location: string;
  work_mode: string;
  job_type: string;
  experience_level: string;
  salary: string | null;
  description: string;
  apply_url: string;
  source_type: 'authorized_api' | 'sample_dataset';
  posted_at?: string;
  demand_trend?: string;
  required_skills: string[];
  required_tools: string[];
  required_certifications: string[];
  required_experience: string;
  // Scoring breakdown (40% Skills, 40% Projects, 10% Certifications, 10% Education)
  overall_fit_score: number;
  match_percentage: number;
  skill_match_score: number;
  project_relevance_score: number;
  experience_relevance_score: number;
  certification_score: number;
  education_score: number;
  scoring_weights: ScoreBreakdownWeights;
  category: JobFitCategory;
  category_label: 'Eligible Now' | 'Needs Skill Upgrade' | 'Long Term Goals';
  // Explainability
  matched_skills: string[];
  matched_projects: string[];
  missing_skills: string[];
  missing_tools: string[];
  missing_certifications: string[];
  missing_experience: string[];
  missing_requirements: string[];
  why_eligible: string;
  why_matches: string;
  estimated_learning_path: string[];
  suggested_milestone_jobs: string[];
}

export interface CategorizedJobsSummary {
  eligible_now_count: number;
  needs_skill_upgrade_count: number;
  long_term_goals_count: number;
  total_count: number;
  scoring_priority: string;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'with', 'in', 'on', 'to', 'of', 'at', 'by',
  'is', 'are', 'as', 'using', 'build', 'experience', 'preferred', 'built', 'system',
]);

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function cosineDense(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}

export function computeTfIdfSimilarities(candidateDoc: string, jobDocs: string[]): number[] {
  if (!candidateDoc.trim() || jobDocs.length === 0) {
    return jobDocs.map(() => 0);
  }

  const allDocs = [candidateDoc, ...jobDocs].map(tokenize);
  const numDocs = allDocs.length;
  const df = new Map<string, number>();

  for (const tokens of allDocs) {
    const unique = new Set(tokens);
    for (const term of unique) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  const vectors = allDocs.map((tokens) => {
    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    const vec = new Map<string, number>();
    for (const [term, count] of tf.entries()) {
      const idf = Math.log((1 + numDocs) / (1 + (df.get(term) || 0))) + 1;
      vec.set(term, count * idf);
    }
    return vec;
  });

  const candVec = vectors[0];
  let candNorm = 0;
  for (const v of candVec.values()) candNorm += v * v;
  candNorm = Math.sqrt(candNorm);
  if (candNorm === 0) return jobDocs.map(() => 0);

  return vectors.slice(1).map((jobVec) => {
    let dot = 0;
    let jobNorm = 0;
    for (const [term, val] of jobVec.entries()) {
      jobNorm += val * val;
      const candVal = candVec.get(term);
      if (candVal) dot += val * candVal;
    }
    jobNorm = Math.sqrt(jobNorm);
    if (jobNorm === 0) return 0;
    return Math.max(0, Math.min(1, dot / (candNorm * jobNorm)));
  });
}

async function computeSemanticSimilarities(candidateDoc: string, jobDocs: string[]): Promise<number[]> {
  if (!candidateDoc.trim() || jobDocs.length === 0) {
    return jobDocs.map(() => 0);
  }

  const cfg = getConfig();
  const ai = cfg.developmentMode ? null : createGeminiClient();
  if (ai) {
    try {
      const result = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: [candidateDoc.slice(0, 6000), ...jobDocs.map((d) => d.slice(0, 2000))],
      });
      const embeddings = result.embeddings || [];
      if (embeddings.length === jobDocs.length + 1 && embeddings[0]?.values) {
        const candVec = embeddings[0].values;
        return embeddings.slice(1).map((emb) => (emb?.values ? cosineDense(candVec, emb.values) : 0));
      }
    } catch {
      // Fall back cleanly to deterministic TF-IDF cosine similarity
    }
  }

  return computeTfIdfSimilarities(candidateDoc, jobDocs);
}

const SKILL_ALIASES: Record<string, string[]> = {
  'rag systems': ['rag', 'document q&a', 'sentence-transformers', 'faiss', 'retrieval', 'llm'],
  'vector databases': ['faiss', 'pinecone', 'chroma', 'weaviate', 'qdrant', 'vector search', 'sentence-transformers'],
  'generative ai': ['llm', 'rag', 'sentence-transformers', 'openai', 'gemini', 'transformers', 'nlp'],
  'machine learning': ['scikit-learn', 'pytorch', 'tensorflow', 'ml', 'classification'],
  mlops: ['docker', 'github actions', 'ci/cd', 'cloud run', 'monitoring', 'drift'],
  'ci/cd': ['github actions', 'jenkins', 'gitlab ci', 'docker'],
  'rest apis': ['fastapi', 'express', 'flask', 'api'],
  postgresql: ['sql', 'postgres', 'postgresql'],
  'data visualization': ['power bi', 'tableau', 'matplotlib', 'chart.js'],
  'cloud security': ['iam', 'google cloud', 'aws', 'firebase'],
  etl: ['pandas', 'sql', 'pipeline'],
};

function hasSkillOrAlias(candLower: Set<string>, skillName: string, resumeContextLower: string): boolean {
  const lower = skillName.trim().toLowerCase();
  if (candLower.has(lower)) return true;
  const aliases = SKILL_ALIASES[lower] || [];
  if (aliases.some((a) => candLower.has(a) || resumeContextLower.includes(a))) {
    return true;
  }
  return false;
}

function normalizeProjects(
  candidateProjects: Array<string | CandidateProjectInput>,
  resumeSummary: string,
): Array<{ title: string; text: string }> {
  const normalized: Array<{ title: string; text: string }> = [];
  for (const item of candidateProjects || []) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean) normalized.push({ title: clean.slice(0, 90), text: clean.toLowerCase() });
    } else if (item && typeof item === 'object') {
      const title = String(item.title || '').trim();
      const text = [
        title,
        item.problemStatement || '',
        ...(Array.isArray(item.technologies) ? item.technologies : []),
        item.outcomesAndImpact || '',
      ]
        .join(' ')
        .toLowerCase();
      if (title) normalized.push({ title: title.slice(0, 90), text });
    }
  }

  if (normalized.length === 0 && resumeSummary.trim().length > 10) {
    const clauses = resumeSummary
      .split(/[\n.;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 16);
    for (const c of clauses.slice(0, 4)) {
      normalized.push({ title: c.slice(0, 90), text: c.toLowerCase() });
    }
  }

  return normalized;
}

export async function matchJobsForCandidate(params: {
  jobs: JobListingRecord[];
  candidateSkills: string[];
  resumeSummary: string;
  candidateProjects?: Array<string | CandidateProjectInput>;
  candidateCertifications?: string[];
  candidateEducation?: string;
  candidateCgpa?: number | null;
  hasExperience?: boolean;
  skillProficiencyMap?: Record<string, number>;
}): Promise<MatchedJobListing[]> {
  const {
    jobs,
    candidateSkills,
    resumeSummary,
    candidateProjects = [],
    candidateCertifications = [],
    candidateEducation = '',
    candidateCgpa = null,
    hasExperience = false,
    skillProficiencyMap = {},
  } = params;

  const candLower = new Set(
    candidateSkills.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
  const projectsList = normalizeProjects(candidateProjects, resumeSummary);
  const certsLower = (candidateCertifications || []).map((c) => String(c).toLowerCase());
  const fullContextLower = [
    candidateSkills.join(' '),
    resumeSummary,
    projectsList.map((p) => p.text).join(' '),
    certsLower.join(' '),
    candidateEducation,
  ]
    .join(' ')
    .toLowerCase();

  const candidateDoc = fullContextLower.trim();
  const jobDocs = jobs.map(
    (j) =>
      `${j.title} ${(j.required_skills || []).join(' ')} ${(j.required_tools || []).join(' ')} ${(j.project_keywords || []).join(' ')} ${j.description}`,
  );

  const semanticScores = await computeSemanticSimilarities(candidateDoc, jobDocs);

  const rawResults: MatchedJobListing[] = jobs.map((job, idx) => {
    const semSim = semanticScores[idx] ?? 0;
    const reqSkills = job.required_skills || [];
    const reqTools = job.required_tools || [];
    const reqCerts = job.required_certifications || [];
    const projectKeywords = job.project_keywords || [];

    // 1. Skill Match Score (40% weight) — considers matched skills & interactive Skill Progress tracker weights
    const matchedSkills = reqSkills.filter((s) => hasSkillOrAlias(candLower, s, fullContextLower));
    const missingSkills = reqSkills.filter((s) => !matchedSkills.includes(s));

    let skillWeightedSum = 0;
    for (const skill of reqSkills) {
      const lower = skill.toLowerCase();
      const trackedPct =
        skillProficiencyMap[skill] ??
        skillProficiencyMap[lower] ??
        (matchedSkills.includes(skill) ? 100 : 0);
      if (matchedSkills.includes(skill)) {
        skillWeightedSum += Math.max(0.75, Math.min(1, trackedPct / 100 || 1));
      } else if (trackedPct > 0) {
        skillWeightedSum += Math.min(0.95, (trackedPct / 100) * 0.85);
      }
    }
    const baseSkillScore = reqSkills.length > 0 ? (skillWeightedSum / reqSkills.length) * 100 : 60;
    const skillMatchScore = Math.round(Math.min(100, baseSkillScore * 0.88 + semSim * 12) * 10) / 10;

    // 2. Project Relevance Score (40% weight)
    const matchedProjects: string[] = [];
    let bestProjectOverlap = 0;
    const jobTargetTerms = Array.from(
      new Set([
        ...reqSkills.map((s) => s.toLowerCase()),
        ...reqTools.map((t) => t.toLowerCase()),
        ...projectKeywords.map((k) => k.toLowerCase()),
      ]),
    );

    for (const proj of projectsList) {
      let hits = 0;
      for (const term of jobTargetTerms) {
        if (term.length >= 2 && proj.text.includes(term)) hits += 1;
      }
      if (hits >= 1) {
        matchedProjects.push(proj.title);
      }
      bestProjectOverlap = Math.max(bestProjectOverlap, hits);
    }

    let projectRelevanceScore = 0;
    if (projectsList.length > 0) {
      const projectRatio = Math.min(1, (matchedProjects.length * 0.45 + bestProjectOverlap * 0.14));
      projectRelevanceScore = Math.round(Math.min(100, projectRatio * 84 + semSim * 22) * 10) / 10;
    } else if (resumeSummary.trim().length > 0) {
      projectRelevanceScore = Math.round(Math.min(82, semSim * 78 + (matchedSkills.length > 0 ? 18 : 0)) * 10) / 10;
    }

    // 3. Tools & Experience Relevance
    const missingTools = reqTools.filter((t) => !hasSkillOrAlias(candLower, t, fullContextLower));
    const isFresherRole = /fresher|student|intern|0-1|0-2/i.test(job.experience_level);
    const experienceRelevanceScore = hasExperience
      ? isFresherRole
        ? 92
        : 76
      : isFresherRole
        ? 64
        : 32;

    const missingExperience: string[] = [];
    if (!hasExperience && !isFresherRole) {
      missingExperience.push(job.required_experience || job.experience_level);
    }

    // 4. Certifications Score (10% weight)
    const matchedCerts = reqCerts.filter((c) => {
      const tokens = tokenize(c);
      return certsLower.some((owned) => tokens.some((tok) => owned.includes(tok)));
    });
    const missingCerts = reqCerts.filter((c) => !matchedCerts.includes(c));
    let certificationScore = 70;
    if (reqCerts.length > 0) {
      certificationScore =
        matchedCerts.length > 0
          ? Math.round((matchedCerts.length / reqCerts.length) * 100)
          : certsLower.length > 0
            ? 55
            : 25;
    } else if (certsLower.length > 0) {
      certificationScore = 95;
    }

    // 5. Education Score (10% weight)
    let educationScore = 65;
    if (candidateCgpa !== null && job.min_cgpa !== null) {
      educationScore = candidateCgpa >= job.min_cgpa ? 96 : Math.max(52, Math.round((candidateCgpa / job.min_cgpa) * 85));
    } else if (candidateEducation.trim() || fullContextLower.includes('b.tech') || fullContextLower.includes('b.e') || fullContextLower.includes('bachelor') || fullContextLower.includes('m.tech')) {
      educationScore = 88;
    }

    // Strict 40% Skills + 40% Projects + 10% Certifications + 10% Education composite
    const hasProfileSignal =
      candLower.size > 0 || resumeSummary.trim().length > 0 || projectsList.length > 0;
    const rawOverall = hasProfileSignal
      ? skillMatchScore * 0.4 +
        projectRelevanceScore * 0.4 +
        certificationScore * 0.1 +
        educationScore * 0.1
      : 0;
    const overallFitScore = Math.min(99, Math.round(rawOverall * 10) / 10);

    // 3-Tier Categorization
    let category: JobFitCategory = 'long_term_goals';
    let categoryLabel: MatchedJobListing['category_label'] = 'Long Term Goals';
    if (overallFitScore >= 80) {
      category = 'eligible_now';
      categoryLabel = 'Eligible Now';
    } else if (overallFitScore >= 50) {
      category = 'needs_skill_upgrade';
      categoryLabel = 'Needs Skill Upgrade';
    }

    const reasons: string[] = [];
    if (matchedSkills.length > 0) {
      reasons.push(
        `Covers ${matchedSkills.length}/${reqSkills.length} skills (${matchedSkills.slice(0, 4).join(', ')})`,
      );
    }
    if (matchedProjects.length > 0) {
      reasons.push(`Relevant projects: ${matchedProjects.slice(0, 2).join(', ')}`);
    }
    if (hasExperience) {
      reasons.push('Backed by practical experience');
    }
    if (job.min_cgpa !== null && candidateCgpa !== null) {
      reasons.push(
        candidateCgpa >= job.min_cgpa
          ? `Meets ${job.min_cgpa}+ CGPA benchmark (${candidateCgpa.toFixed(2)})`
          : `Listed CGPA preference ${job.min_cgpa}+ (yours: ${candidateCgpa.toFixed(2)})`,
      );
    }

    const whyEligible =
      category === 'eligible_now'
        ? `Strong alignment across core skills (${Math.round(skillMatchScore)}%) and applied projects (${Math.round(projectRelevanceScore)}%). Ready to apply with ${matchedSkills.slice(0, 3).join(', ')}.`
        : category === 'needs_skill_upgrade'
          ? `Solid foundation (${matchedSkills.slice(0, 3).join(', ') || 'core stack'}); upskilling in ${[...missingSkills, ...missingTools].slice(0, 2).join(' & ') || 'production deployment'} will lift this role above 80%.`
          : `Stretch goal requiring deeper specialization in ${[...missingSkills, ...missingCerts].slice(0, 3).join(', ') || 'advanced systems'}.`;

    const estimatedLearningPath: string[] = [];
    if (missingSkills.length > 0) {
      estimatedLearningPath.push(`Master priority skills: ${missingSkills.slice(0, 3).join(', ')} (3–5 weeks)`);
    }
    if (missingTools.length > 0) {
      estimatedLearningPath.push(`Ship hands-on workflow with ${missingTools.slice(0, 2).join(' & ')} (2 weeks)`);
    }
    if (missingCerts.length > 0) {
      estimatedLearningPath.push(`Earn credential: ${missingCerts[0]}`);
    }
    if (missingExperience.length > 0) {
      estimatedLearningPath.push(`Complete production-grade portfolio project or internship targeting ${job.title}`);
    }

    return {
      job_id: job.job_id,
      title: job.title,
      company: job.company,
      platform: job.platform,
      location: job.location,
      work_mode: job.work_mode,
      job_type: job.job_type,
      experience_level: job.experience_level || 'Entry Level',
      salary: job.salary,
      description: job.description,
      apply_url: job.apply_url,
      source_type: job.source_type,
      posted_at: job.posted_at,
      demand_trend: job.demand_trend,
      required_skills: reqSkills,
      required_tools: reqTools,
      required_certifications: reqCerts,
      required_experience: job.required_experience,
      overall_fit_score: overallFitScore,
      match_percentage: overallFitScore,
      skill_match_score: skillMatchScore,
      project_relevance_score: projectRelevanceScore,
      experience_relevance_score: experienceRelevanceScore,
      certification_score: certificationScore,
      education_score: educationScore,
      scoring_weights: {
        skills_weight: 40,
        projects_weight: 40,
        certifications_weight: 10,
        education_weight: 10,
      },
      category,
      category_label: categoryLabel,
      matched_skills: matchedSkills,
      matched_projects: matchedProjects,
      missing_skills: missingSkills,
      missing_tools: missingTools,
      missing_certifications: missingCerts,
      missing_experience: missingExperience,
      missing_requirements: [...missingSkills, ...missingTools.filter((t) => !missingSkills.includes(t))],
      why_eligible: whyEligible,
      why_matches: reasons.join(' · ') || whyEligible,
      estimated_learning_path: estimatedLearningPath,
      suggested_milestone_jobs: [],
    };
  });

  rawResults.sort((a, b) => b.overall_fit_score - a.overall_fit_score);

  // Attach suggested milestone stepping-stone jobs for Long Term Goals & Needs Upgrade roles
  const bridgePool = rawResults.filter(
    (j) => j.category === 'eligible_now' || j.category === 'needs_skill_upgrade',
  );
  for (const job of rawResults) {
    if (job.category === 'long_term_goals' || job.category === 'needs_skill_upgrade') {
      job.suggested_milestone_jobs = bridgePool
        .filter((b) => b.job_id !== job.job_id && b.overall_fit_score > job.overall_fit_score)
        .slice(0, 2)
        .map((b) => `${b.title} (${Math.round(b.overall_fit_score)}% fit)`);
    }
  }

  return rawResults;
}

export function categorizeMatchedJobs(jobs: MatchedJobListing[]): {
  eligible_now: MatchedJobListing[];
  needs_skill_upgrade: MatchedJobListing[];
  long_term_goals: MatchedJobListing[];
  summary: CategorizedJobsSummary;
} {
  const eligible_now = jobs.filter((j) => j.overall_fit_score >= 80);
  const needs_skill_upgrade = jobs.filter(
    (j) => j.overall_fit_score >= 50 && j.overall_fit_score < 80,
  );
  const long_term_goals = jobs.filter((j) => j.overall_fit_score < 50);

  return {
    eligible_now,
    needs_skill_upgrade,
    long_term_goals,
    summary: {
      eligible_now_count: eligible_now.length,
      needs_skill_upgrade_count: needs_skill_upgrade.length,
      long_term_goals_count: long_term_goals.length,
      total_count: jobs.length,
      scoring_priority: '40% Skills · 40% Projects · 10% Certifications · 10% Education',
    },
  };
}
