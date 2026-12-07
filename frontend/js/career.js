import { requireAuth } from './auth.js';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  query,
  where,
  limit,
  serverTimestamp,
  OperationType,
  handleFirestoreError,
  generateId,
  showToast,
  escapeHtml
} from './firebase-client.js';
import { CAREER_CATALOG } from './sample-data.js';

function buildSkillGapAndRoadmap(candidateSkills, careerObj) {
  const lowerSet = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const existing = careerObj.requiredSkills.filter((s) => lowerSet.has(s.toLowerCase()));
  const missing = careerObj.requiredSkills.filter((s) => !lowerSet.has(s.toLowerCase()));

  const missingDetails = missing.map((skill, idx) => ({
    skill,
    priority: idx < 2 ? 'High' : (idx < 4 ? 'Medium' : 'Low'),
    course: `${skill} Applied Track — Official Docs & Hands-on Lab`,
    project: careerObj.recommendedProjects[idx % careerObj.recommendedProjects.length]
  }));

  const topMissing = missing.slice(0, 2);
  const midMissing = missing.slice(2, 4);

  const roadmap30 = [
    topMissing.length
      ? `Close core foundational gaps: ${topMissing.join(', ')} through daily structured practice.`
      : `Consolidate core ${careerObj.title} fundamentals with timed drills.`,
    `Audit and quantify impact metrics on your existing resume projects.`,
    `Complete 1 guided course module focused on ${careerObj.requiredSkills[0]}.`
  ];

  const roadmap60 = [
    `Build flagship portfolio project: ${careerObj.recommendedProjects[0]}.`,
    midMissing.length
      ? `Integrate secondary stack skills (${midMissing.join(', ')}) with unit tests.`
      : `Add CI/CD testing, documentation, and latency benchmarks to your flagship project.`,
    careerObj.roadmap[1] || `Deploy your project publicly with reproducible setup instructions.`
  ];

  const roadmap90 = [
    `Complete second portfolio deliverable: ${careerObj.recommendedProjects[1] || careerObj.recommendedProjects[0]}.`,
    `Tailor resume highlights to ${careerObj.title} job descriptions and run mock technical interviews.`,
    `Apply selectively to 10–15 matched openings on authorized job portals with verified resume.`
  ];

  return {
    existing,
    missingDetails,
    roadmap30,
    roadmap60,
    roadmap90
  };
}

