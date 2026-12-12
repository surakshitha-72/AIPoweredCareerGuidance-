import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import express from 'express';
import multer from 'multer';
import { createAppServer } from '../server.ts';
import healthHandler from '../api/health.ts';
import apiCatchAllHandler from '../api/[...route].ts';
import { getConfig, resolveGeminiApiKey } from '../server/config.ts';
import {
  buildSkillGapReport,
  computeDreamJobReadiness,
  recommendCareers,
} from '../server/services/careerRecommender.ts';
import {
  categorizeMatchedJobs,
  computeTfIdfSimilarities,
  matchJobsForCandidate,
} from '../server/services/jobMatcher.ts';
import { SAMPLE_JOBS } from '../server/services/jobProvider.ts';
import {
  getMarketIntelligenceSnapshot,
  MONITORED_PLATFORMS,
  refreshMarketPulse,
} from '../server/services/marketIntelligence.ts';
import { computeExplainableScore } from '../server/services/profileScoring.ts';
import {
  detectMissingSections,
  parseResumeBytes,
  ResumeExtractionError,
} from '../server/services/resumeParser.ts';
import { isSafeExternalUrl, redactSensitiveText, safeResolvePath } from '../server/utils/security.ts';
import { HttpValidationError, validateSafeId, validateUploadMetadata } from '../server/utils/validators.ts';

test('explainable score excludes unavailable parameters instead of treating them as zero', () => {
  const { overallScore, scoreExplanation, parameterScores } = computeExplainableScore({
    projects: { available: true, score: 90, confidence: 0.9, evidence: '2 deployed projects' },
    technicalSkills: { available: true, score: 80, confidence: 0.85, evidence: 'Python, SQL' },
    academic: { available: false, score: 0, confidence: 0, evidence: 'Unavailable' },
    experience: { available: false, score: 0, confidence: 0, evidence: 'Unavailable' },
    achievements: { available: false, score: 0, confidence: 0, evidence: 'Unavailable' },
    certifications: { available: false, score: 0, confidence: 0, evidence: 'Unavailable' },
    participation: { available: false, score: 0, confidence: 0, evidence: 'Unavailable' },
  });

  // (90*30 + 80*25) / (30 + 25) = 4700 / 55 = 85.5
  assert.equal(overallScore, 85.5);
  assert.equal(parameterScores.academic.available, false);
  assert.equal(parameterScores.academic.score, null);
  assert.ok(scoreExplanation.includes('55% available weight'));
});

test('resume parser detects missing sections accurately', () => {
  const missing = detectMissingSections('Built a Python calculator project.');
  assert.ok(missing.includes('Academic / Education'));
  assert.ok(missing.includes('Experience / Internships'));
  assert.ok(missing.includes('Certifications'));
});

