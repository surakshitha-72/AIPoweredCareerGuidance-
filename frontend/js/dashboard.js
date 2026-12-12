import { requireAuth } from './auth.js';
import {
  bindNotificationCenter,
  buildTrackedSkillItems,
  computeLocalDreamReadiness,
  extractFlatSkills,
  fetchMarketIntelligence,
  fetchSmartJobs,
  getCareerPrefs,
  initCareerCoachWidget,
  pushNotification,
  saveCareerPrefs,
  SKILL_STAGES,
  toggleCertificationComplete,
  toggleRoadmapMilestone,
  updateTrackedSkill
} from './career-os.js';
import {
  authorizedApiFetch,
  checkBackendHealth,
  escapeHtml,
  generateId,
  getApiBaseUrl,
  listRecordsSafe,
  saveRecordSafe,
  showToast
} from './firebase-client.js';
import { CAREER_CATALOG, SAMPLE_RESUMES } from './sample-data.js';

const charts = {};

function destroyChart(key) {
  if (charts[key]) {
    charts[key].destroy();
    delete charts[key];
  }
}

function setupApiModal() {
  const input = document.getElementById('api-base-url-input');
  const saveBtn = document.getElementById('save-api-url-btn');
  if (input) input.value = getApiBaseUrl();
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const val = (input.value || '').trim().replace(/\/$/, '');
      if (val) {
        localStorage.setItem('career_api_base_url', val);
      } else {
        localStorage.removeItem('career_api_base_url');
      }
      showToast('Backend URL saved. Reloading status...', 'success');
      setTimeout(() => window.location.reload(), 500);
    });
  }
}