requireAuth(async ({ user, db }) => {
  let latestAnalysis = null;
  let latestCareerRec = null;

  try {
    const [anaSnap, carSnap] = await Promise.all([
      getDocs(query(collection(db, 'resume_analyses'), where('userId', '==', user.uid), limit(10))),
      getDocs(query(collection(db, 'career_recommendations'), where('userId', '==', user.uid), limit(10)))
    ]);
    const analyses = anaSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const recs = carSnap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    latestAnalysis = analyses[0] || null;
    latestCareerRec = recs[0] || null;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'career_roadmap_load');
  }

  const tech = latestAnalysis?.technicalSkills || {};
  const candidateSkills = Array.from(new Set([
    ...(tech.languages || []),
    ...(tech.frameworks || []),
    ...(tech.databases || []),
    ...(tech.aiMl || []),
    ...(tech.cloud || []),
    ...(tech.tools || [])
  ]));

  const candidateLower = new Set(candidateSkills.map((s) => s.toLowerCase()));
  const rankedCareers = (latestCareerRec?.recommendations?.length
    ? latestCareerRec.recommendations
    : CAREER_CATALOG.map((c) => {
        const matchingSkills = c.requiredSkills.filter((s) => candidateLower.has(s.toLowerCase()));
        const missingSkills = c.requiredSkills.filter((s) => !candidateLower.has(s.toLowerCase()));
        const matchPercentage = candidateSkills.length ? Math.round((matchingSkills.length / c.requiredSkills.length) * 100) : 0;
        return {
          title: c.title,
          matchPercentage,
          whyRecommended: matchingSkills.length
            ? `Matches ${matchingSkills.length} of ${c.requiredSkills.length} target skills.`
            : 'Explore as an alternative track with targeted upskilling.',
          matchingSkills,
          missingSkills,
          recommendedProjects: c.recommendedProjects,
          roadmap: c.roadmap
        };
      }).sort((a, b) => b.matchPercentage - a.matchPercentage));

  const selectEl = document.getElementById('target-career-select');
  selectEl.innerHTML = CAREER_CATALOG.map((c) => `<option value="${escapeHtml(c.title)}">${escapeHtml(c.title)}</option>`).join('');
  if (rankedCareers[0]?.title) {
    selectEl.value = rankedCareers[0].title;
  }

  const gridEl = document.getElementById('career-paths-grid');
  gridEl.innerHTML = rankedCareers.slice(0, 6).map((c) => `
    <div class="col-md-6 col-xl-4">
      <div class="surface-card h-100 d-flex flex-column">
        <div class="d-flex justify-content-between align-items-start mb-2">
          <h3 class="h6 fw-bold mb-0">${escapeHtml(c.title)}</h3>
          <span class="font-mono fw-bold text-primary tabular-nums">${c.matchPercentage}%</span>
        </div>
        <p class="small text-secondary mb-2">${escapeHtml(c.whyRecommended || '')}</p>
        <div class="small mb-1"><strong>Matching:</strong> ${(c.matchingSkills || []).length ? c.matchingSkills.map((s) => escapeHtml(s)).join(' · ') : 'None yet'}</div>
        <div class="small mb-3 flex-grow-1"><strong>Missing:</strong> ${(c.missingSkills || []).length ? c.missingSkills.slice(0, 4).map((s) => escapeHtml(s)).join(' · ') : 'Core stack covered'}</div>
        <button type="button" data-select-career="${escapeHtml(c.title)}" class="btn btn-outline-clean btn-sm w-100">Inspect Skill Gap &amp; Roadmap</button>
      </div>
    </div>
  `).join('');

  gridEl.querySelectorAll('[data-select-career]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectEl.value = btn.getAttribute('data-select-career');
      renderSelectedCareer();
      document.getElementById('selected-role-heading').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  let currentGapPayload = null;

  function renderSelectedCareer() {
    const title = selectEl.value;
    const careerObj = CAREER_CATALOG.find((c) => c.title === title) || CAREER_CATALOG[0];
    document.getElementById('selected-role-heading').textContent = careerObj.title;

    const { existing, missingDetails, roadmap30, roadmap60, roadmap90 } = buildSkillGapAndRoadmap(candidateSkills, careerObj);
    currentGapPayload = { title: careerObj.title, existing, missingDetails, roadmap30, roadmap60, roadmap90 };

    const existingEl = document.getElementById('existing-skills-list');
    existingEl.innerHTML = candidateSkills.length
      ? `<div><strong>Relevant to ${escapeHtml(careerObj.title)}:</strong> ${existing.length ? existing.map((s) => escapeHtml(s)).join(' · ') : 'None yet'}</div>
         <div class="mt-2 text-secondary"><strong>All verified skills:</strong> ${candidateSkills.map((s) => escapeHtml(s)).join(' · ')}</div>`
      : 'No verified resume skills loaded yet. Upload a resume to compare skills.';

    const tbody = document.getElementById('missing-skills-table');
    tbody.innerHTML = missingDetails.length
      ? missingDetails.map((m) => `
          <tr>
            <td class="small fw-semibold">${escapeHtml(m.skill)}</td>
            <td class="small ${m.priority === 'High' ? 'text-danger fw-semibold' : 'text-secondary'}">${m.priority}</td>
            <td class="small text-secondary">${escapeHtml(m.course)}<br/><span class="text-dark">Project: ${escapeHtml(m.project)}</span></td>
          </tr>
        `).join('')
      : '<tr><td colspan="3" class="small text-success">You already cover all core listed skills for this track!</td></tr>';

    document.getElementById('roadmap-30').innerHTML = roadmap30.map((i) => `<li class="mb-2">${escapeHtml(i)}</li>`).join('');
    document.getElementById('roadmap-60').innerHTML = roadmap60.map((i) => `<li class="mb-2">${escapeHtml(i)}</li>`).join('');
    document.getElementById('roadmap-90').innerHTML = roadmap90.map((i) => `<li class="mb-2">${escapeHtml(i)}</li>`).join('');
  }

  const saveBtn = document.getElementById('save-roadmap-btn');
  if (latestAnalysis) {
    saveBtn.disabled = false;
  }

  saveBtn.addEventListener('click', async () => {
    if (!latestAnalysis || !currentGapPayload) {
      showToast('Analyze a resume first before saving a skill gap report.', 'error');
      return;
    }
    const reportId = generateId('sgr');
    try {
      await setDoc(doc(db, 'skill_gap_reports', reportId), {
        reportId,
        userId: user.uid,
        analysisId: latestAnalysis.analysisId,
        targetRole: currentGapPayload.title,
        existingSkills: currentGapPayload.existing,
        missingSkills: currentGapPayload.missingDetails,
        roadmap30: currentGapPayload.roadmap30,
        roadmap60: currentGapPayload.roadmap60,
        roadmap90: currentGapPayload.roadmap90,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      showToast(`Saved 30/60/90-day roadmap for ${currentGapPayload.title}.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `skill_gap_reports/${reportId}`);
    }
  });

  selectEl.addEventListener('change', renderSelectedCareer);
  renderSelectedCareer();
});
