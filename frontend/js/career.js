import { requireAuth } from './auth.js';
import {
  bindNotificationCenter,
  buildTrackedSkillItems,
  computeLocalDreamReadiness,
  extractFlatSkills,
  getCareerPrefs,
  saveCareerPrefs,
  SKILL_STAGES,
  toggleRoadmapMilestone,
  updateTrackedSkill
} from './career-os.js';
import {
  authorizedApiFetch,
  checkBackendHealth,
  escapeHtml,
  generateId,
  listRecordsSafe,
  saveRecordSafe,
  showToast
} from './firebase-client.js';
import { CAREER_CATALOG } from './sample-data.js';

function buildClientSkillGapAndWeeklyPlan(candidateSkills, careerObj) {
  const lowerSet = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const existing = careerObj.requiredSkills.filter((s) => lowerSet.has(s.toLowerCase()));
  const missing = careerObj.requiredSkills.filter((s) => !lowerSet.has(s.toLowerCase()));

  const missingDetails = missing.map((skill, idx) => ({
    skill,
    priority: idx < 2 ? 'High' : idx < 4 ? 'Medium' : 'Low',
    importance: idx === 0 ? 'Very High Priority' : idx < 3 ? 'High Priority' : 'Medium Priority',
    market_demand: idx < 2 ? 'Very High Market Demand' : 'High Market Demand',
    difficulty: idx === 0 ? 'Intermediate' : idx < 3 ? 'Intermediate' : 'Beginner',
    estimated_time: idx === 0 ? '4 Weeks' : idx < 3 ? '2 Weeks' : '3 Weeks',
    course: `${skill} Applied Track — Official Docs & Hands-on Lab`,
    project: careerObj.recommendedProjects[idx % careerObj.recommendedProjects.length]
  }));

  const f0 = missingDetails[0]?.skill || careerObj.requiredSkills[0];
  const f1 = missingDetails[1]?.skill || careerObj.requiredSkills[1];
  const f2 = missingDetails[2]?.skill || careerObj.requiredSkills[2] || 'System Design';
  const f3 = missingDetails[3]?.skill || 'CI/CD & Testing';

  const weeklyPlan = [
    { id: 'w1', week: 1, phase: '30-Day', title: `Core Foundations in ${f0}`, focus_skill: f0, course: `${f0} Fundamentals`, project: `Starter benchmark module using ${f0}`, practice_task: `Complete 3 practical drills in ${f0}`, interview_prep: `Review 10 architecture Q&A on ${f0}` },
    { id: 'w2', week: 2, phase: '30-Day', title: `Applied Practice (${f1})`, focus_skill: f1, course: `${f1} Applied Guide`, project: `Containerize & validate starter service`, practice_task: 'Add unit tests and structured logging', interview_prep: 'Explain design trade-offs concisely' },
    { id: 'w3', week: 3, phase: '30-Day', title: 'Metric Audit & Resume Refactoring', focus_skill: existing[0] || f0, course: 'Portfolio Impact Writing', project: 'Add latency/accuracy metrics to 2 existing projects', practice_task: 'Publish clean README architecture diagrams', interview_prep: '2 behavioral STAR stories anchored on outcomes' },
    { id: 'w4', week: 4, phase: '30-Day', title: '30-Day Milestone Check', focus_skill: f0, course: 'Capstone Check', project: `Ship ${f0} + ${f1} demo repo`, practice_task: 'Pass code linting and automated checks', interview_prep: 'Timed 30-min technical walkthrough' },
    { id: 'w5', week: 5, phase: '60-Day', title: `Flagship Build Kickoff`, focus_skill: f2, course: `${f2} Patterns`, project: careerObj.recommendedProjects[0], practice_task: 'Design API contracts and evaluation harness', interview_prep: 'System design whiteboarding' },
    { id: 'w6', week: 6, phase: '60-Day', title: `Production Integration (${f3})`, focus_skill: f3, course: `${f3} Deep Dive`, project: `Integrate ${f2} & ${f3} into flagship build`, practice_task: 'Implement CI/CD & error handling', interview_prep: 'Failure modes & latency optimization Q&A' },
    { id: 'w7', week: 7, phase: '60-Day', title: 'Cloud Deployment & Benchmarking', focus_skill: 'Cloud Deployment', course: 'Cloud Run / Kubernetes Lab', project: 'Deploy live service with healthchecks', practice_task: 'Capture p95 latency metrics', interview_prep: 'Technical mock focused on deployment' },
    { id: 'w8', week: 8, phase: '60-Day', title: 'Certification & Code Quality Sprint', focus_skill: careerObj.recommendedCertifications?.[0] || f1, course: careerObj.recommendedCertifications?.[0] || 'Role Certification Labs', project: 'Polish demo & >85% test coverage', practice_task: 'Complete certification practice exam', interview_prep: 'AI Career Coach architecture review' },
    { id: 'w9', week: 9, phase: '90-Day', title: 'Secondary Differentiator Project', focus_skill: careerObj.requiredSkills[careerObj.requiredSkills.length - 1], course: 'Role Specialization Lab', project: careerObj.recommendedProjects[1] || careerObj.recommendedProjects[0], practice_task: 'Build monitoring/evaluation dashboard', interview_prep: '8 role-specific technical scenarios' },
    { id: 'w10', week: 10, phase: '90-Day', title: 'Technical Interview Sprint', focus_skill: 'Interview Prep', course: `${careerObj.title} Interview Playbook`, project: '1-page architecture cheat sheets', practice_task: '3 timed mock technical interviews', interview_prep: 'Trade-off & scaling deep dives' },
    { id: 'w11', week: 11, phase: '90-Day', title: 'Resume Re-Scoring & Calibration', focus_skill: 'Job Readiness', course: 'Eligibility Audit', project: 'Verify >=80% Eligible Now match status', practice_task: 'Update Skills Tracker to Mastered', interview_prep: 'Behavioral & compensation alignment' },
    { id: 'w12', week: 12, phase: '90-Day', title: 'Targeted Applications & Outreach', focus_skill: 'Applications', course: 'Job Search Execution', project: 'Apply to top 8 Eligible Now roles', practice_task: 'Track status & tailor cover notes', interview_prep: 'Company-specific briefing with AI Coach' }
  ];

  return {
    existing,
    missingDetails,
    roadmap30: weeklyPlan.slice(0, 4).map((w) => w.practice_task),
    roadmap60: weeklyPlan.slice(4, 8).map((w) => w.practice_task),
    roadmap90: weeklyPlan.slice(8, 12).map((w) => w.practice_task),
    weeklyPlan
  };
}