function formatDate(ts) {
  if (!ts) return 'Recent';
  try {
    if (typeof ts.seconds === 'number') {
      return new Date(ts.seconds * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'Recent';
  }
}

function renderGauge(pct) {
  const arc = document.getElementById('readiness-ring-arc');
  const pctEl = document.getElementById('kpi-readiness-pct');
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  if (pctEl) pctEl.textContent = `${Math.round(clamped)}%`;
  if (arc) {
    const circumference = 314.16;
    arc.style.strokeDashoffset = String(circumference - (clamped / 100) * circumference);
  }
}

function renderDashboardCharts(latestAnalysis, careerRecs) {
  const pScores = latestAnalysis?.parameterScores || {};
  const paramKeys = [
    { key: 'projects', label: 'Projects (30%)' },
    { key: 'technicalSkills', label: 'Skills (25%)' },
    { key: 'academic', label: 'Academic (15%)' },
    { key: 'experience', label: 'Experience (10%)' },
    { key: 'achievements', label: 'Achieve (10%)' },
    { key: 'certifications', label: 'Certs (5%)' },
    { key: 'participation', label: 'Events (5%)' }
  ];

  const paramCanvas = document.getElementById('chartParameterScores');
  if (paramCanvas) {
    destroyChart('params');
    charts.params = new Chart(paramCanvas, {
      type: 'bar',
      data: {
        labels: paramKeys.map((p) => p.label),
        datasets: [{
          label: 'Score / 100',
          data: paramKeys.map((p) => (pScores[p.key]?.available ? pScores[p.key].score : 0)),
          backgroundColor: 'rgba(59, 130, 246, 0.85)',
          borderColor: '#60a5fa',
          borderWidth: 1,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            grid: { color: 'rgba(148, 163, 184, 0.12)' },
            ticks: { stepSize: 25, color: '#94a3b8' }
          },
          x: {
            grid: { display: false },
            ticks: { color: '#cbd5e1', font: { size: 11 } }
          }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  const radarCanvas = document.getElementById('chartCareerReadiness');
  if (radarCanvas) {
    const topTracks = (careerRecs?.recommendations || CAREER_CATALOG.slice(0, 5).map((c, idx) => ({
      title: c.title,
      matchPercentage: Math.max(35, 78 - idx * 9)
    }))).slice(0, 5);

    destroyChart('readiness');
    charts.readiness = new Chart(radarCanvas, {
      type: 'radar',
      data: {
        labels: topTracks.map((t) => t.title),
        datasets: [{
          label: 'Track Fit %',
          data: topTracks.map((t) => t.matchPercentage || 0),
          backgroundColor: 'rgba(59, 130, 246, 0.20)',
          borderColor: '#60a5fa',
          pointBackgroundColor: '#38bdf8',
          pointBorderColor: '#0f172a'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            beginAtZero: true,
            max: 100,
            grid: { color: 'rgba(148, 163, 184, 0.14)' },
            angleLines: { color: 'rgba(148, 163, 184, 0.14)' },
            pointLabels: { color: '#cbd5e1', font: { size: 11 } },
            ticks: { stepSize: 25, color: '#94a3b8', backdropColor: 'transparent' }
          }
        },
        plugins: { legend: { display: false } }
      }
    });
  }
}

async function seedDemoProfile({ user, db, health }) {
  const sample = SAMPLE_RESUMES[0];
  const resumeId = generateId('res');
  const analysisId = generateId('ana');

  await saveRecordSafe(db, 'resumes', resumeId, {
    resumeId,
    userId: user.uid,
    fileName: sample.fileName,
    fileType: 'pdf',
    fileSizeBytes: sample.rawText.length * 2,
    extractionMethod: 'pymupdf',
    rawText: sample.rawText,
    missingSections: [],
    consentGiven: true,
    status: 'analyzed'
  });

  if (health?.available) {
    try {
      const apiResp = await authorizedApiFetch('/api/analysis/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_id: resumeId, raw_text: sample.rawText })
      });
      await saveRecordSafe(db, 'resume_analyses', analysisId, {
        analysisId,
        userId: user.uid,
        resumeId,
        overallScore: apiResp.overall_score,
        parameterScores: apiResp.parameter_scores,
        candidateProfile: apiResp.candidate_profile || {},
        academicProfile: apiResp.academic_profile || {},
        technicalSkills: apiResp.technical_skills || {},
        projects: apiResp.projects || [],
        participation: apiResp.participation || [],
        achievements: apiResp.achievements || [],
        certifications: apiResp.certifications || [],
        experience: apiResp.experience || [],
        strengths: apiResp.strengths || [],
        weaknesses: apiResp.weaknesses || [],
        missingSkills: apiResp.missing_skills || [],
        improvementSuggestions: apiResp.improvement_suggestions || []
      });
      const recId = generateId('rec');
      await saveRecordSafe(db, 'career_recommendations', recId, {
        recommendationId: recId,
        userId: user.uid,
        analysisId,
        targetCareer: apiResp.recommended_career_paths?.[0]?.title || 'AI/ML Engineer',
        recommendations: apiResp.recommended_career_paths || []
      });
      return;
    } catch {
      // fall through to clean local profile build below
    }
  }

  await saveRecordSafe(db, 'resume_analyses', analysisId, {
    analysisId,
    userId: user.uid,
    resumeId,
    overallScore: 84.5,
    parameterScores: {
      projects: { available: true, score: 90, confidence: 0.9, evidence: '3 applied ML & web projects verified.' },
      technicalSkills: { available: true, score: 88, confidence: 0.92, evidence: '15 skills across Python, PyTorch, FastAPI, Docker, SQL.' },
      academic: { available: true, score: 87, confidence: 0.9, evidence: 'B.Tech CSE (AI & ML), CGPA 8.74 / 10.0' },
      experience: { available: true, score: 78, confidence: 0.85, evidence: 'Machine Learning Intern, Veridian Analytics' },
      achievements: { available: true, score: 85, confidence: 0.85, evidence: 'Smart India Hackathon Finalist' },
      certifications: { available: true, score: 88, confidence: 0.9, evidence: 'Google Cloud Associate Cloud Engineer' },
      participation: { available: true, score: 80, confidence: 0.8, evidence: 'Google Developer Student Club' }
    },
    candidateProfile: { name: 'Ananya Sharma', skillsCount: 15 },
    academicProfile: { cgpaOrPercentage: '8.74 / 10.0', qualification: 'B.Tech in Computer Science and Engineering (AI & ML)' },
    technicalSkills: {
      languages: ['Python', 'SQL', 'Java', 'JavaScript'],
      frameworks: ['FastAPI', 'Scikit-learn', 'PyTorch', 'Pandas', 'NumPy', 'Bootstrap'],
      databases: ['PostgreSQL', 'Firebase Firestore', 'MongoDB'],
      aiMl: ['Machine Learning', 'Deep Learning', 'NLP', 'Sentence-Transformers', 'SHAP'],
      cloud: ['Docker', 'Google Cloud Run', 'Git', 'GitHub Actions'],
      tools: ['Git', 'PyMuPDF', 'FAISS']
    },
    projects: [
      { title: 'Clinical Readmission Risk Predictor', technologies: ['Python', 'Scikit-learn', 'FastAPI', 'Docker'], outcomesAndImpact: 'Reduced false-negative rate by 18% using SHAP attribution.' },
      { title: 'Multilingual Document Q&A Engine', technologies: ['Python', 'Sentence-Transformers', 'FAISS'], outcomesAndImpact: 'Sub-second cosine retrieval across 300+ PDFs.' },
      { title: 'Campus Placement Tracker Portal', technologies: ['JavaScript', 'Bootstrap', 'Firebase Auth', 'Firestore'], outcomesAndImpact: 'Tracked interview statuses for 180 students.' }
    ],
    certifications: ['Google Cloud Associate Cloud Engineer (2025)', 'DeepLearning.AI Machine Learning Specialization (2024)'],
    experience: ['Machine Learning Intern, Veridian Analytics (May 2025 - Jul 2025)'],
    achievements: ['Finalist, Smart India Hackathon Regional Round (2024)'],
    strengths: [{ title: 'Strong Python + ML + Cloud Foundation', evidence: 'FastAPI, PyTorch, Docker, FAISS' }],
    weaknesses: [{ title: 'Kubernetes & MLOps Monitoring Gap', explanation: 'Add Kubernetes orchestration and live model drift telemetry.' }],
    missingSkills: ['Kubernetes', 'MLOps', 'Generative AI', 'LangChain']
  });
}

requireAuth(async ({ user, db, health: initialHealth }) => {
  setupApiModal();
  bindNotificationCenter(user.uid);

  const health = initialHealth || (await checkBackendHealth());
  const statusEl = document.getElementById('backend-status-text');
  const noticeEl = document.getElementById('preview-notice');
  if (health.available) {
    if (statusEl) {
      statusEl.textContent = health.data?.development_mode ? 'Dev Mode · AI Ready' : 'Node.js API Connected';
    }
  } else {
    if (statusEl) statusEl.textContent = 'Local Career OS Mode';
    if (noticeEl) noticeEl.classList.remove('d-none');
  }

  let [resumes, analyses, careerDocs] = await Promise.all([
    listRecordsSafe(db, 'resumes', user.uid, 20),
    listRecordsSafe(db, 'resume_analyses', user.uid, 20),
    listRecordsSafe(db, 'career_recommendations', user.uid, 10)
  ]);

  let latestResume = resumes[0] || null;
  let latestAnalysis = analyses[0] || null;
  let latestCareer = careerDocs[0] || null;

  const handleLoadDemo = async () => {
    showToast('Loading sample AI Engineering profile & recalculating matches...', 'info');
    await seedDemoProfile({ user, db, health });
    window.location.reload();
  };
  document.getElementById('load-demo-profile-btn')?.addEventListener('click', handleLoadDemo);
  document.getElementById('empty-load-demo-btn')?.addEventListener('click', handleLoadDemo);

  const dreamSelect = document.getElementById('dream-job-select');
  const prefs = getCareerPrefs(user.uid);
  const roleChoices = [
    ...CAREER_CATALOG.map((c) => c.title)
  ];
  dreamSelect.innerHTML = roleChoices
    .map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r === 'AI/ML Engineer' ? 'AI / ML Engineer' : r)}</option>`)
    .join('');
  dreamSelect.value = roleChoices.includes(prefs.dreamRole)
    ? prefs.dreamRole
    : (latestCareer?.targetCareer && roleChoices.includes(latestCareer.targetCareer) ? latestCareer.targetCareer : 'AI/ML Engineer');

  let marketSnapshot = await fetchMarketIntelligence(health, false);
  let matchedJobs = [];

  async function refreshAllDynamicWidgets(triggerAlerts = false) {
    const activePrefs = getCareerPrefs(user.uid);
    const dreamRole = dreamSelect.value || activePrefs.dreamRole || 'AI/ML Engineer';
    const readiness = computeLocalDreamReadiness(user.uid, latestAnalysis, dreamRole);

    // Header KPIs
    document.getElementById('kpi-dream-role-label').textContent = readiness.target_role;
    document.getElementById('kpi-resume-file').textContent = latestResume ? latestResume.fileName : 'Upload resume or load sample profile';
    document.getElementById('kpi-overall-score').textContent = latestAnalysis
      ? `${Math.round(latestAnalysis.overallScore || 0)} / 100`
      : '-- / 100';
    document.getElementById('kpi-interview-score').textContent = `${Math.round(readiness.interview_readiness_score)}%`;
    renderGauge(readiness.current_readiness);

    // Check eligibility milestone alert
    if (triggerAlerts && readiness.current_readiness >= 80) {
      pushNotification(user.uid, {
        type: 'eligibility',
        title: `Target Readiness Crossed ${Math.round(readiness.current_readiness)}%`,
        message: `You have reached >=80% readiness for ${readiness.target_role}!`
      });
    }

    // Widget 2: Dream Job Tracker
    const dreamBody = document.getElementById('dream-job-tracker-body');
    const readinessPctRounded = Math.max(0, Math.min(100, Math.round(readiness.current_readiness)));
    const dreamDialColor = readinessPctRounded >= 80 ? '#22c55e' : '#3b82f6';
    dreamBody.innerHTML = `
      <div class="row g-3 align-items-center mb-3">
        <div class="col-md-7">
          <div class="d-flex align-items-center gap-3 mb-2">
            <div class="conic-dial" style="--dial-pct: ${readinessPctRounded}; --dial-color: ${dreamDialColor};">
              <span class="conic-dial-value">${readinessPctRounded}%</span>
            </div>
            <div class="flex-grow-1 min-w-0">
              <div class="d-flex justify-content-between align-items-baseline mb-1">
                <span class="fw-semibold text-bright">Current Readiness vs Target (${readiness.target_readiness}%)</span>
                <span class="font-mono fw-bold text-primary tabular-nums">${readiness.current_readiness}% / ${readiness.target_readiness}%</span>
              </div>
              <div class="metric-track mb-1">
                <div class="metric-fill ${readiness.current_readiness >= 80 ? 'success' : ''}" style="width: ${readiness.current_readiness}%;"></div>
              </div>
              <div class="text-secondary" style="font-size: 0.88rem;">
                ${readiness.readiness_gap > 0
                  ? `<strong class="text-bright tabular-nums">${readiness.readiness_gap}% gap remaining</strong> — complete missing skills &amp; flagship projects below.`
                  : 'Target readiness benchmark achieved! Prioritize direct applications &amp; mock interviews.'}
              </div>
            </div>
          </div>
        </div>
        <div class="col-md-5 border-start ps-md-3" style="border-color: var(--border-hairline) !important;">
          <div class="mb-2">
            <div class="small fw-semibold text-success mb-1">Completed Skills (${readiness.completed_skills.length})</div>
            <div class="skill-chip-group">
              ${readiness.completed_skills.length
                ? readiness.completed_skills.slice(0, 4).map((s) => `<span class="skill-chip skill-chip-matched">&#10003; ${escapeHtml(s)}</span>`).join('')
                : '<span class="text-secondary small">Start tracking below</span>'}
            </div>
          </div>
          <div>
            <div class="small fw-semibold text-warning mb-1">Remaining Skills (${readiness.remaining_skills.length})</div>
            <div class="skill-chip-group">
              ${readiness.remaining_skills.length
                ? readiness.remaining_skills.slice(0, 4).map((s) => `<span class="skill-chip skill-chip-gap">&#10007; ${escapeHtml(s)}</span>`).join('')
                : '<span class="skill-chip skill-chip-matched">&#10003; Core skills covered</span>'}
            </div>
          </div>
        </div>
      </div>
      <div class="row g-3 pt-3 border-top" style="border-color: var(--border-hairline) !important;">
        <div class="col-md-6">
          <div class="fw-semibold text-bright mb-1" style="font-size: 0.92rem;">Required Portfolio Projects</div>
          <ul class="ps-3 mb-0 text-secondary" style="font-size: 0.9rem;">
            ${readiness.required_projects.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
          </ul>
        </div>
        <div class="col-md-6">
          <div class="fw-semibold text-bright mb-1" style="font-size: 0.92rem;">Recommended Certifications</div>
          <ul class="ps-3 mb-0 text-secondary" style="font-size: 0.9rem;">
            ${readiness.required_certifications.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;

    // Widget 5: Recommended Jobs (40/40/10/10)
    matchedJobs = await fetchSmartJobs(latestAnalysis, user.uid, health);
    const eligibleCount = matchedJobs.filter((j) => j.overallFitScore >= 80).length;
    const upgradeCount = matchedJobs.filter((j) => j.overallFitScore >= 50 && j.overallFitScore < 80).length;
    const longTermCount = matchedJobs.filter((j) => j.overallFitScore < 50).length;

    document.getElementById('dashboard-job-tier-counts').innerHTML = `
      <span class="text-success fw-semibold tabular-nums">Eligible Now (&ge;80%): ${eligibleCount}</span>
      <span class="meta-sep">·</span>
      <span class="text-primary fw-semibold tabular-nums">Needs Skill Upgrade (50–79%): ${upgradeCount}</span>
      <span class="meta-sep">·</span>
      <span class="tabular-nums">Long Term (&lt;50%): ${longTermCount}</span>
    `;

    document.getElementById('dashboard-recommended-jobs').innerHTML = matchedJobs.slice(0, 4).map((job) => {
      const tierClass =
        job.category === 'eligible_now'
          ? 'text-success'
          : job.category === 'needs_skill_upgrade'
            ? 'text-primary'
            : 'text-secondary';
      return `
        <div class="bento-subpanel">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <div>
              <div class="fw-bold text-bright" style="font-size: 1.04rem;">${escapeHtml(job.title)}</div>
              <div class="meta-inline">
                <span>${escapeHtml(job.company)}</span>
                <span class="meta-sep">·</span>
                <span>${escapeHtml(job.platform)}</span>
                <span class="meta-sep">·</span>
                <span>${escapeHtml(job.workMode)}</span>
              </div>
            </div>
            <div class="text-end flex-shrink-0">
              <div class="font-mono fw-bold ${tierClass} tabular-nums" style="font-size: 1.2rem;">${Math.round(job.overallFitScore)}% Match</div>
              <div class="${tierClass} fw-semibold" style="font-size: 0.82rem;">${escapeHtml(job.categoryLabel)}</div>
            </div>
          </div>
          <div class="meta-inline mb-2">
            <span>Skills: <strong class="font-mono text-bright tabular-nums">${Math.round(job.skillMatchScore)}%</strong></span>
            <span class="meta-sep">·</span>
            <span>Projects: <strong class="font-mono text-bright tabular-nums">${Math.round(job.projectRelevanceScore)}%</strong></span>
            <span class="meta-sep">·</span>
            <span>Certs: <strong class="font-mono text-bright tabular-nums">${Math.round(job.certificationScore)}%</strong></span>
          </div>
          <div class="skill-chip-group mb-1">
            ${job.matchedSkills.slice(0, 3).map((s) => `<span class="skill-chip skill-chip-matched">&#10003; ${escapeHtml(s)}</span>`).join('')}
            ${job.missingSkills.slice(0, 2).map((s) => `<span class="skill-chip skill-chip-danger">&#10007; ${escapeHtml(s)}</span>`).join('')}
          </div>
          ${job.matchedProjects.length ? `<div class="text-success small mt-1">&#10003; Matched Projects: ${job.matchedProjects.slice(0, 2).map(escapeHtml).join(' · ')}</div>` : ''}
        </div>
      `;
    }).join('');

    // Widget 3: Skill Gap Analyzer
    const flatSkills = extractFlatSkills(latestAnalysis);
    const gapContainer = document.getElementById('dashboard-skill-gaps');
    const careerObj = CAREER_CATALOG.find((c) => c.title === readiness.target_role) || CAREER_CATALOG[0];
    const missingForDream = readiness.remaining_skills.slice(0, 4);
    gapContainer.innerHTML = missingForDream.length
      ? missingForDream.map((skill, idx) => {
          const trendItem = (marketSnapshot.trending_skills || []).find(
            (t) => t.skill.toLowerCase() === skill.toLowerCase()
          );
          const priority = idx === 0 ? 'Very High Priority' : 'High Priority';
          const estTime = trendItem?.learning_time || (idx === 0 ? '3 Weeks' : '2 Weeks');
          const demand = trendItem?.market_demand || 'High Market Demand';
          return `
            <div class="d-flex justify-content-between align-items-center py-2 border-bottom gap-2" style="border-color: var(--border-hairline) !important;">
              <div>
                <div class="fw-semibold text-bright">${escapeHtml(skill)}</div>
                <div class="meta-inline">
                  <span class="text-danger fw-semibold">${priority}</span>
                  <span class="meta-sep">·</span>
                  <span>${escapeHtml(demand)}</span>
                </div>
              </div>
              <div class="font-mono fw-semibold text-primary text-end tabular-nums">${escapeHtml(estTime)}</div>
            </div>
          `;
        }).join('')
      : `<div class="text-success fw-semibold py-2">All core skills for ${escapeHtml(careerObj.title)} are covered! Focus on trending differentiators.</div>`;

    // Widget 6: Learning Progress (Interactive 5-stage Skills Tracker)
    const trackedItems = buildTrackedSkillItems(user.uid, latestAnalysis, readiness.target_role);
    const trackerContainer = document.getElementById('dashboard-skills-tracker');
    trackerContainer.innerHTML = trackedItems.slice(0, 6).map((item) => `
      <div class="bento-subpanel">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div>
            <span class="fw-bold text-bright">${escapeHtml(item.skill)}</span>
            <span class="text-secondary ms-2" style="font-size: 0.85rem;">${escapeHtml(item.stage)}</span>
          </div>
          <span class="font-mono fw-bold text-primary tabular-nums">${item.pct}%</span>
        </div>
        <div class="metric-track mb-2">
          <div class="metric-fill ${item.pct >= 90 ? 'success' : ''}" style="width: ${item.pct}%;"></div>
        </div>
        <div class="skill-stage-group" role="group" aria-label="Skill stage for ${escapeHtml(item.skill)}">
          ${SKILL_STAGES.map((st) => `
            <button
              type="button"
              class="skill-stage-btn ${item.pct === st.pct ? 'active' : ''}"
              data-skill-name="${escapeHtml(item.skill)}"
              data-skill-pct="${st.pct}"
              data-skill-stage="${st.label}"
            >${st.label}</button>
          `).join('')}
        </div>
      </div>
    `).join('');

    trackerContainer.querySelectorAll('[data-skill-name]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sName = btn.getAttribute('data-skill-name');
        const pct = Number(btn.getAttribute('data-skill-pct'));
        const stLabel = btn.getAttribute('data-skill-stage');
        updateTrackedSkill(user.uid, sName, pct, stLabel);
        showToast(`${sName} updated to ${stLabel} (${pct}%).`, 'success');
        await refreshAllDynamicWidgets(true);
      });
    });

    // Widget 7: Certification Progress
    const certContainer = document.getElementById('dashboard-cert-progress');
    const certPool = Array.from(new Set([...readiness.required_certifications, ...(latestAnalysis?.certifications || [])]));
    const completedCertSet = new Set(readiness.completed_certs.map((c) => c.toLowerCase()));
    certContainer.innerHTML = certPool.slice(0, 4).map((cert, idx) => {
      const done = completedCertSet.has(cert.toLowerCase());
      return `
        <label class="bento-subpanel d-flex align-items-start gap-2 py-2 px-3" style="cursor: pointer;">
          <input type="checkbox" class="form-check-input mt-1" data-cert-toggle="${escapeHtml(cert)}" id="cert-chk-${idx}" ${done ? 'checked' : ''} />
          <span class="${done ? 'text-decoration-line-through text-secondary' : 'text-bright fw-medium'}" style="font-size: 0.92rem;">${escapeHtml(cert)}</span>
        </label>
      `;
    }).join('');
    certContainer.querySelectorAll('[data-cert-toggle]').forEach((chk) => {
      chk.addEventListener('change', async () => {
        const cName = chk.getAttribute('data-cert-toggle');
        toggleCertificationComplete(user.uid, cName);
        await refreshAllDynamicWidgets(true);
      });
    });

    // Widget 8: Weekly Goals
    const goalsList = [
      { id: 'w1', title: `Complete core module in ${readiness.remaining_skills[0] || careerObj.requiredSkills[0]}` },
      { id: 'w2', title: `Ship quantified metrics on flagship project` },
      { id: 'w3', title: `Advance 2 tracked skills to Project Applied (75%+)` },
      { id: 'w4', title: `Run AI Coach mock interview & apply to top Eligible Now role` }
    ];
    const doneMilestones = new Set(activePrefs.completedMilestones || []);
    const doneGoalCount = goalsList.filter((g) => doneMilestones.has(g.id)).length;
    document.getElementById('weekly-goals-summary').textContent = `${doneGoalCount}/${goalsList.length}`;
    const goalsContainer = document.getElementById('dashboard-weekly-goals');
    goalsContainer.innerHTML = goalsList.map((g) => {
      const checked = doneMilestones.has(g.id);
      return `
        <label class="bento-subpanel d-flex align-items-start gap-2 py-2 px-3" style="cursor: pointer;">
          <input type="checkbox" class="form-check-input mt-1" data-goal-toggle="${g.id}" data-goal-title="${escapeHtml(g.title)}" ${checked ? 'checked' : ''} />
          <span class="${checked ? 'text-decoration-line-through text-secondary' : 'text-bright'}" style="font-size: 0.92rem;">${escapeHtml(g.title)}</span>
        </label>
      `;
    }).join('');
    goalsContainer.querySelectorAll('[data-goal-toggle]').forEach((chk) => {
      chk.addEventListener('change', async () => {
        const id = chk.getAttribute('data-goal-toggle');
        const title = chk.getAttribute('data-goal-title');
        toggleRoadmapMilestone(user.uid, id, title);
        await refreshAllDynamicWidgets(true);
      });
    });

    // Widget 4: Trending Market Skills
    const trendBox = document.getElementById('dashboard-trending-skills');
    trendBox.innerHTML = (marketSnapshot.trending_skills || []).slice(0, 6).map((t) => {
      const owned = flatSkills.some((s) => s.toLowerCase() === t.skill.toLowerCase());
      return `
        <div class="d-flex justify-content-between align-items-center py-2 border-bottom gap-2" style="border-color: var(--border-hairline) !important;">
          <div>
            <div class="fw-semibold text-bright">${escapeHtml(t.skill)} ${owned ? '<span class="text-success" style="font-size: 0.84rem;">(Verified)</span>' : ''}</div>
            <div class="meta-inline">
              <span>${escapeHtml(t.category)}</span>
              <span class="meta-sep">·</span>
              <span class="tabular-nums">${t.open_roles_count.toLocaleString()} roles</span>
              <span class="meta-sep">·</span>
              <span>${escapeHtml(t.learning_time)}</span>
            </div>
          </div>
          <div class="text-end flex-shrink-0">
            <div class="font-mono fw-bold text-primary tabular-nums">${escapeHtml(t.growth_rate)}</div>
            <div class="text-secondary tabular-nums" style="font-size: 0.8rem;">Demand ${t.demand_score}/100</div>
          </div>
        </div>
      `;
    }).join('');

    // Widget 9: Market Demand Heatmap
    const heatmapSkills = marketSnapshot.heatmap_skills || [];
    const heatmapRows = marketSnapshot.demand_heatmap || [];
    const heatmapTable = document.getElementById('dashboard-heatmap-table');
    if (heatmapTable) {
      heatmapTable.innerHTML = `
        <thead>
          <tr>
            <th>Target Track</th>
            ${heatmapSkills.map((sk) => `<th>${escapeHtml(sk)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${heatmapRows.map((row) => `
            <tr>
              <td class="heatmap-role-cell">${escapeHtml(row.role)}</td>
              ${heatmapSkills.map((sk) => {
                const val = row.scores?.[sk] ?? 50;
                const cls = val >= 90 ? 'heat-tier-very-high' : val >= 78 ? 'heat-tier-high' : val >= 62 ? 'heat-tier-mid' : 'heat-tier-low';
                return `<td class="heatmap-score-cell ${cls}">${val}</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      `;
    }
    const platformVelocity = document.getElementById('dashboard-platform-velocity');
    if (platformVelocity) {
      platformVelocity.innerHTML = (marketSnapshot.platform_metrics || [])
        .map((p) => `<span><strong>${escapeHtml(p.platform)}:</strong> ${p.active_roles.toLocaleString()} (${escapeHtml(p.velocity)})</span>`)
        .join('<span class="meta-sep">·</span>');
    }
  }

  // Initial population
  if (latestAnalysis) {
    document.getElementById('dashboard-status-subtitle').textContent =
      `Resume verified (${latestResume?.fileName || 'active profile'}) · Evaluated ${formatDate(latestAnalysis.createdAt)} · Career OS live.`;
  } else {
    document.getElementById('empty-dashboard-state').classList.remove('d-none');
    document.getElementById('dashboard-status-subtitle').textContent =
      'Upload a PDF or DOCX resume, or load our sample AI profile to activate personalized job ranking and Gemini coaching.';
  }

  const historyBody = document.getElementById('dashboard-history-body');
  if (analyses.length && historyBody) {
    historyBody.innerHTML = analyses.slice(0, 5).map((ana) => {
      const resDoc = resumes.find((r) => r.resumeId === ana.resumeId);
      return `
        <tr>
          <td class="text-secondary">${formatDate(ana.createdAt)}</td>
          <td class="fw-medium">${escapeHtml(resDoc?.fileName || ana.resumeId)}</td>
          <td class="text-end font-mono fw-semibold tabular-nums">${Math.round(ana.overallScore || 0)}/100</td>
          <td class="text-end"><a href="analysis.html?id=${encodeURIComponent(ana.analysisId)}" class="btn btn-outline-clean btn-sm py-1 px-2">View</a></td>
        </tr>
      `;
    }).join('');
  }

  dreamSelect.addEventListener('change', async () => {
    saveCareerPrefs(user.uid, { dreamRole: dreamSelect.value });
    pushNotification(user.uid, {
      type: 'dream_role',
      title: `Dream Job Target Updated: ${dreamSelect.value}`,
      message: `Skill gap analyzer, readiness score, and 90-day roadmap recalibrated for ${dreamSelect.value}.`
    });
    await refreshAllDynamicWidgets(true);
  });

  document.getElementById('refresh-market-btn')?.addEventListener('click', async () => {
    marketSnapshot = await fetchMarketIntelligence(health, true);
    const alert = marketSnapshot.market_alerts?.[0];
    if (alert) {
      pushNotification(user.uid, {
        type: 'trending',
        title: alert.title,
        message: alert.message
      });
    }
    await refreshAllDynamicWidgets(false);
    showToast('Live market demand heatmap & trending skills refreshed.', 'success');
  });

  await refreshAllDynamicWidgets(false);
  renderDashboardCharts(latestAnalysis, latestCareer);
  initCareerCoachWidget({ uid: user.uid, latestAnalysis, health });
});
