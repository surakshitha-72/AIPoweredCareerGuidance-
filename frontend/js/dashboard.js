import { requireAuth } from './auth.js';
import {
  collection,
  query,
  where,
  limit,
  getDocs,
  OperationType,
  handleFirestoreError,
  checkPythonBackendHealth,
  getApiBaseUrl,
  showToast,
  escapeHtml
} from './firebase-client.js';
import { SAMPLE_JOB_LISTINGS, CAREER_CATALOG } from './sample-data.js';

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
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'Recent';
  }
}

function renderDashboardCharts(latestAnalysis, careerRecs, matchedJobs) {
  const overall = latestAnalysis ? Math.round(latestAnalysis.overallScore || 0) : 0;

  destroyChart('overall');
  charts.overall = new Chart(document.getElementById('chartOverallScore'), {
    type: 'doughnut',
    data: {
      labels: ['Profile Score', 'Remaining'],
      datasets: [{
        data: [overall, Math.max(0, 100 - overall)],
        backgroundColor: ['#2563eb', '#e2e8f0'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: { enabled: true }
      }
    }
  });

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

  destroyChart('params');
  charts.params = new Chart(document.getElementById('chartParameterScores'), {
    type: 'bar',
    data: {
      labels: paramKeys.map((p) => p.label),
      datasets: [{
        label: 'Score / 100',
        data: paramKeys.map((p) => (pScores[p.key]?.available ? pScores[p.key].score : 0)),
        backgroundColor: '#0f172a',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { stepSize: 25 } },
        x: { ticks: { font: { size: 10 } } }
      },
      plugins: { legend: { display: false } }
    }
  });

  const tech = latestAnalysis?.technicalSkills || {};
  const skillBuckets = [
    { label: 'Languages', count: (tech.languages || []).length },
    { label: 'Frameworks', count: (tech.frameworks || []).length },
    { label: 'Databases', count: (tech.databases || []).length },
    { label: 'AI / ML', count: (tech.aiMl || []).length },
    { label: 'Cloud', count: (tech.cloud || []).length },
    { label: 'Tools', count: (tech.tools || []).length }
  ];

  destroyChart('skills');
  charts.skills = new Chart(document.getElementById('chartSkillDistribution'), {
    type: 'polarArea',
    data: {
      labels: skillBuckets.map((s) => s.label),
      datasets: [{
        data: skillBuckets.map((s) => s.count),
        backgroundColor: ['#2563eb', '#4f46e5', '#0f172a', '#0284c7', '#6366f1', '#64748b']
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 11 } } } }
    }
  });

  destroyChart('jobs');
  charts.jobs = new Chart(document.getElementById('chartJobMatches'), {
    type: 'bar',
    data: {
      labels: matchedJobs.slice(0, 6).map((j) => j.title.slice(0, 22)),
      datasets: [{
        label: 'Match %',
        data: matchedJobs.slice(0, 6).map((j) => j.matchPercentage),
        backgroundColor: '#2563eb',
        borderRadius: 4
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      scales: { x: { beginAtZero: true, max: 100 } },
      plugins: { legend: { display: false } }
    }
  });

  const topTracks = (careerRecs?.recommendations || CAREER_CATALOG.slice(0, 5).map((c, idx) => ({
    title: c.title,
    matchPercentage: Math.max(35, 78 - idx * 9)
  }))).slice(0, 5);

  destroyChart('readiness');
  charts.readiness = new Chart(document.getElementById('chartCareerReadiness'), {
    type: 'radar',
    data: {
      labels: topTracks.map((t) => t.title),
      datasets: [{
        label: 'Career Readiness %',
        data: topTracks.map((t) => t.matchPercentage || 0),
        backgroundColor: 'rgba(79, 70, 229, 0.16)',
        borderColor: '#4f46e5',
        pointBackgroundColor: '#4f46e5'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 25 } } },
      plugins: { legend: { display: false } }
    }
  });
}

function computeBasicSkillMatches(latestAnalysis) {
  const tech = latestAnalysis?.technicalSkills || {};
  const candidateSkills = new Set([
    ...(tech.languages || []),
    ...(tech.frameworks || []),
    ...(tech.databases || []),
    ...(tech.aiMl || []),
    ...(tech.cloud || []),
    ...(tech.tools || [])
  ].map((s) => String(s).toLowerCase()));

  return SAMPLE_JOB_LISTINGS.map((job) => {
    const req = job.requiredSkills || [];
    const matched = req.filter((s) => candidateSkills.has(s.toLowerCase()));
    const pct = req.length ? Math.round((matched.length / req.length) * 100) : 0;
    return {
      ...job,
      matchPercentage: candidateSkills.size ? pct : 0,
      matchedSkills: matched
    };
  }).sort((a, b) => b.matchPercentage - a.matchPercentage);
}

requireAuth(async ({ user, db }) => {
  setupApiModal();

  const health = await checkPythonBackendHealth();
  const statusEl = document.getElementById('backend-status-text');
  const noticeEl = document.getElementById('preview-notice');
  if (health.available) {
    if (statusEl) statusEl.textContent = 'Python FastAPI Connected';
  } else {
    if (statusEl) statusEl.textContent = 'Static Preview Mode';
    if (noticeEl) noticeEl.classList.remove('d-none');
  }

  let resumes = [];
  let analyses = [];
  let careerDocs = [];
  let savedJobs = [];

  try {
    const [resSnap, anaSnap, carSnap, jobSnap] = await Promise.all([
      getDocs(query(collection(db, 'resumes'), where('userId', '==', user.uid), limit(20))),
      getDocs(query(collection(db, 'resume_analyses'), where('userId', '==', user.uid), limit(20))),
      getDocs(query(collection(db, 'career_recommendations'), where('userId', '==', user.uid), limit(10))),
      getDocs(query(collection(db, 'saved_jobs'), where('userId', '==', user.uid), limit(30)))
    ]);

    resumes = resSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    analyses = anaSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    careerDocs = carSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    savedJobs = jobSnap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dashboard_collections');
  }

  const latestResume = resumes[0] || null;
  const latestAnalysis = analyses[0] || null;
  const latestCareer = careerDocs[0] || null;

  document.getElementById('kpi-saved-jobs').textContent = String(savedJobs.length);

  if (latestResume) {
    document.getElementById('kpi-resume-status').textContent = latestResume.status.toUpperCase();
    document.getElementById('kpi-resume-file').textContent = latestResume.fileName;
  }

  if (latestAnalysis) {
    const score = Math.round(latestAnalysis.overallScore || 0);
    document.getElementById('kpi-overall-score').textContent = String(score);
    document.getElementById('kpi-score-bar').style.width = `${score}%`;
    document.getElementById('dashboard-status-subtitle').textContent =
      `Latest evaluation completed for ${latestResume?.fileName || 'your resume'} (${formatDate(latestAnalysis.createdAt)}).`;
  } else {
    document.getElementById('empty-dashboard-state').classList.remove('d-none');
    document.getElementById('dashboard-status-subtitle').textContent =
      'No completed resume analysis yet. Upload a PDF or DOCX resume to unlock personalized career scoring.';
  }

  if (latestCareer?.recommendations?.length) {
    const top = latestCareer.recommendations[0];
    document.getElementById('kpi-top-career').textContent = top.title;
    document.getElementById('kpi-top-career-pct').textContent = `${top.matchPercentage}% match`;
  }

  // Strengths & Weaknesses preview
  const swContainer = document.getElementById('dashboard-strengths-weaknesses');
  if (latestAnalysis) {
    const strengths = (latestAnalysis.strengths || []).slice(0, 3);
    const weaknesses = (latestAnalysis.weaknesses || []).slice(0, 3);
    swContainer.innerHTML = `
      <div class="mb-3">
        <div class="fw-semibold text-success mb-1">Key Strengths</div>
        ${strengths.length ? `<ul class="ps-3 mb-0">${strengths.map((s) => `<li>${escapeHtml(s.title || s)}</li>`).join('')}</ul>` : '<div class="text-muted">None highlighted yet.</div>'}
      </div>
      <div>
        <div class="fw-semibold text-warning mb-1">Priority Weaknesses</div>
        ${weaknesses.length ? `<ul class="ps-3 mb-0">${weaknesses.map((w) => `<li><strong>${escapeHtml(w.title || w)}</strong>${w.explanation ? ` — ${escapeHtml(w.explanation)}` : ''}</li>`).join('')}</ul>` : '<div class="text-muted">No critical gaps flagged.</div>'}
      </div>
    `;
  }

  // Career Paths & Skill Gaps preview
  const cgContainer = document.getElementById('dashboard-careers-gaps');
  if (latestCareer?.recommendations?.length || latestAnalysis?.missingSkills?.length) {
    const recs = (latestCareer?.recommendations || []).slice(0, 3);
    const gaps = (latestAnalysis?.missingSkills || []).slice(0, 5);
    cgContainer.innerHTML = `
      <div class="mb-3">
        <div class="fw-semibold text-dark mb-1">Top Recommended Paths</div>
        ${recs.map((r) => `
          <div class="d-flex justify-content-between py-1 border-bottom">
            <span>${escapeHtml(r.title)}</span>
            <span class="font-mono fw-semibold text-primary tabular-nums">${r.matchPercentage}%</span>
          </div>
        `).join('') || '<div class="text-muted">Run career matching to see ranked tracks.</div>'}
      </div>
      <div>
        <div class="fw-semibold text-dark mb-1">High-Priority Missing Skills</div>
        <div class="text-secondary">${gaps.length ? gaps.map((g) => escapeHtml(g)).join(' · ') : 'No missing skills recorded.'}</div>
      </div>
    `;
  }

  // Matched Jobs preview
  const matchedJobs = computeBasicSkillMatches(latestAnalysis);
  const jobsContainer = document.getElementById('dashboard-recommended-jobs');
  jobsContainer.innerHTML = matchedJobs.slice(0, 4).map((job) => `
    <div class="d-flex justify-content-between align-items-start py-2 border-bottom gap-2">
      <div class="min-w-0">
        <div class="fw-semibold text-dark text-truncate">${escapeHtml(job.title)}</div>
        <div class="meta-inline">
          <span>${escapeHtml(job.company)}</span>
          <span class="meta-sep">·</span>
          <span>${escapeHtml(job.platform)}</span>
          <span class="meta-sep">·</span>
          <span>${escapeHtml(job.workMode)}</span>
        </div>
      </div>
      <div class="text-end flex-shrink-0">
        <div class="font-mono fw-semibold text-primary tabular-nums">${job.matchPercentage}%</div>
        <a href="jobs.html" class="small text-decoration-none">Open</a>
      </div>
    </div>
  `).join('');

  // History Table
  const historyBody = document.getElementById('dashboard-history-body');
  if (analyses.length) {
    historyBody.innerHTML = analyses.slice(0, 6).map((ana) => {
      const resDoc = resumes.find((r) => r.resumeId === ana.resumeId);
      return `
        <tr>
          <td class="small text-secondary">${formatDate(ana.createdAt)}</td>
          <td class="small fw-medium">${escapeHtml(resDoc?.fileName || ana.resumeId)}</td>
          <td class="text-end font-mono fw-semibold tabular-nums">${Math.round(ana.overallScore || 0)}/100</td>
          <td class="text-end"><a href="analysis.html?id=${encodeURIComponent(ana.analysisId)}" class="btn btn-outline-clean btn-sm py-1 px-2">View</a></td>
        </tr>
      `;
    }).join('');
  }

  renderDashboardCharts(latestAnalysis, latestCareer, matchedJobs);
});