function buildCompressedResumePdf(lines: string[]): Buffer {
  const ops = lines
    .map((line, i) => `${i === 0 ? '' : '0 -18 Td '}(${line.replace(/[()\\]/g, '')}) Tj`)
    .join(' ');
  const streamText = `BT /F1 12 Tf 72 720 Td ${ops} ET`;
  const compressed = zlib.deflateSync(Buffer.from(streamText, 'ascii'));
  const header =
    `%PDF-1.4\n` +
    `1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n` +
    `2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n` +
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n` +
    `4 0 obj << /Length ${compressed.length} /Filter /FlateDecode >> stream\n`;
  const footer =
    `\nendstream endobj\n` +
    `5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n` +
    `trailer << /Root 1 0 R >>\n%%EOF`;
  return Buffer.concat([Buffer.from(header, 'ascii'), compressed, Buffer.from(footer, 'ascii')]);
}

test('resume parser extracts text from plain and compressed PDFs and flags scanned/corrupted files', async () => {
  const compressedPdf = buildCompressedResumePdf([
    'Priya Nair - AI Engineer',
    'Education: B.Tech Computer Science CGPA 9.2',
    'Technical Skills: Python, TypeScript, FastAPI, SQL, Docker',
    'Projects: Built Resume Intelligence Engine',
    'Experience: Software Engineering Intern at CloudLabs',
  ]);
  const parsed = await parseResumeBytes(compressedPdf, 'pdf', false);
  assert.equal(parsed.method, 'pdf-parse');
  assert.ok(parsed.rawText.includes('Priya Nair - AI Engineer'));
  assert.ok(parsed.rawText.includes('Technical Skills: Python'));
  assert.ok(parsed.missingSections.includes('Certifications'));

  // Scanned / image-only PDF with no selectable text layer
  const scannedEmptyPdf = Buffer.from(
    '%PDF-1.4\n' +
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\n' +
      'trailer << /Root 1 0 R >>\n%%EOF',
  );
  await assert.rejects(
    () => parseResumeBytes(scannedEmptyPdf, 'pdf', false),
    (err: unknown) =>
      err instanceof ResumeExtractionError &&
      err.statusCode === 422 &&
      err.message.includes('Gemini OCR fallback'),
  );

  // Corrupted PDF payload
  await assert.rejects(
    () => parseResumeBytes(Buffer.from('%PDF-1.4\ncorrupted-binary-stream'), 'pdf', false),
    (err: unknown) => err instanceof ResumeExtractionError && err.statusCode === 422,
  );

  // Empty 0-byte upload validation
  assert.throws(
    () => validateUploadMetadata('empty.pdf', 'application/pdf', Buffer.alloc(0), 1024 * 1024),
    (err: unknown) => err instanceof HttpValidationError && err.statusCode === 400,
  );
});

test('multipart FormData upload extracts compressed PDF and returns raw_text payload', async () => {
  const uploadApp = express();
  const upload = multer({ storage: multer.memoryStorage() });
  uploadApp.post('/test-upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ detail: 'Missing file' });
        return;
      }
      const fileType = validateUploadMetadata(
        req.file.originalname,
        req.file.mimetype,
        req.file.buffer,
        10 * 1024 * 1024,
      );
      const extracted = await parseResumeBytes(
        req.file.buffer,
        fileType,
        String(req.body?.ocr_enabled || '').toLowerCase() === 'true',
      );
      res.json({
        extraction_method: extracted.method,
        raw_text: extracted.rawText,
        missing_sections: extracted.missingSections,
      });
    } catch (err) {
      const status =
        err instanceof HttpValidationError || err instanceof ResumeExtractionError
          ? err.statusCode
          : 500;
      res.status(status).json({ detail: err instanceof Error ? err.message : 'Error' });
    }
  });

  const server = http.createServer(uploadApp);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const pdfBuf = buildCompressedResumePdf([
      'Aarav Mehta - Full Stack Developer',
      'Skills: JavaScript, React, Node.js, PostgreSQL',
      'Projects: Built Career Guidance Platform',
    ]);
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(pdfBuf)], { type: 'application/pdf' }),
      'aarav_resume.pdf',
    );
    form.append('ocr_enabled', 'false');
    form.append('consent_given', 'true');

    const res = await fetch(`http://127.0.0.1:${addr.port}/test-upload`, {
      method: 'POST',
      body: form,
    });
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      extraction_method: string;
      raw_text: string;
      missing_sections: string[];
    };
    assert.equal(json.extraction_method, 'pdf-parse');
    assert.ok(json.raw_text.includes('Aarav Mehta - Full Stack Developer'));
    assert.ok(json.raw_text.includes('Skills: JavaScript, React, Node.js, PostgreSQL'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('career recommender ranks 10 tracks and builds 30/60/90-day skill gap report', () => {
  const recs = recommendCareers(
    {
      languages: ['Python', 'SQL'],
      aiMl: ['PyTorch', 'Scikit-learn'],
      cloud: ['Docker'],
    },
    [{ title: 'Vector Search FastAPI Pipeline' }],
  );
  assert.equal(recs.length, 10);
  assert.equal(recs[0].title, 'AI/ML Engineer');
  assert.ok(recs[0].matchPercentage > 50);

  const report = buildSkillGapReport('AI/ML Engineer', ['Python', 'SQL'], ['MLOps']);
  assert.equal(report.target_role, 'AI/ML Engineer');
  assert.ok(report.existing_skills.includes('Python'));
  assert.ok(report.missing_skills.some((m) => m.skill === 'PyTorch'));
  assert.equal(report.roadmap_30.length, 3);
  assert.equal(report.roadmap_60.length, 3);
  assert.equal(report.roadmap_90.length, 3);
  assert.equal(report.weekly_plan.length, 12);
  assert.ok(report.missing_skills[0].importance.length > 0);
  assert.ok(report.missing_skills[0].market_demand.length > 0);
  assert.ok(report.missing_skills[0].difficulty.length > 0);
  assert.ok(report.missing_skills[0].estimated_time.length > 0);

  const lowReadiness = computeDreamJobReadiness({
    targetRole: 'AI/ML Engineer',
    existingSkills: ['Python', 'SQL'],
    projectsCount: 1,
    certifications: [],
  });
  const highReadiness = computeDreamJobReadiness({
    targetRole: 'AI/ML Engineer',
    existingSkills: ['Python', 'PyTorch', 'Machine Learning', 'FastAPI', 'Docker', 'SQL', 'Vector Search', 'MLOps'],
    projectsCount: 3,
    certifications: ['TensorFlow Developer Certificate'],
    completedMilestoneCount: 6,
  });
  assert.equal(lowReadiness.target_readiness, 90);
  assert.ok(highReadiness.current_readiness > lowReadiness.current_readiness);
});

test('TF-IDF cosine similarity, 40/40/10/10 job matcher, and 3-tier categorization work accurately', async () => {
  const sims = computeTfIdfSimilarities('Python PyTorch FastAPI ML', [
    'Senior Java Spring Microservices',
    'AI ML Engineer Python PyTorch FastAPI',
  ]);
  assert.equal(sims.length, 2);
  assert.ok(sims[1] > sims[0]);

  const matched = await matchJobsForCandidate({
    jobs: SAMPLE_JOBS,
    candidateSkills: [
      'Python',
      'FastAPI',
      'Scikit-learn',
      'PyTorch',
      'Docker',
      'SQL',
      'NLP',
      'RAG Systems',
      'FAISS',
      'Machine Learning',
      'TensorFlow',
      'Git',
    ],
    resumeSummary: 'Built clinical ML risk predictor and RAG knowledge assistant with FastAPI, FAISS, and Docker.',
    candidateProjects: [
      {
        title: 'Disaster Prediction System',
        technologies: ['Python', 'PyTorch', 'Scikit-learn', 'FastAPI', 'Docker'],
        outcomesAndImpact: 'Reduced triage latency by 40%',
      },
      {
        title: 'RAG Knowledge Assistant',
        technologies: ['Python', 'RAG Systems', 'FAISS', 'NLP', 'FastAPI'],
        outcomesAndImpact: 'Indexed 10k docs with hybrid retrieval',
      },
    ],
    candidateCertifications: ['DeepLearning.AI Machine Learning Specialization'],
    candidateCgpa: 9.0,
    hasExperience: true,
  });
  assert.equal(matched[0].job_id, 'sample_job_01');
  assert.ok(matched[0].match_percentage > matched[matched.length - 1].match_percentage);
  assert.ok(matched[0].why_matches.includes('Covers'));
  assert.equal(matched[0].scoring_weights.skills_weight, 40);
  assert.equal(matched[0].scoring_weights.projects_weight, 40);
  assert.equal(matched[0].scoring_weights.certifications_weight, 10);
  assert.equal(matched[0].scoring_weights.education_weight, 10);
  assert.ok(matched[0].overall_fit_score >= 80);
  assert.equal(matched[0].category, 'eligible_now');
  assert.ok(matched[0].matched_projects.length > 0);

  // Verify strict descending sort by overall_fit_score
  for (let i = 1; i < matched.length; i++) {
    assert.ok(matched[i - 1].overall_fit_score >= matched[i].overall_fit_score);
  }

  const categorized = categorizeMatchedJobs(matched);
  assert.ok(categorized.eligible_now.length >= 1);
  assert.ok(categorized.eligible_now.every((j) => j.overall_fit_score >= 80));
  assert.ok(
    categorized.needs_skill_upgrade.every((j) => j.overall_fit_score >= 50 && j.overall_fit_score < 80),
  );
  assert.ok(categorized.long_term_goals.every((j) => j.overall_fit_score < 50));
});

test('market intelligence monitors 8 global platforms and refreshes demand pulse', () => {
  assert.equal(MONITORED_PLATFORMS.length, 8);
  const initial = getMarketIntelligenceSnapshot(0);
  assert.equal(initial.platforms_monitored.length, 8);
  assert.ok(initial.trending_skills.length >= 8);
  assert.ok(initial.demand_heatmap.length >= 5);

  const refreshed = refreshMarketPulse();
  assert.ok(refreshed.pulse_cycle >= 1);
  assert.ok(refreshed.market_alerts.length >= 2);
});

test('security validators block SSRF, path traversal, bad magic bytes, and redact PII', () => {
  assert.equal(isSafeExternalUrl('https://www.linkedin.com/jobs/123'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('http://127.0.0.1:8080/admin'), false);
  assert.equal(isSafeExternalUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeExternalUrl('http://10.0.0.5/internal'), false);

  const baseDir = '/tmp/career_test_uploads';
  const resolved = safeResolvePath(baseDir, '../../etc/passwd');
  assert.ok(resolved.startsWith(path.resolve(baseDir) + path.sep));

  assert.throws(() => validateSafeId('../bad', 'resume_id'), HttpValidationError);
  assert.throws(
    () => validateUploadMetadata('fake.pdf', 'application/pdf', Buffer.from('not-a-pdf'), 1024 * 1024),
    HttpValidationError,
  );
  assert.equal(
    validateUploadMetadata('real.pdf', 'application/pdf', Buffer.from('%PDF-1.7 sample'), 1024 * 1024),
    'pdf',
  );

  const redacted = redactSensitiveText('Contact candidate@example.edu or +91 98765 43210');
  assert.ok(!redacted.includes('candidate@example.edu'));
  assert.ok(redacted.includes('[REDACTED_EMAIL]'));
  assert.ok(redacted.includes('[REDACTED_PHONE]'));
});

test('config ignores placeholder GEMINI_API_KEY and defaults optional values safely', () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
  assert.equal(resolveGeminiApiKey(), '');
  if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = prevKey;

  const cfg = getConfig();
  assert.equal(cfg.port, 3000);
  assert.ok(cfg.maxUploadBytes >= 1024);
});

test('DEVELOPMENT_MODE=true runs full upload, analysis, career, and sample jobs pipeline without credentials', async () => {
  const prevDev = process.env.DEVELOPMENT_MODE;
  const prevEnv = process.env.NODE_ENV;
  const prevHmr = process.env.DISABLE_HMR;
  const prevFeed = process.env.AUTHORIZED_JOB_FEED_URL;
  const prevCreds = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  process.env.DEVELOPMENT_MODE = 'true';
  process.env.NODE_ENV = 'development';
  process.env.DISABLE_HMR = 'true';
  delete process.env.AUTHORIZED_JOB_FEED_URL;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

  const app = await createAppServer();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      status: string;
      backend: string;
      development_mode: boolean;
      sample_jobs_enabled: boolean;
    };
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.backend, 'node-express');
    assert.equal(healthJson.development_mode, true);
    assert.equal(healthJson.sample_jobs_enabled, true);

    const meRes = await fetch(`${baseUrl}/api/users/me`);
    assert.equal(meRes.status, 200);
    const meJson = (await meRes.json()) as { uid: string; authMode: string; storage: string };
    assert.equal(meJson.uid, 'dev_local_user');
    assert.equal(meJson.authMode, 'development');
    assert.equal(meJson.storage, 'local');

    // Tokenless PDF upload
    const pdfBuf = buildCompressedResumePdf([
      'Meera Iyer - Machine Learning Engineer',
      'Education: B.Tech Computer Science CGPA 9.1',
      'Skills: Python, TypeScript, FastAPI, PyTorch, Docker, SQL',
      'Projects: Built Resume Intelligence Engine',
    ]);
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(pdfBuf)], { type: 'application/pdf' }),
      'meera_resume.pdf',
    );
    form.append('ocr_enabled', 'false');
    form.append('consent_given', 'true');

    const uploadRes = await fetch(`${baseUrl}/api/resumes/upload`, {
      method: 'POST',
      body: form,
    });
    assert.equal(uploadRes.status, 200);
    const uploadJson = (await uploadRes.json()) as {
      resume_id: string;
      raw_text: string;
      extraction_method: string;
      auth_mode: string;
    };
    assert.equal(uploadJson.extraction_method, 'pdf-parse');
    assert.equal(uploadJson.auth_mode, 'development');
    assert.ok(uploadJson.raw_text.includes('Meera Iyer - Machine Learning Engineer'));

    // Analysis without Firebase or Gemini key
    const analysisRes = await fetch(`${baseUrl}/api/analysis/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resume_id: uploadJson.resume_id,
        raw_text: uploadJson.raw_text,
      }),
    });
    assert.equal(analysisRes.status, 200);
    const analysisJson = (await analysisRes.json()) as {
      overall_score: number;
      recommended_career_paths: Array<{ title: string }>;
    };
    assert.ok(analysisJson.overall_score > 0);
    assert.ok(analysisJson.recommended_career_paths.length > 0);

    // Sample jobs match without AUTHORIZED_JOB_FEED_URL (40/40/10/10 + 3-tier categorization)
    const jobsRes = await fetch(`${baseUrl}/api/jobs/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidate_skills: ['Python', 'FastAPI', 'PyTorch', 'Docker', 'SQL', 'Machine Learning', 'Scikit-learn'],
        resume_summary: 'Built Disaster Prediction System and ML inference service with Docker.',
        candidate_projects: [{ title: 'Disaster Prediction System', technologies: ['Python', 'PyTorch', 'FastAPI'] }],
        candidate_certifications: ['TensorFlow Developer Certificate'],
        has_experience: true,
      }),
    });
    assert.equal(jobsRes.status, 200);
    const jobsJson = (await jobsRes.json()) as {
      jobs: Array<{ job_id: string; match_percentage: number; overall_fit_score: number; category: string }>;
      categorized: { eligible_now: unknown[]; needs_skill_upgrade: unknown[]; long_term_goals: unknown[] };
      summary: { total_count: number; scoring_priority: string };
    };
    assert.ok(jobsJson.jobs.length >= SAMPLE_JOBS.length);
    assert.ok(jobsJson.jobs[0].match_percentage > 0);
    assert.equal(jobsJson.jobs[0].match_percentage, jobsJson.jobs[0].overall_fit_score);
    assert.ok(jobsJson.categorized && jobsJson.summary.total_count >= SAMPLE_JOBS.length);

    // Market intelligence snapshot & refresh
    const marketRes = await fetch(`${baseUrl}/api/market/intelligence`);
    assert.equal(marketRes.status, 200);
    const marketJson = (await marketRes.json()) as {
      platforms_monitored: string[];
      trending_skills: unknown[];
      demand_heatmap: unknown[];
    };
    assert.equal(marketJson.platforms_monitored.length, 8);
    assert.ok(marketJson.trending_skills.length >= 8);
    assert.ok(marketJson.demand_heatmap.length >= 5);

    const refreshRes = await fetch(`${baseUrl}/api/market/refresh`, { method: 'POST' });
    assert.equal(refreshRes.status, 200);
    const refreshJson = (await refreshRes.json()) as { pulse_cycle: number };
    assert.ok(refreshJson.pulse_cycle >= 1);

    // Dream Job readiness endpoint
    const dreamRes = await fetch(`${baseUrl}/api/careers/dream-readiness`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target_role: 'AI/ML Engineer',
        existing_skills: ['Python', 'FastAPI', 'PyTorch', 'SQL'],
        projects_count: 2,
        certifications: ['TensorFlow Developer Certificate'],
      }),
    });
    assert.equal(dreamRes.status, 200);
    const dreamJson = (await dreamRes.json()) as {
      target_role: string;
      current_readiness: number;
      target_readiness: number;
    };
    assert.equal(dreamJson.target_role, 'AI/ML Engineer');
    assert.equal(dreamJson.target_readiness, 90);
    assert.ok(dreamJson.current_readiness > 0);

    // AI Career Coach endpoint
    const coachRes = await fetch(`${baseUrl}/api/coach/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What skills should I learn next?',
        target_role: 'AI/ML Engineer',
        candidate_skills: ['Python', 'PyTorch', 'FastAPI'],
        projects: ['Disaster Prediction System'],
      }),
    });
    assert.equal(coachRes.status, 200);
    const coachJson = (await coachRes.json()) as {
      answer: string;
      action_items: string[];
      mode: string;
    };
    assert.ok(coachJson.answer.length > 20);
    assert.ok(Array.isArray(coachJson.action_items) && coachJson.action_items.length > 0);
    assert.equal(coachJson.mode, 'grounded-local');
  } finally {
    const viteServer = app.locals.vite as { close?: () => Promise<void> } | undefined;
    if (viteServer?.close) {
      await viteServer.close();
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevDev === undefined) delete process.env.DEVELOPMENT_MODE;
    else process.env.DEVELOPMENT_MODE = prevDev;
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevHmr === undefined) delete process.env.DISABLE_HMR;
    else process.env.DISABLE_HMR = prevHmr;
    if (prevFeed === undefined) delete process.env.AUTHORIZED_JOB_FEED_URL;
    else process.env.AUTHORIZED_JOB_FEED_URL = prevFeed;
    if (prevCreds === undefined) delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    else process.env.GOOGLE_APPLICATION_CREDENTIALS = prevCreds;
  }
});

test('DEVELOPMENT_MODE=false recovers gracefully on core career routes without Firebase Auth and enforces CORS headers', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevDev = process.env.DEVELOPMENT_MODE;
  process.env.NODE_ENV = 'production';
  process.env.DEVELOPMENT_MODE = 'false';

  const app = await createAppServer();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const cfgRes = await fetch(`${baseUrl}/firebase-applet-config.json`);
    assert.equal(cfgRes.status, 200);
    const cfgJson = (await cfgRes.json()) as { projectId?: string };
    assert.ok(cfgJson.projectId);

    for (const [method, endpoint] of [
      ['GET', '/api/users/me'],
      ['PUT', '/api/users/me'],
    ]) {
      const res = await fetch(`${baseUrl}${endpoint}`, { method });
      assert.equal(res.status, 401, `${method} ${endpoint} should require Bearer token when DEVELOPMENT_MODE=false`);
      const bodyText = await res.text();
      assert.ok(!bodyText.includes('Invalid or expired Firebase ID token'));
    }

    // Core Career Coach workflows MUST NOT hard-fail without Firebase Auth even when DEVELOPMENT_MODE=false
    const coreCalls: Array<[string, string, unknown?]> = [
      ['POST', '/api/analysis/run', { resume_id: 'res_local_1', raw_text: 'Ananya Sharma B.Tech Computer Science Python FastAPI Docker SQL Projects: Built RAG Engine' }],
      ['POST', '/api/analysis/skill-gap', { target_role: 'AI/ML Engineer', existing_skills: ['Python', 'SQL'] }],
      ['POST', '/api/careers/recommend', { technical_skills: { languages: ['Python'] }, projects: [{ title: 'ML App' }] }],
      ['POST', '/api/careers/dream-readiness', { target_role: 'AI/ML Engineer', existing_skills: ['Python'] }],
      ['POST', '/api/jobs/match', { candidate_skills: ['Python', 'FastAPI'] }],
      ['POST', '/api/coach/ask', { question: 'What skills should I learn next?', candidate_skills: ['Python'] }],
      ['GET', '/api/market/intelligence'],
    ];
    for (const [method, endpoint, payload] of coreCalls) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
      assert.equal(res.status, 200, `${method} ${endpoint} should succeed in Local Career Coach Mode without Firebase Auth`);
    }

    // Resume upload MUST NOT hard-fail on invalid or expired Firebase ID tokens
    const pdfBuf = buildCompressedResumePdf([
      'Rohan Verma - Backend Engineer',
      'Skills: Node.js, TypeScript, Express, PostgreSQL',
    ]);
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(pdfBuf)], { type: 'application/pdf' }), 'rohan.pdf');
    form.append('consent_given', 'true');
    const badTokenUpload = await fetch(`${baseUrl}/api/resumes/upload`, {
      method: 'POST',
      headers: { Authorization: 'Bearer invalid.expired.token' },
      body: form,
    });
    assert.equal(badTokenUpload.status, 200);
    const uploadPayload = (await badTokenUpload.json()) as {
      raw_text: string;
      auth_mode: string;
      warning: string | null;
    };
    assert.equal(uploadPayload.auth_mode, 'development');
    assert.ok(uploadPayload.warning);
    assert.ok(!uploadPayload.warning.includes('Invalid or expired Firebase ID token'));
    assert.ok(uploadPayload.raw_text.includes('Rohan Verma - Backend Engineer'));

    for (const studioOrigin of [
      'https://aistudio.google.com',
      'https://ais-dev-kcdkbkd5qlgn4jvpunpsj2-448893359204.asia-southeast1.run.app',
      'https://ai-powered-career-guidance-ten.vercel.app',
    ]) {
      const preflight = await fetch(`${baseUrl}/api/resumes/upload`, {
        method: 'OPTIONS',
        headers: {
          Origin: studioOrigin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Authorization, Content-Type, X-Requested-With, Accept',
        },
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('access-control-allow-origin'), studioOrigin);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
      assert.equal(
        preflight.headers.get('access-control-allow-headers'),
        'Authorization, Content-Type, X-Requested-With, Accept, X-Dev-Mode',
      );

      const postCors = await fetch(`${baseUrl}/api/users/me`, {
        method: 'GET',
        headers: { Origin: studioOrigin },
      });
      assert.equal(postCors.status, 401);
      assert.equal(postCors.headers.get('access-control-allow-origin'), studioOrigin);
      assert.equal(postCors.headers.get('access-control-allow-credentials'), 'true');
    }

    const untrusted = await fetch(`${baseUrl}/api/resumes/upload`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil-untrusted.example' },
    });
    assert.equal(untrusted.status, 204);
    assert.equal(untrusted.headers.get('access-control-allow-origin'), null);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevDev === undefined) delete process.env.DEVELOPMENT_MODE;
    else process.env.DEVELOPMENT_MODE = prevDev;
  }
});

test('Vercel serverless handlers serve /api/health and all /api/* routes cleanly', async () => {
  const healthServer = http.createServer((req, res) => healthHandler(req, res));
  const catchAllServer = http.createServer((req, res) => apiCatchAllHandler(req, res));

  await Promise.all([
    new Promise<void>((resolve) => healthServer.listen(0, '127.0.0.1', () => resolve())),
    new Promise<void>((resolve) => catchAllServer.listen(0, '127.0.0.1', () => resolve())),
  ]);

  try {
    const healthAddr = healthServer.address();
    const catchAllAddr = catchAllServer.address();
    assert.ok(healthAddr && typeof healthAddr === 'object');
    assert.ok(catchAllAddr && typeof catchAllAddr === 'object');

    const healthRes = await fetch(`http://127.0.0.1:${healthAddr.port}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status: string; backend: string };
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.backend, 'node-express');

    const baseCatchAll = `http://127.0.0.1:${catchAllAddr.port}`;
    const gapRes = await fetch(`${baseCatchAll}/api/analysis/skill-gap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_role: 'AI/ML Engineer', existing_skills: ['Python', 'SQL'] }),
    });
    assert.equal(gapRes.status, 200);
    const gapJson = (await gapRes.json()) as { target_role: string; missing_skills: unknown[] };
    assert.equal(gapJson.target_role, 'AI/ML Engineer');
    assert.ok(Array.isArray(gapJson.missing_skills) && gapJson.missing_skills.length > 0);

    const jobsRes = await fetch(`${baseCatchAll}/api/jobs/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate_skills: ['Python', 'FastAPI', 'PyTorch'] }),
    });
    assert.equal(jobsRes.status, 200);
    const jobsJson = (await jobsRes.json()) as { jobs: unknown[] };
    assert.ok(Array.isArray(jobsJson.jobs) && jobsJson.jobs.length > 0);

    const pdfBuf = buildCompressedResumePdf([
      'Kavya Rao - Data Scientist',
      'Skills: Python, SQL, PyTorch, Docker',
    ]);
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(pdfBuf)], { type: 'application/pdf' }), 'kavya.pdf');
    form.append('consent_given', 'true');
    const uploadRes = await fetch(`${baseCatchAll}/api/resumes/upload`, {
      method: 'POST',
      body: form,
    });
    assert.equal(uploadRes.status, 200);
    const uploadJson = (await uploadRes.json()) as { raw_text: string };
    assert.ok(uploadJson.raw_text.includes('Kavya Rao - Data Scientist'));
  } finally {
    await Promise.all([
      new Promise<void>((resolve) => healthServer.close(() => resolve())),
      new Promise<void>((resolve) => catchAllServer.close(() => resolve())),
    ]);
  }
});