requireAuth(async ({ user, db, health: initialHealth }) => {
  bindNotificationCenter(user.uid);
  const [analyses, recs] = await Promise.all([
    listRecordsSafe(db, 'resume_analyses', user.uid, 10),
    listRecordsSafe(db, 'career_recommendations', user.uid, 10)
  ]);

  const latestAnalysis = analyses[0] || null;
  const latestCareerRec = recs[0] || null;
  const tech = latestAnalysis?.technicalSkills || {};
  const candidateSkills = extractFlatSkills(latestAnalysis);
  const candidateLower = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const health = initialHealth || (await checkBackendHealth());

  let rankedCareers = latestCareerRec?.recommendations?.length ? latestCareerRec.recommendations : null;
  if (!rankedCareers && health.available && latestAnalysis) {
    try {
      const apiRecs = await authorizedApiFetch('/api/careers/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          technical_skills: tech,
          projects: latestAnalysis.projects || []
        })
      });
      if (Array.isArray(apiRecs?.recommendations) && apiRecs.recommendations.length) {
        rankedCareers = apiRecs.recommendations;
      }
    } catch {
      // Fallback below
    }
  }

  if (!rankedCareers) {
    rankedCareers = CAREER_CATALOG.map((c) => {
      const matchingSkills = c.requiredSkills.filter((s) => candidateLower.has(s.toLowerCase()));
      const missingSkills = c.requiredSkills.filter((s) => !candidateLower.has(s.toLowerCase()));
      const matchPercentage = candidateSkills.length ? Math.round((matchingSkills.length / c.requiredSkills.length) * 100) : 0;
      return {
        title: c.title,
        matchPercentage,
        whyRecommended: matchingSkills.length
          ? `Matches ${matchingSkills.length} of ${c.requiredSkills.length} target skills.`
          : 'Explore with targeted skill building.',
        matchingSkills,
        missingSkills,
        recommendedProjects: c.recommendedProjects,
        roadmap: c.roadmap
      };
    }).sort((a, b) => b.matchPercentage - a.matchPercentage);
  }

  const prefs = getCareerPrefs(user.uid);
  const selectEl = document.getElementById('target-career-select');
  selectEl.innerHTML = CAREER_CATALOG.map((c) => `<option value="${escapeHtml(c.title)}">${escapeHtml(c.title)}</option>`).join('');
  selectEl.value = prefs.dreamRole || rankedCareers[0]?.title || CAREER_CATALOG[0].title;

  const gridEl = document.getElementById('career-paths-grid');
  gridEl.innerHTML = rankedCareers.slice(0, 6).map((c) => {
    const pct = Math.max(0, Math.min(100, Math.round(c.matchPercentage || 0)));
    const dialColor = pct >= 80 ? '#22c55e' : pct >= 50 ? '#3b82f6' : '#f59e0b';
    const matching = c.matchingSkills || [];
    const missing = c.missingSkills || [];
    return `
      <div class="col-md-6 col-xl-4">
        <div class="surface-card h-100 d-flex flex-column">
          <div class="d-flex justify-content-between align-items-center gap-3 mb-3">
            <div class="min-w-0">
              <span class="bento-eyebrow">Career Track Match</span>
              <h3 class="card-title-md mb-0">${escapeHtml(c.title)}</h3>
            </div>
            <div class="conic-dial" style="--dial-pct: ${pct}; --dial-color: ${dialColor};">
              <span class="conic-dial-value">${pct}%</span>
            </div>
          </div>
          <p class="body-readable mb-3" style="font-size: 0.92rem;">${escapeHtml(c.whyRecommended || '')}</p>
          <div class="mb-2">
            <div class="small fw-semibold text-bright mb-1">Matched Skills (${matching.length})</div>
            <div class="skill-chip-group">
              ${matching.length
                ? matching.slice(0, 5).map((s) => `<span class="skill-chip skill-chip-matched">&#10003; ${escapeHtml(s)}</span>`).join('')
                : '<span class="text-secondary small">None verified yet</span>'}
            </div>
          </div>
          <div class="mb-3 flex-grow-1">
            <div class="small fw-semibold text-bright mb-1">Missing / Gap Skills (${missing.length})</div>
            <div class="skill-chip-group">
              ${missing.length
                ? missing.slice(0, 4).map((s) => `<span class="skill-chip skill-chip-gap">&#10007; ${escapeHtml(s)}</span>`).join('')
                : '<span class="skill-chip skill-chip-matched">&#10003; Core stack covered</span>'}
            </div>
          </div>
          <button type="button" data-select-career="${escapeHtml(c.title)}" class="btn btn-outline-clean btn-sm w-100">Inspect Gap &amp; Roadmap</button>
        </div>
      </div>
    `;
  }).join('');

  gridEl.querySelectorAll('[data-select-career]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectEl.value = btn.getAttribute('data-select-career');
      saveCareerPrefs(user.uid, { dreamRole: selectEl.value });
      void renderSelectedCareer();
      document.getElementById('selected-role-heading').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  let currentGapPayload = null;

  function renderDreamBanner(roleTitle) {
    const readiness = computeLocalDreamReadiness(user.uid, latestAnalysis, roleTitle);
    const dial = document.getElementById('dream-banner-dial');
    const dialPctEl = document.getElementById('dream-banner-dial-pct');
    const pct = Math.max(0, Math.min(100, Math.round(readiness.current_readiness)));
    if (dial) {
      dial.style.setProperty('--dial-pct', String(pct));
      dial.style.setProperty('--dial-color', pct >= 80 ? '#22c55e' : '#3b82f6');
    }
    if (dialPctEl) dialPctEl.textContent = `${pct}%`;
    document.getElementById('dream-banner-role').textContent = readiness.target_role;
    document.getElementById('dream-banner-score').textContent = `${readiness.current_readiness}% / ${readiness.target_readiness}%`;
    document.getElementById('dream-banner-summary').textContent =
      readiness.readiness_gap > 0
        ? `${readiness.completed_skills.length} core skills verified · ${readiness.remaining_skills.length} remaining skills · ${readiness.readiness_gap}% gap to target benchmark.`
        : 'Target readiness reached! Complete final interview drills and submit applications.';
  }

  function renderSkillsTrackerSection(roleTitle) {
    const trackedItems = buildTrackedSkillItems(user.uid, latestAnalysis, roleTitle);
    const grid = document.getElementById('career-skills-tracker-grid');
    grid.innerHTML = trackedItems.map((item) => `
      <div class="col-md-6">
        <div class="bento-subpanel h-100">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <div>
              <span class="fw-bold text-bright">${escapeHtml(item.skill)}</span>
              <span class="text-secondary ms-2" style="font-size: 0.85rem;">${escapeHtml(item.stage)}</span>
            </div>
            <span class="font-mono fw-bold text-primary tabular-nums">${item.pct}%</span>
          </div>
          <div class="metric-track mb-2">
            <div class="metric-fill ${item.pct >= 90 ? 'success' : ''}" style="width: ${item.pct}%;"></div>
          </div>
          <div class="skill-stage-group">
            ${SKILL_STAGES.map((st) => `
              <button
                type="button"
                class="skill-stage-btn ${item.pct === st.pct ? 'active' : ''}"
                data-track-skill="${escapeHtml(item.skill)}"
                data-track-pct="${st.pct}"
                data-track-stage="${st.label}"
              >${st.label}</button>
            `).join('')}
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('[data-track-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sName = btn.getAttribute('data-track-skill');
        const pct = Number(btn.getAttribute('data-track-pct'));
        const stLabel = btn.getAttribute('data-track-stage');
        updateTrackedSkill(user.uid, sName, pct, stLabel);
        showToast(`${sName} updated to ${stLabel} (${pct}%).`, 'success');
        renderDreamBanner(selectEl.value);
        renderSkillsTrackerSection(selectEl.value);
      });
    });
  }

  function renderWeekTimeline(weeks, targetElId) {
    const el = document.getElementById(targetElId);
    const completedSet = new Set(getCareerPrefs(user.uid).completedMilestones || []);
    el.innerHTML = weeks.map((w) => {
      const done = completedSet.has(w.id);
      return `
        <div class="timeline-item ${done ? 'completed' : ''}">
          <span class="timeline-node"></span>
          <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
            <label class="fw-bold text-bright d-flex align-items-center gap-2" style="cursor: pointer;">
              <input type="checkbox" class="form-check-input mt-0" data-milestone-id="${escapeHtml(w.id)}" data-milestone-title="${escapeHtml(w.title)}" ${done ? 'checked' : ''} />
              <span>Week ${w.week}: ${escapeHtml(w.title)}</span>
            </label>
          </div>
          <div style="font-size: 0.9rem;" class="text-secondary">
            <div><strong>Course:</strong> ${escapeHtml(w.course)}</div>
            <div><strong>Project:</strong> ${escapeHtml(w.project)}</div>
            <div><strong>Practice:</strong> ${escapeHtml(w.practice_task)}</div>
            <div><strong>Interview Prep:</strong> ${escapeHtml(w.interview_prep)}</div>
          </div>
        </div>
      `;
    }).join('');

    el.querySelectorAll('[data-milestone-id]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const id = chk.getAttribute('data-milestone-id');
        const title = chk.getAttribute('data-milestone-title');
        const updated = toggleRoadmapMilestone(user.uid, id, title);
        document.getElementById('roadmap-completion-meta').textContent = `${updated.length} / 12 Weeks Completed`;
        renderDreamBanner(selectEl.value);
        renderAllTimelines();
      });
    });
  }

  function renderAllTimelines() {
    if (!currentGapPayload?.weeklyPlan) return;
    const plan = currentGapPayload.weeklyPlan;
    const doneCount = (getCareerPrefs(user.uid).completedMilestones || []).filter((id) => /^w\d+$/.test(id)).length;
    document.getElementById('roadmap-completion-meta').textContent = `${doneCount} / ${plan.length} Weeks Completed`;
    renderWeekTimeline(plan.filter((w) => w.phase === '30-Day'), 'roadmap-30-weeks');
    renderWeekTimeline(plan.filter((w) => w.phase === '60-Day'), 'roadmap-60-weeks');
    renderWeekTimeline(plan.filter((w) => w.phase === '90-Day'), 'roadmap-90-weeks');
  }

  async function renderSelectedCareer() {
    const title = selectEl.value;
    const careerObj = CAREER_CATALOG.find((c) => c.title === title) || CAREER_CATALOG[0];
    document.getElementById('selected-role-heading').textContent = careerObj.title;
    renderDreamBanner(careerObj.title);
    renderSkillsTrackerSection(careerObj.title);

    let gapData = null;
    if (health.available) {
      try {
        const apiGap = await authorizedApiFetch('/api/analysis/skill-gap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target_role: careerObj.title,
            existing_skills: candidateSkills,
            job_required_skills: []
          })
        });
        gapData = {
          existing: apiGap.existing_skills || [],
          missingDetails: apiGap.missing_skills || [],
          roadmap30: apiGap.roadmap_30 || [],
          roadmap60: apiGap.roadmap_60 || [],
          roadmap90: apiGap.roadmap_90 || [],
          weeklyPlan: apiGap.weekly_plan || []
        };
      } catch {
        gapData = null;
      }
    }

    const fallback = buildClientSkillGapAndWeeklyPlan(candidateSkills, careerObj);
    const resolved = gapData && gapData.weeklyPlan?.length ? gapData : fallback;
    currentGapPayload = { title: careerObj.title, ...resolved };

    const existingEl = document.getElementById('existing-skills-list');
    existingEl.innerHTML = candidateSkills.length
      ? `<div class="mb-2"><strong class="text-bright">Relevant to ${escapeHtml(careerObj.title)}:</strong>
           <div class="skill-chip-group mt-1">${resolved.existing.length ? resolved.existing.map((s) => `<span class="skill-chip skill-chip-matched">&#10003; ${escapeHtml(s)}</span>`).join('') : '<span class="text-secondary small">None yet</span>'}</div>
         </div>
         <div class="mt-2 text-secondary small"><strong class="text-bright">All verified resume skills:</strong> ${candidateSkills.map(escapeHtml).join(' · ')}</div>`
      : 'No verified resume skills loaded yet. Upload a resume or load a sample profile on the Dashboard.';

    const tbody = document.getElementById('missing-skills-table');
    tbody.innerHTML = resolved.missingDetails.length
      ? resolved.missingDetails.map((m) => `
          <tr>
            <td class="fw-bold text-bright">${escapeHtml(m.skill)}</td>
            <td class="${String(m.importance || m.priority).includes('High') ? 'text-danger fw-semibold' : 'text-secondary'}">${escapeHtml(m.importance || m.priority)}</td>
            <td class="text-primary fw-semibold">${escapeHtml(m.market_demand || 'High Market Demand')}</td>
            <td>${escapeHtml(m.difficulty || 'Intermediate')}</td>
            <td class="font-mono fw-semibold tabular-nums">${escapeHtml(m.estimated_time || '2 Weeks')}</td>
            <td class="text-secondary">${escapeHtml(m.course)}<br/><span class="text-bright">Project: ${escapeHtml(m.project)}</span></td>
          </tr>
        `).join('')
      : '<tr><td colspan="6" class="text-success fw-semibold">You already cover all core listed skills for this track!</td></tr>';

    renderAllTimelines();
  }

  const saveBtn = document.getElementById('save-roadmap-btn');
  if (latestAnalysis) saveBtn.disabled = false;

  saveBtn.addEventListener('click', async () => {
    if (!latestAnalysis || !currentGapPayload) {
      showToast('Analyze a resume first before saving a skill gap report.', 'error');
      return;
    }
    const reportId = generateId('sgr');
    await saveRecordSafe(db, 'skill_gap_reports', reportId, {
      reportId,
      userId: user.uid,
      analysisId: latestAnalysis.analysisId,
      targetRole: currentGapPayload.title,
      existingSkills: currentGapPayload.existing,
      missingSkills: currentGapPayload.missingDetails,
      roadmap30: currentGapPayload.roadmap30,
      roadmap60: currentGapPayload.roadmap60,
      roadmap90: currentGapPayload.roadmap90
    });
    showToast(`Saved 30/60/90-day roadmap for ${currentGapPayload.title}.`, 'success');
  });

  selectEl.addEventListener('change', () => {
    saveCareerPrefs(user.uid, { dreamRole: selectEl.value });
    void renderSelectedCareer();
  });

  await renderSelectedCareer();
});
