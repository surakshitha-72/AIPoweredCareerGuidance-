import { requireAuth } from './auth.js';
import { bindNotificationCenter, fetchSmartJobs } from './career-os.js';
import {
  checkPythonBackendHealth,
  deleteRecordSafe,
  escapeHtml,
  generateId,
  listRecordsSafe,
  saveRecordSafe,
  showToast,
  updateRecordSafe
} from './firebase-client.js';

requireAuth(async ({ user, db, health: initialHealth }) => {
  bindNotificationCenter(user.uid);
  const health = initialHealth || (await checkPythonBackendHealth());
  const noticeEl = document.getElementById('jobs-source-notice');
  if (noticeEl) {
    if (health.available && health.data?.development_mode) {
      noticeEl.textContent = 'Dev Mode · 40/40/10/10 Career Matcher Active';
    } else {
      noticeEl.textContent = health.available
        ? 'Node.js Semantic Matcher Connected'
        : 'Local Career OS · Sample Market Dataset';
    }
  }

  const [analyses, resumes, savedJobsInitial] = await Promise.all([
    listRecordsSafe(db, 'resume_analyses', user.uid, 10),
    listRecordsSafe(db, 'resumes', user.uid, 10),
    listRecordsSafe(db, 'saved_jobs', user.uid, 30)
  ]);

  const latestAnalysis = analyses[0] || null;
  const latestResume = resumes[0] || null;
  let savedJobs = [...savedJobsInitial];

  const allJobs = await fetchSmartJobs(latestAnalysis, user.uid, health);
  allJobs.sort((a, b) => (b.overallFitScore ?? b.matchPercentage) - (a.overallFitScore ?? a.matchPercentage));

  const filterRole = document.getElementById('filter-role');
  const filterPlatform = document.getElementById('filter-platform');
  const filterCompany = document.getElementById('filter-company');
  const filterLocation = document.getElementById('filter-location');
  const filterWorkMode = document.getElementById('filter-workmode');
  const filterJobType = document.getElementById('filter-jobtype');
  const filterExp = document.getElementById('filter-experience');
  const filterMinMatch = document.getElementById('filter-minmatch');
  const filterMinMatchVal = document.getElementById('filter-minmatch-val');
  const tierTabs = document.querySelectorAll('#job-category-tabs [data-tier]');

  let activeTier = 'all';
  tierTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tierTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeTier = btn.getAttribute('data-tier') || 'all';
      renderJobs();
    });
  });

  const applyModalEl = document.getElementById('applyModal');
  const applyModal = new bootstrap.Modal(applyModalEl);
  let activeJobForApply = null;

  function updateTierCounters(pool) {
    document.getElementById('tier-count-all').textContent = String(pool.length);
    document.getElementById('tier-count-eligible').textContent = String(
      pool.filter((j) => j.category === 'eligible_now').length
    );
    document.getElementById('tier-count-upgrade').textContent = String(
      pool.filter((j) => j.category === 'needs_skill_upgrade').length
    );
    document.getElementById('tier-count-longterm').textContent = String(
      pool.filter((j) => j.category === 'long_term_goals').length
    );
  }

  function renderSavedJobs() {
    const panel = document.getElementById('saved-jobs-panel');
    if (!savedJobs.length) {
      panel.innerHTML = '<div class="text-secondary">No saved or opened jobs yet.</div>';
      return;
    }
    panel.innerHTML = savedJobs.map((sj) => `
      <div class="bento-subpanel">
        <div class="fw-semibold text-bright">${escapeHtml(sj.title)}</div>
        <div class="meta-inline mb-1">
          <span>${escapeHtml(sj.company)}</span>
          <span class="meta-sep">·</span>
          <span class="font-mono tabular-nums">${Math.round(sj.matchPercentage || 0)}%</span>
        </div>
        <div class="d-flex justify-content-between align-items-center">
          <span class="text-primary fw-semibold" style="font-size: 0.86rem;">${sj.applicationStatus === 'application_page_opened' ? 'Application Page Opened' : 'Saved'}</span>
          <button type="button" data-remove-saved="${escapeHtml(sj.savedJobId)}" class="btn btn-link btn-sm p-0 text-danger text-decoration-none">Remove</button>
        </div>
      </div>
    `).join('');

    panel.querySelectorAll('[data-remove-saved]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-remove-saved');
        await deleteRecordSafe(db, 'saved_jobs', id);
        savedJobs = savedJobs.filter((x) => x.savedJobId !== id);
        renderSavedJobs();
        showToast('Removed from saved jobs.', 'info');
      });
    });
  }

  async function saveJobRecord(job, status = 'saved') {
    const score = job.overallFitScore ?? job.matchPercentage ?? 0;
    const existing = savedJobs.find((s) => s.jobId === job.jobId);
    if (existing) {
      await updateRecordSafe(db, 'saved_jobs', existing.savedJobId, {
        applicationStatus: status,
        matchPercentage: score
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
      matchPercentage: score,
      applicationStatus: status
    };
    await saveRecordSafe(db, 'saved_jobs', savedJobId, record, true);
    savedJobs.unshift(record);
    renderSavedJobs();
  }

  function renderJobs() {
    const roleQ = filterRole.value.trim().toLowerCase();
    const platQ = filterPlatform.value.trim().toLowerCase();
    const compQ = filterCompany.value.trim().toLowerCase();
    const locQ = filterLocation.value.trim().toLowerCase();
    const modeQ = filterWorkMode.value;
    const typeQ = filterJobType.value;
    const expQ = filterExp.value.toLowerCase();
    const minMatch = Number(filterMinMatch.value);
    filterMinMatchVal.textContent = `${minMatch}%`;

    const baseFiltered = allJobs.filter((j) => {
      if (roleQ && !(`${j.title} ${j.description} ${(j.requiredSkills || []).join(' ')}`).toLowerCase().includes(roleQ)) return false;
      if (platQ && !j.platform.toLowerCase().includes(platQ)) return false;
      if (compQ && !j.company.toLowerCase().includes(compQ)) return false;
      if (locQ && !(`${j.location} ${j.workMode}`).toLowerCase().includes(locQ)) return false;
      if (modeQ && j.workMode !== modeQ) return false;
      if (typeQ && j.jobType !== typeQ) return false;
      if (expQ && !(j.experienceLevel || '').toLowerCase().includes(expQ)) return false;
      if ((j.overallFitScore ?? j.matchPercentage) < minMatch) return false;
      return true;
    });

    updateTierCounters(baseFiltered);
    const filtered = activeTier === 'all'
      ? baseFiltered
      : baseFiltered.filter((j) => j.category === activeTier);

    const listEl = document.getElementById('jobs-list');
    if (!filtered.length) {
      listEl.innerHTML = '<div class="surface-card text-secondary">No job listings match your current filters in this tier.</div>';
      return;
    }

    listEl.innerHTML = filtered.map((job) => {
      const score = Math.round(job.overallFitScore ?? job.matchPercentage ?? 0);
      const tierColor =
        job.category === 'eligible_now'
          ? 'text-success'
          : job.category === 'needs_skill_upgrade'
            ? 'text-primary'
            : 'text-secondary';

      return `
        <article class="surface-card">
          <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3 mb-3">
            <div>
              <div class="meta-inline mb-1">
                <span class="fw-semibold text-bright">${escapeHtml(job.platform)}</span>
                <span class="meta-sep">·</span>
                <span>${job.sourceType === 'authorized_api' ? 'Authorized Partner API' : 'Market Sample Listing'}</span>
                ${job.postedAt ? `<span class="meta-sep">·</span><span>${escapeHtml(job.postedAt)}</span>` : ''}
                ${job.demandTrend ? `<span class="meta-sep">·</span><span class="text-primary fw-semibold">${escapeHtml(job.demandTrend)}</span>` : ''}
              </div>
              <h2 class="card-title-md mb-1">${escapeHtml(job.title)}</h2>
              <div class="meta-inline">
                <strong class="text-bright">${escapeHtml(job.company)}</strong>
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
              <div class="font-mono insight-metric ${tierColor} tabular-nums">${score}% Match</div>
              <div class="fw-bold ${tierColor}" style="font-size: 0.92rem;">${escapeHtml(job.categoryLabel)}</div>
            </div>
          </div>

          <!-- 40/40/10/10 Sub-score Breakdown -->
          <div class="row g-2 bento-subpanel mb-3 mx-0">
            <div class="col-6 col-sm-3">
              <div class="text-secondary" style="font-size: 0.8rem;">Skill Match (40%)</div>
              <div class="font-mono fw-bold text-bright tabular-nums">${Math.round(job.skillMatchScore ?? 0)}%</div>
            </div>
            <div class="col-6 col-sm-3">
              <div class="text-secondary" style="font-size: 0.8rem;">Projects (40%)</div>
              <div class="font-mono fw-bold text-bright tabular-nums">${Math.round(job.projectRelevanceScore ?? 0)}%</div>
            </div>
            <div class="col-6 col-sm-3">
              <div class="text-secondary" style="font-size: 0.8rem;">Certifications (10%)</div>
              <div class="font-mono fw-bold text-bright tabular-nums">${Math.round(job.certificationScore ?? 0)}%</div>
            </div>
            <div class="col-6 col-sm-3">
              <div class="text-secondary" style="font-size: 0.8rem;">Experience Relevance</div>
              <div class="font-mono fw-bold text-bright tabular-nums">${Math.round(job.experienceRelevanceScore ?? 0)}%</div>
            </div>
          </div>

          <p class="body-readable mb-3">${escapeHtml(job.description)}</p>
          ${job.salary ? `<div class="mb-2 text-secondary"><strong class="text-bright">Salary Range:</strong> <span class="font-mono fw-semibold text-bright tabular-nums">${escapeHtml(job.salary)}</span></div>` : ''}
          <div class="mb-3 text-secondary"><strong class="text-bright">Why Recommended:</strong> ${escapeHtml(job.whyEligible || job.whyMatches)}</div>

          <div class="row g-3 mb-3">
            <div class="col-md-6">
              <div class="bento-subpanel h-100">
                <div class="fw-bold text-success mb-2">Matched Credentials</div>
                <div class="mb-2">
                  <div class="small fw-semibold text-bright mb-1">Matched Skills</div>
                  <div class="skill-chip-group">
                    ${job.matchedSkills?.length
                      ? job.matchedSkills.map((s) => `<span class="skill-chip skill-chip-matched">&#10003; ${escapeHtml(s)}</span>`).join('')
                      : '<span class="text-secondary small">Upload resume or update skills tracker</span>'}
                  </div>
                </div>
                <div>
                  <div class="small fw-semibold text-bright mb-1">Matched Projects</div>
                  <div class="text-secondary small">${job.matchedProjects?.length ? job.matchedProjects.map(escapeHtml).join(' · ') : 'Add a domain-aligned portfolio project'}</div>
                </div>
              </div>
            </div>

            <div class="col-md-6">
              <div class="bento-subpanel h-100">
                <div class="fw-bold text-danger mb-2">Gaps &amp; Upgrade Checklist</div>
                ${job.missingSkills?.length ? `
                  <div class="mb-2">
                    <div class="small fw-semibold text-bright mb-1">Missing Skills</div>
                    <div class="skill-chip-group">${job.missingSkills.map((s) => `<span class="skill-chip skill-chip-danger">&#10007; ${escapeHtml(s)}</span>`).join('')}</div>
                  </div>
                ` : ''}
                ${job.missingTools?.length ? `
                  <div class="mb-2">
                    <div class="small fw-semibold text-bright mb-1">Missing Tools</div>
                    <div class="skill-chip-group">${job.missingTools.map((s) => `<span class="skill-chip skill-chip-gap">&#10007; ${escapeHtml(s)}</span>`).join('')}</div>
                  </div>
                ` : ''}
                ${job.missingCertifications?.length ? `<div class="mb-1 small"><strong class="text-bright">&#10007; Missing Certs:</strong> <span class="text-secondary">${job.missingCertifications.map(escapeHtml).join(' · ')}</span></div>` : ''}
                ${job.missingExperience?.length ? `<div class="mb-1 small"><strong class="text-bright">&#10007; Experience Gap:</strong> <span class="text-secondary">${job.missingExperience.map(escapeHtml).join(' · ')}</span></div>` : ''}
                ${(!job.missingSkills?.length && !job.missingTools?.length && !job.missingCertifications?.length && !job.missingExperience?.length)
                  ? '<div class="text-success fw-semibold">&#10003; All core skills, tools, and certifications covered!</div>'
                  : ''}
              </div>
            </div>
          </div>

          ${(job.category !== 'eligible_now' && (job.estimatedLearningPath?.length || job.suggestedMilestoneJobs?.length)) ? `
            <div class="bento-subpanel mb-3">
              ${job.estimatedLearningPath?.length ? `<div class="mb-1 small text-secondary"><strong class="text-bright">Estimated Learning Path:</strong> ${job.estimatedLearningPath.map(escapeHtml).join(' &rarr; ')}</div>` : ''}
              ${job.suggestedMilestoneJobs?.length ? `<div class="small text-secondary"><strong class="text-bright">Suggested Milestone Jobs:</strong> ${job.suggestedMilestoneJobs.map(escapeHtml).join(' · ')}</div>` : ''}
            </div>
          ` : ''}

          <div class="d-flex flex-wrap gap-2 pt-2 border-top" style="border-color: var(--border-hairline) !important;">
            <button type="button" data-apply-job="${escapeHtml(job.jobId)}" class="btn btn-primary-cobalt btn-sm">Apply Now</button>
            <button type="button" data-save-job="${escapeHtml(job.jobId)}" class="btn btn-outline-clean btn-sm">Save Job</button>
            <a href="career_roadmap.html" class="btn btn-outline-clean btn-sm ms-auto">Close Skill Gaps &rarr;</a>
          </div>
        </article>
      `;
    }).join('');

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

  [filterRole, filterPlatform, filterCompany, filterLocation, filterWorkMode, filterJobType, filterExp, filterMinMatch].forEach((el) => {
    el.addEventListener('input', renderJobs);
    el.addEventListener('change', renderJobs);
  });

  document.getElementById('reset-job-filters').addEventListener('click', () => {
    filterRole.value = '';
    filterPlatform.value = '';
    filterCompany.value = '';
    filterLocation.value = '';
    filterWorkMode.value = '';
    filterJobType.value = '';
    filterExp.value = '';
    filterMinMatch.value = '0';
    activeTier = 'all';
    tierTabs.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tier') === 'all'));
    renderJobs();
  });

  renderSavedJobs();
  renderJobs();
});
