import { requireAuth } from './auth.js';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  OperationType,
  handleFirestoreError,
  checkPythonBackendHealth,
  authorizedApiFetch,
  generateId,
  showToast,
  escapeHtml
} from './firebase-client.js';
import { SAMPLE_JOB_LISTINGS } from './sample-data.js';

function scoreJobAgainstCandidate(job, latestAnalysis) {
  const tech = latestAnalysis?.technicalSkills || {};
  const candidateSkills = new Set([
    ...(tech.languages || []),
    ...(tech.frameworks || []),
    ...(tech.databases || []),
    ...(tech.aiMl || []),
    ...(tech.cloud || []),
    ...(tech.tools || [])
  ].map((s) => String(s).toLowerCase()));

  const req = job.requiredSkills || [];
  const matched = req.filter((s) => candidateSkills.has(s.toLowerCase()));
  const missing = req.filter((s) => !candidateSkills.has(s.toLowerCase()));

  const skillRatio = req.length ? matched.length / req.length : 0;
  const projectBonus = (latestAnalysis?.projects || []).length >= 2 ? 0.1 : 0;
  const expBonus = (latestAnalysis?.experience || []).length > 0 ? 0.06 : 0;

  let cgpaNote = '';
  if (job.minCgpa && latestAnalysis?.academicProfile?.cgpaOrPercentage) {
    const numMatch = String(latestAnalysis.academicProfile.cgpaOrPercentage).match(/([0-9]+(?:\.[0-9]+)?)/);
    if (numMatch) {
      const val = parseFloat(numMatch[1]);
      if (val <= 10 && val >= job.minCgpa) {
        cgpaNote = `Meets ${job.minCgpa}+ CGPA preference (${val}).`;
      } else if (val <= 10 && val < job.minCgpa) {
        cgpaNote = `Listed CGPA preference is ${job.minCgpa}+ (yours: ${val}).`;
      }
    }
  }

  const rawPct = candidateSkills.size
    ? Math.min(98, Math.round((skillRatio * 0.84 + projectBonus + expBonus) * 100))
    : 0;

  const reasons = [];
  if (matched.length) reasons.push(`Matches ${matched.length}/${req.length} required skills (${matched.join(', ')})`);
  if (projectBonus) reasons.push('Supported by applied project portfolio');
  if (expBonus) reasons.push('Reinforced by internship/work experience');
  if (cgpaNote) reasons.push(cgpaNote);

  return {
    ...job,
    matchPercentage: rawPct,
    whyMatches: reasons.length ? reasons.join(' · ') : 'Upload and analyze your resume to compute personalized match rationale.',
    missingRequirements: missing
  };
}

requireAuth(async ({ user, db }) => {
  const health = await checkPythonBackendHealth();
  const noticeEl = document.getElementById('jobs-source-notice');
  if (noticeEl) {
    noticeEl.textContent = health.available
      ? 'Python Semantic Matcher Connected'
      : 'Preview Mode · Clearly Labeled Sample Dataset';
  }

  let latestAnalysis = null;
  let latestResume = null;
  let savedJobs = [];

  try {
    const [anaSnap, resSnap, savedSnap] = await Promise.all([
      getDocs(query(collection(db, 'resume_analyses'), where('userId', '==', user.uid), limit(10))),
      getDocs(query(collection(db, 'resumes'), where('userId', '==', user.uid), limit(10))),
      getDocs(query(collection(db, 'saved_jobs'), where('userId', '==', user.uid), limit(30)))
    ]);
    const analyses = anaSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const resumes = resSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    latestAnalysis = analyses[0] || null;
    latestResume = resumes[0] || null;
    savedJobs = savedSnap.docs.map((d) => d.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'jobs_load');
  }

  let allJobs = [];
  if (health.available) {
    try {
      const apiRes = await authorizedApiFetch('/api/jobs/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis_id: latestAnalysis?.analysisId || null })
      });
      allJobs = (apiRes.jobs || []).map((j) => ({
        jobId: j.job_id,
        title: j.title,
        company: j.company,
        platform: j.platform,
        location: j.location,
        workMode: j.work_mode,
        jobType: j.job_type,
        experienceLevel: j.experience_level,
        requiredSkills: j.required_skills || [],
        salary: j.salary,
        description: j.description,
        applyUrl: j.apply_url,
        sourceType: j.source_type,
        matchPercentage: j.match_percentage,
        whyMatches: j.why_matches,
        missingRequirements: j.missing_requirements || []
      }));
    } catch {
      allJobs = SAMPLE_JOB_LISTINGS.map((j) => scoreJobAgainstCandidate(j, latestAnalysis));
    }
  } else {
    allJobs = SAMPLE_JOB_LISTINGS.map((j) => scoreJobAgainstCandidate(j, latestAnalysis));
  }

  allJobs.sort((a, b) => b.matchPercentage - a.matchPercentage);

  const filterRole = document.getElementById('filter-role');
  const filterCompany = document.getElementById('filter-company');
  const filterLocation = document.getElementById('filter-location');
  const filterWorkMode = document.getElementById('filter-workmode');
  const filterJobType = document.getElementById('filter-jobtype');
  const filterExp = document.getElementById('filter-experience');
  const filterMinMatch = document.getElementById('filter-minmatch');
  const filterMinMatchVal = document.getElementById('filter-minmatch-val');

  const applyModalEl = document.getElementById('applyModal');
  const applyModal = new bootstrap.Modal(applyModalEl);
  let activeJobForApply = null;

  function renderSavedJobs() {
    const panel = document.getElementById('saved-jobs-panel');
    if (!savedJobs.length) {
      panel.innerHTML = '<div class="text-secondary">No saved or opened jobs yet.</div>';
      return;
    }
    panel.innerHTML = savedJobs.map((sj) => `
      <div class="border rounded p-2">
        <div class="fw-semibold text-dark">${escapeHtml(sj.title)}</div>
        <div class="meta-inline mb-1">
          <span>${escapeHtml(sj.company)}</span>
          <span class="meta-sep">·</span>
          <span>${sj.matchPercentage}%</span>
        </div>
        <div class="d-flex justify-content-between align-items-center">
          <span class="text-primary small">${sj.applicationStatus === 'application_page_opened' ? 'Application Page Opened' : 'Saved'}</span>
          <button type="button" data-remove-saved="${escapeHtml(sj.savedJobId)}" class="btn btn-link btn-sm p-0 text-danger text-decoration-none">Remove</button>
        </div>
      </div>
    `).join('');

    panel.querySelectorAll('[data-remove-saved]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-remove-saved');
        await deleteDoc(doc(db, 'saved_jobs', id));
        savedJobs = savedJobs.filter((x) => x.savedJobId !== id);
        renderSavedJobs();
        showToast('Removed from saved jobs.', 'info');
      });
    });
  }

  async function saveJobRecord(job, status = 'saved') {
    const existing = savedJobs.find((s) => s.jobId === job.jobId);
    if (existing) {
      await updateDoc(doc(db, 'saved_jobs', existing.savedJobId), {
        applicationStatus: status,
        matchPercentage: job.matchPercentage,
        updatedAt: serverTimestamp()
      });
      existing.applicationStatus = status;
      renderSavedJobs();
      return;
    }

    const savedJobId = generateId('sj');
    const record = {
      savedJobId,
      userId: user.uid,
      jobId: job.jobId,
      title: job.title.slice(0, 160),
      company: job.company.slice(0, 120),
      platform: job.platform.slice(0, 60),
      applyUrl: job.applyUrl.slice(0, 512),
      matchPercentage: job.matchPercentage,
      applicationStatus: status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(db, 'saved_jobs', savedJobId), record);
    savedJobs.unshift(record);
    renderSavedJobs();
  }

  function renderJobs() {
    const roleQ = filterRole.value.trim().toLowerCase();
    const compQ = filterCompany.value.trim().toLowerCase();
    const locQ = filterLocation.value.trim().toLowerCase();
    const modeQ = filterWorkMode.value;
    const typeQ = filterJobType.value;
    const expQ = filterExp.value.toLowerCase();
    const minMatch = Number(filterMinMatch.value);
    filterMinMatchVal.textContent = `${minMatch}%`;

    const filtered = allJobs.filter((j) => {
      if (roleQ && !(`${j.title} ${j.description} ${(j.requiredSkills || []).join(' ')}`).toLowerCase().includes(roleQ)) return false;
      if (compQ && !j.company.toLowerCase().includes(compQ)) return false;
      if (locQ && !(`${j.location} ${j.workMode}`).toLowerCase().includes(locQ)) return false;
      if (modeQ && j.workMode !== modeQ) return false;
      if (typeQ && j.jobType !== typeQ) return false;
      if (expQ && !(j.experienceLevel || '').toLowerCase().includes(expQ)) return false;
      if (j.matchPercentage < minMatch) return false;
      return true;
    });

    const listEl = document.getElementById('jobs-list');
    if (!filtered.length) {
      listEl.innerHTML = '<div class="surface-card text-secondary small">No job listings match your current filters.</div>';
      return;
    }

    listEl.innerHTML = filtered.map((job) => `
      <article class="surface-card">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-2 mb-2">
          <div>
            <div class="meta-inline mb-1">
              <span>${escapeHtml(job.platform)}</span>
              <span class="meta-sep">·</span>
              <span>${job.sourceType === 'authorized_api' ? 'Authorized Feed' : 'Sample Demo Listing'}</span>
            </div>
            <h2 class="h5 fw-bold mb-1">${escapeHtml(job.title)}</h2>
            <div class="meta-inline">
              <strong class="text-dark">${escapeHtml(job.company)}</strong>
              <span class="meta-sep">·</span>
              <span>${escapeHtml(job.location)}</span>
              <span class="meta-sep">·</span>
              <span>${escapeHtml(job.workMode)}</span>
              <span class="meta-sep">·</span>
              <span>${escapeHtml(job.jobType)}</span>
              <span class="meta-sep">·</span>
              <span>${escapeHtml(job.experienceLevel || 'Entry Level')}</span>
            </div>
          </div>
          <div class="text-md-end flex-shrink-0">
            <div class="font-mono fs-4 fw-bold text-primary tabular-nums">${job.matchPercentage}%</div>
            <div class="small text-secondary">Profile Match</div>
          </div>
        </div>

        <p class="small text-secondary mb-2">${escapeHtml(job.description)}</p>
        ${job.salary ? `<div class="small mb-2"><strong>Compensation:</strong> ${escapeHtml(job.salary)}</div>` : ''}
        <div class="small mb-2"><strong>Required Skills:</strong> ${(job.requiredSkills || []).map((s) => escapeHtml(s)).join(' · ')}</div>
        <div class="small mb-2 text-success"><strong>Why You Match:</strong> ${escapeHtml(job.whyMatches)}</div>
        ${(job.missingRequirements || []).length ? `<div class="small mb-3 text-warning"><strong>Missing Requirements:</strong> ${job.missingRequirements.map((s) => escapeHtml(s)).join(' · ')}</div>` : '<div class="small mb-3 text-success">All listed core skills covered.</div>'}

        <div class="d-flex flex-wrap gap-2 pt-2 border-top">
          <button type="button" data-apply-job="${escapeHtml(job.jobId)}" class="btn btn-primary-cobalt btn-sm">Apply Now</button>
          <button type="button" data-save-job="${escapeHtml(job.jobId)}" class="btn btn-outline-clean btn-sm">Save Job</button>
        </div>
      </article>
    `).join('');

    listEl.querySelectorAll('[data-save-job]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-save-job');
        const job = allJobs.find((x) => x.jobId === id);
        if (!job) return;
        await saveJobRecord(job, 'saved');
        showToast(`Saved ${job.title}`, 'success');
      });
    });

    listEl.querySelectorAll('[data-apply-job]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-apply-job');
        const job = allJobs.find((x) => x.jobId === id);
        if (!job) return;
        activeJobForApply = job;
        document.getElementById('apply-modal-title').textContent = `Apply: ${job.title} at ${job.company}`;
        document.getElementById('apply-modal-subtitle').textContent =
          `External platform: ${job.platform}. Keep your verified resume ready before completing the application on the official page.`;
        document.getElementById('apply-resume-name').textContent =
          latestResume ? `${latestResume.fileName} (${latestResume.status})` : 'No resume uploaded yet — upload on the Upload page.';
        const link = document.getElementById('open-external-apply-link');
        link.href = job.applyUrl;
        applyModal.show();
      });
    });
  }

  document.getElementById('open-external-apply-link').addEventListener('click', async () => {
    if (!activeJobForApply) return;
    await saveJobRecord(activeJobForApply, 'application_page_opened');
    showToast('Application page opened. Status updated in Saved Jobs.', 'info');
  });

  document.getElementById('download-resume-txt-btn').addEventListener('click', () => {
    if (!latestResume?.rawText) {
      showToast('No verified resume text available to download.', 'error');
      return;
    }
    const blob = new Blob([latestResume.rawText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(latestResume.fileName || 'resume').replace(/\.[^.]+$/, '')}_verified.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });

  [filterRole, filterCompany, filterLocation, filterWorkMode, filterJobType, filterExp, filterMinMatch].forEach((el) => {
    el.addEventListener('input', renderJobs);
    el.addEventListener('change', renderJobs);
  });

  document.getElementById('reset-job-filters').addEventListener('click', () => {
    filterRole.value = '';
    filterCompany.value = '';
    filterLocation.value = '';
    filterWorkMode.value = '';
    filterJobType.value = '';
    filterExp.value = '';
    filterMinMatch.value = '0';
    renderJobs();
  });

  renderSavedJobs();
  renderJobs();
});
