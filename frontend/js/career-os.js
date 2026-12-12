import {
  authorizedApiFetch,
  checkBackendHealth,
  escapeHtml,
  localStore,
  showToast
} from './firebase-client.js';
import {
  CAREER_CATALOG,
  FALLBACK_MARKET_INTELLIGENCE,
  SAMPLE_JOB_LISTINGS
} from './sample-data.js';

export const SKILL_STAGES = [
  { label: 'Not Started', pct: 0 },
  { label: 'Learning', pct: 25 },
  { label: 'Practicing', pct: 50 },
  { label: 'Project Applied', pct: 75 },
  { label: 'Mastered', pct: 100 }
];

const DEFAULT_PREFS = {
  dreamRole: 'AI/ML Engineer',
  targetReadiness: 90,
  skillProgress: {}, // { [skillName]: { stage: 'Learning', pct: 40 } }
  completedMilestones: [], // ['w1', 'w2']
  completedCerts: [], // ['DeepLearning.AI Machine Learning Specialization']
  weeklyGoalTarget: 4
};

function getPrefDocId(uid) {
  return `career_os_${uid || 'dev_local_user'}`;
}

export function getCareerPrefs(uid) {
  const saved = localStore.get('career_os_prefs', getPrefDocId(uid));
  return {
    ...DEFAULT_PREFS,
    ...(saved || {}),
    skillProgress: { ...(saved?.skillProgress || {}) },
    completedMilestones: Array.isArray(saved?.completedMilestones) ? saved.completedMilestones : [],
    completedCerts: Array.isArray(saved?.completedCerts) ? saved.completedCerts : []
  };
}

export function saveCareerPrefs(uid, patch) {
  const current = getCareerPrefs(uid);
  const next = {
    ...current,
    ...patch,
    userId: uid || 'dev_local_user'
  };
  localStore.set('career_os_prefs', getPrefDocId(uid), next, true);
  return next;
}

export function extractFlatSkills(latestAnalysis) {
  const tech = latestAnalysis?.technicalSkills || {};
  return Array.from(
    new Set([
      ...(tech.languages || []),
      ...(tech.frameworks || []),
      ...(tech.databases || []),
      ...(tech.aiMl || tech.ai_ml || []),
      ...(tech.cloud || []),
      ...(tech.tools || [])
    ].map((s) => String(s).trim()).filter(Boolean))
  );
}

export function getSkillProficiencyMap(uid, latestAnalysis) {
  const prefs = getCareerPrefs(uid);
  const verifiedSkills = extractFlatSkills(latestAnalysis);
  const map = {};
  for (const s of verifiedSkills) {
    map[s] = 100;
    map[s.toLowerCase()] = 100;
  }
  for (const [skill, entry] of Object.entries(prefs.skillProgress || {})) {
    const pct = typeof entry === 'number' ? entry : Number(entry?.pct ?? 0);
    map[skill] = pct;
    map[skill.toLowerCase()] = pct;
  }
  return map;
}

export function buildTrackedSkillItems(uid, latestAnalysis, targetRole) {
  const prefs = getCareerPrefs(uid);
  const verifiedSet = new Set(extractFlatSkills(latestAnalysis).map((s) => s.toLowerCase()));
  const career =
    CAREER_CATALOG.find(
      (c) =>
        c.title.toLowerCase() === String(targetRole || '').toLowerCase() ||
        (c.aliases || []).some((a) => a.toLowerCase() === String(targetRole || '').toLowerCase())
    ) || CAREER_CATALOG[0];

  const pool = Array.from(
    new Set([
      ...extractFlatSkills(latestAnalysis).slice(0, 6),
      ...career.requiredSkills,
      'Generative AI',
      'Docker',
      'Kubernetes',
      'MLOps'
    ])
  );

  return pool.slice(0, 12).map((skill) => {
    const saved = prefs.skillProgress?.[skill];
    let pct;
    let stage;
    if (saved !== undefined) {
      pct = typeof saved === 'number' ? saved : Number(saved.pct ?? 0);
      stage = saved.stage || stageLabelFromPct(pct);
    } else if (verifiedSet.has(skill.toLowerCase())) {
      pct = 100;
      stage = 'Mastered';
    } else {
      pct = 0;
      stage = 'Not Started';
    }
    return {
      skill,
      pct,
      stage,
      isCoreForDream: career.requiredSkills.some((r) => r.toLowerCase() === skill.toLowerCase())
    };
  });
}

export function stageLabelFromPct(pct) {
  if (pct >= 90) return 'Mastered';
  if (pct >= 65) return 'Project Applied';
  if (pct >= 40) return 'Practicing';
  if (pct > 0) return 'Learning';
  return 'Not Started';
}

export function updateTrackedSkill(uid, skillName, pct, stageLabel) {
  const prefs = getCareerPrefs(uid);
  const clamped = Math.max(0, Math.min(100, Number(pct)));
  const stage = stageLabel || stageLabelFromPct(clamped);
  const nextProgress = {
    ...(prefs.skillProgress || {}),
    [skillName]: { pct: clamped, stage }
  };
  saveCareerPrefs(uid, { skillProgress: nextProgress });

  if (clamped >= 100) {
    pushNotification(uid, {
      type: 'milestone',
      title: `Skill Mastered: ${skillName}`,
      message: `Your progress for ${skillName} reached 100%. Dream job readiness and job rankings updated automatically.`
    });
  }
  return nextProgress;
}

export function toggleRoadmapMilestone(uid, milestoneId, title) {
  const prefs = getCareerPrefs(uid);
  const set = new Set(prefs.completedMilestones || []);
  let completedNow = false;
  if (set.has(milestoneId)) {
    set.delete(milestoneId);
  } else {
    set.add(milestoneId);
    completedNow = true;
  }
  const next = saveCareerPrefs(uid, { completedMilestones: Array.from(set) });
  if (completedNow) {
    pushNotification(uid, {
      type: 'milestone',
      title: `Roadmap Milestone Completed`,
      message: `Completed "${title}". Readiness and interview preparation score updated.`
    });
  }
  return next.completedMilestones;
}

export function toggleCertificationComplete(uid, certName) {
  const prefs = getCareerPrefs(uid);
  const set = new Set(prefs.completedCerts || []);
  let added = false;
  if (set.has(certName)) {
    set.delete(certName);
  } else {
    set.add(certName);
    added = true;
  }
  const next = saveCareerPrefs(uid, { completedCerts: Array.from(set) });
  if (added) {
    pushNotification(uid, {
      type: 'milestone',
      title: `Certification Progress Updated`,
      message: `Marked "${certName}" as completed (+10% Certification weight boost in job fit).`
    });
  }
  return next.completedCerts;
}

// ======================= NOTIFICATIONS ENGINE =======================
function getNotifDocId(uid) {
  return `notifs_${uid || 'dev_local_user'}`;
}

export function getNotifications(uid) {
  const doc = localStore.get('career_notifications', getNotifDocId(uid));
  if (doc && Array.isArray(doc.items)) return doc.items;

  const starter = [
    {
      id: 'notif_welcome_pulse',
      type: 'trending',
      title: 'Trending Skill Surge: RAG Systems (+52% QoQ)',
      message: 'Generative AI and RAG Systems lead demand across LinkedIn, Google Careers, and Microsoft Careers.',
      createdAt: Date.now() - 3600_000,
      read: false
    },
    {
      id: 'notif_40_40_ranking',
      type: 'jobs',
      title: '40/40/10/10 Career Matching Active',
      message: 'Jobs are now ranked by 40% Skills, 40% Projects, 10% Certifications, and 10% Education with Eligible Now tiers.',
      createdAt: Date.now() - 1800_000,
      read: false
    }
  ];
  localStore.set('career_notifications', getNotifDocId(uid), { userId: uid || 'dev_local_user', items: starter }, true);
  return starter;
}

export function pushNotification(uid, notif) {
  const existing = getNotifications(uid);
  const duplicate = existing.some((n) => n.title === notif.title && Date.now() - n.createdAt < 60_000);
  if (duplicate) return existing;

  const entry = {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: notif.type || 'info',
    title: notif.title,
    message: notif.message,
    createdAt: Date.now(),
    read: false
  };
  const next = [entry, ...existing].slice(0, 25);
  localStore.set('career_notifications', getNotifDocId(uid), { userId: uid || 'dev_local_user', items: next }, true);
  renderNotificationBadge(uid);
  return next;
}

export function markAllNotificationsRead(uid) {
  const existing = getNotifications(uid).map((n) => ({ ...n, read: true }));
  localStore.set('career_notifications', getNotifDocId(uid), { userId: uid || 'dev_local_user', items: existing }, true);
  renderNotificationBadge(uid);
  return existing;
}

export function renderNotificationBadge(uid) {
  const badge = document.getElementById('notif-unread-badge');
  const list = document.getElementById('notif-drawer-list');
  const items = getNotifications(uid);
  const unread = items.filter((n) => !n.read).length;

  if (badge) {
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.classList.toggle('d-none', unread === 0);
  }
  if (list) {
    if (!items.length) {
      list.innerHTML = '<div class="text-secondary p-3">No notifications yet.</div>';
      return;
    }
    list.innerHTML = items.map((n) => `
      <div class="notif-item ${n.read ? '' : 'unread'}">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
          <div class="fw-semibold text-bright">${escapeHtml(n.title)}</div>
          ${!n.read ? '<span class="notif-dot-label">New</span>' : ''}
        </div>
        <div class="text-secondary" style="font-size: 0.92rem;">${escapeHtml(n.message)}</div>
      </div>
    `).join('');
  }
}

export function bindNotificationCenter(uid) {
  renderNotificationBadge(uid);
  const markBtn = document.getElementById('notif-mark-read-btn');
  if (markBtn && !markBtn.dataset.bound) {
    markBtn.dataset.bound = 'true';
    markBtn.addEventListener('click', () => {
      markAllNotificationsRead(uid);
      showToast('All career alerts marked as read.', 'info');
    });
  }
  const offcanvasEl = document.getElementById('notificationsOffcanvas');
  if (offcanvasEl && !offcanvasEl.dataset.bound) {
    offcanvasEl.dataset.bound = 'true';
    offcanvasEl.addEventListener('show.bs.offcanvas', () => {
      renderNotificationBadge(uid);
    });
  }
}

// ======================= CLIENT 40/40/10/10 FALLBACK ENGINE =======================
export function computeClientMatchedJobs(latestAnalysis, uid) {
  const skills = extractFlatSkills(latestAnalysis);
  const profMap = getSkillProficiencyMap(uid, latestAnalysis);
  const projects = latestAnalysis?.projects || [];
  const projectText = projects.map((p) => JSON.stringify(p)).join(' ').toLowerCase();
  const certs = (latestAnalysis?.certifications || []).concat(getCareerPrefs(uid).completedCerts || []);
  const certsLower = certs.map((c) => String(c).toLowerCase());
  const hasExp = (latestAnalysis?.experience || []).length > 0;

  let cgpa = null;
  const cgpaRaw = String(latestAnalysis?.academicProfile?.cgpaOrPercentage || '');
  const m = cgpaRaw.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (m && Number.parseFloat(m[1]) <= 10) cgpa = Number.parseFloat(m[1]);

  return SAMPLE_JOB_LISTINGS.map((job) => {
    const req = job.requiredSkills || [];
    const reqTools = job.requiredTools || [];
    const reqCerts = job.requiredCertifications || [];

    const matchedSkills = req.filter((s) => (profMap[s] ?? profMap[s.toLowerCase()] ?? 0) >= 50);
    const missingSkills = req.filter((s) => !matchedSkills.includes(s));

    let skillAcc = 0;
    for (const s of req) {
      skillAcc += Math.min(100, profMap[s] ?? profMap[s.toLowerCase()] ?? 0);
    }
    const skillMatchScore = req.length ? Math.round((skillAcc / req.length) * 10) / 10 : 60;

    const matchedProjects = [];
    for (const p of projects) {
      const pTxt = JSON.stringify(p).toLowerCase();
      const hits = [...req, ...reqTools, ...(job.projectKeywords || [])].filter((k) => pTxt.includes(String(k).toLowerCase())).length;
      if (hits >= 1) matchedProjects.push(p.title || 'Applied Project');
    }
    const projectRelevanceScore = projects.length
      ? Math.min(100, Math.round((matchedProjects.length * 36 + (projectText ? 22 : 0)) * 10) / 10)
      : (skills.length ? 35 : 0);

    const missingTools = reqTools.filter((t) => !(profMap[t] ?? profMap[t.toLowerCase()] ?? 0));
    const missingCertifications = reqCerts.filter(
      (c) => !certsLower.some((owned) => owned.includes(c.split(' ')[0].toLowerCase()))
    );
    const certificationScore = reqCerts.length
      ? Math.round(((reqCerts.length - missingCertifications.length) / reqCerts.length) * 100)
      : (certs.length ? 92 : 65);
    const educationScore = cgpa !== null && job.minCgpa ? (cgpa >= job.minCgpa ? 95 : 68) : (latestAnalysis ? 85 : 50);
    const isFresher = /fresher|student|intern|0-1|0-2/i.test(job.experienceLevel || '');
    const experienceRelevanceScore = hasExp ? (isFresher ? 92 : 76) : (isFresher ? 64 : 35);
    const missingExperience = !hasExp && !isFresher ? [job.requiredExperience || job.experienceLevel] : [];

    const hasSignal = skills.length > 0 || projects.length > 0 || Object.keys(profMap).length > 0;
    const overallFitScore = hasSignal
      ? Math.min(
          99,
          Math.round((skillMatchScore * 0.4 + projectRelevanceScore * 0.4 + certificationScore * 0.1 + educationScore * 0.1) * 10) / 10
        )
      : 0;

    const category =
      overallFitScore >= 80
        ? 'eligible_now'
        : overallFitScore >= 50
          ? 'needs_skill_upgrade'
          : 'long_term_goals';
    const categoryLabel =
      category === 'eligible_now'
        ? 'Eligible Now'
        : category === 'needs_skill_upgrade'
          ? 'Needs Skill Upgrade'
          : 'Long Term Goals';

    return {
      ...job,
      overallFitScore,
      matchPercentage: overallFitScore,
      skillMatchScore,
      projectRelevanceScore,
      experienceRelevanceScore,
      certificationScore,
      educationScore,
      category,
      categoryLabel,
      matchedSkills,
      matchedProjects,
      missingSkills,
      missingTools,
      missingCertifications,
      missingExperience,
      missingRequirements: [...missingSkills, ...missingTools],
      whyEligible:
        category === 'eligible_now'
          ? `Ready to apply: ${skillMatchScore}% skill coverage and ${matchedProjects.length} aligned project(s).`
          : `Focus on ${missingSkills.concat(missingTools).slice(0, 2).join(' & ') || 'capstone projects'} to reach >=80%.`,
      whyMatches: `Skills ${Math.round(skillMatchScore)}% · Projects ${Math.round(projectRelevanceScore)}% · Certs ${certificationScore}%`,
      estimatedLearningPath: missingSkills.slice(0, 3).map((s) => `Learn & build project with ${s}`),
      suggestedMilestoneJobs: []
    };
  }).sort((a, b) => b.overallFitScore - a.overallFitScore);
}

export async function fetchSmartJobs(latestAnalysis, uid, health) {
  const tech = latestAnalysis?.technicalSkills || {};
  const candidateSkills = Array.from(
    new Set([
      ...(tech.languages || []),
      ...(tech.frameworks || []),
      ...(tech.databases || []),
      ...(tech.aiMl || tech.ai_ml || []),
      ...(tech.cloud || []),
      ...(tech.tools || [])
    ])
  );
  const profMap = getSkillProficiencyMap(uid, latestAnalysis);
  const certs = (latestAnalysis?.certifications || []).concat(getCareerPrefs(uid).completedCerts || []);

  if (health?.available) {
    try {
      const cgpaRaw = String(latestAnalysis?.academicProfile?.cgpaOrPercentage || '');
      const cgpaMatch = cgpaRaw.match(/([0-9]+(?:\.[0-9]+)?)/);
      const candidateCgpa = cgpaMatch && parseFloat(cgpaMatch[1]) <= 10 ? parseFloat(cgpaMatch[1]) : null;
      const resumeSummary = (latestAnalysis?.projects || []).map((p) => JSON.stringify(p)).join(' ');

      const apiRes = await authorizedApiFetch('/api/jobs/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis_id: latestAnalysis?.analysisId || null,
          candidate_skills: candidateSkills,
          resume_summary: resumeSummary,
          candidate_projects: latestAnalysis?.projects || [],
          candidate_certifications: certs,
          candidate_education: latestAnalysis?.academicProfile?.qualification || '',
          skill_progress: profMap,
          has_experience: (latestAnalysis?.experience || []).length > 0,
          candidate_cgpa: candidateCgpa
        })
      });
      return (apiRes.jobs || []).map((j) => ({
        jobId: j.job_id,
        title: j.title,
        company: j.company,
        platform: j.platform,
        location: j.location,
        workMode: j.work_mode,
        jobType: j.job_type,
        experienceLevel: j.experience_level,
        salary: j.salary,
        description: j.description,
        applyUrl: j.apply_url,
        sourceType: j.source_type,
        postedAt: j.posted_at,
        demandTrend: j.demand_trend,
        requiredSkills: j.required_skills || [],
        requiredTools: j.required_tools || [],
        requiredCertifications: j.required_certifications || [],
        requiredExperience: j.required_experience || j.experience_level,
        overallFitScore: j.overall_fit_score ?? j.match_percentage,
        matchPercentage: j.overall_fit_score ?? j.match_percentage,
        skillMatchScore: j.skill_match_score ?? j.match_percentage,
        projectRelevanceScore: j.project_relevance_score ?? 0,
        experienceRelevanceScore: j.experience_relevance_score ?? 0,
        certificationScore: j.certification_score ?? 0,
        educationScore: j.education_score ?? 0,
        category: j.category,
        categoryLabel: j.category_label,
        matchedSkills: j.matched_skills || [],
        matchedProjects: j.matched_projects || [],
        missingSkills: j.missing_skills || [],
        missingTools: j.missing_tools || [],
        missingCertifications: j.missing_certifications || [],
        missingExperience: j.missing_experience || [],
        missingRequirements: j.missing_requirements || [],
        whyEligible: j.why_eligible || j.why_matches,
        whyMatches: j.why_matches,
        estimatedLearningPath: j.estimated_learning_path || [],
        suggestedMilestoneJobs: j.suggested_milestone_jobs || []
      }));
    } catch {
      return computeClientMatchedJobs(latestAnalysis, uid);
    }
  }
  return computeClientMatchedJobs(latestAnalysis, uid);
}

export async function fetchMarketIntelligence(health, refresh = false) {
  if (health?.available) {
    try {
      return await authorizedApiFetch(
        refresh ? '/api/market/refresh' : '/api/market/intelligence',
        { method: refresh ? 'POST' : 'GET' }
      );
    } catch {
      return FALLBACK_MARKET_INTELLIGENCE;
    }
  }
  return FALLBACK_MARKET_INTELLIGENCE;
}

export function computeLocalDreamReadiness(uid, latestAnalysis, targetRole) {
  const prefs = getCareerPrefs(uid);
  const role = targetRole || prefs.dreamRole || 'AI/ML Engineer';
  const career =
    CAREER_CATALOG.find(
      (c) =>
        c.title.toLowerCase() === role.toLowerCase() ||
        (c.aliases || []).some((a) => a.toLowerCase() === role.toLowerCase())
    ) || CAREER_CATALOG[0];

  const profMap = getSkillProficiencyMap(uid, latestAnalysis);
  const verifiedSkills = extractFlatSkills(latestAnalysis);
  const verifiedSet = new Set(verifiedSkills.map((s) => s.toLowerCase()));
  const certs = Array.from(new Set([...(latestAnalysis?.certifications || []), ...(prefs.completedCerts || [])]));
  const projectsCount = (latestAnalysis?.projects || []).length;
  const completedMilestones = (prefs.completedMilestones || []).length;

  let skillAcc = 0;
  const completedSkills = [];
  const remainingSkills = [];
  for (const req of career.requiredSkills) {
    const pct = profMap[req] ?? profMap[req.toLowerCase()] ?? (verifiedSet.has(req.toLowerCase()) ? 85 : 0);
    skillAcc += Math.min(100, pct);
    if (pct >= 75 || verifiedSet.has(req.toLowerCase())) {
      completedSkills.push(req);
    } else {
      remainingSkills.push(req);
    }
  }

  const avgSkill = career.requiredSkills.length ? skillAcc / career.requiredSkills.length : 0;
  const projectScore = Math.min(100, projectsCount * 32 + completedMilestones * 4);
  const certScore = certs.length ? Math.min(100, 65 + certs.length * 18) : 25;
  const currentReadiness = Math.min(99, Math.round((avgSkill * 0.55 + projectScore * 0.30 + certScore * 0.15) * 10) / 10);
  const interviewReadinessScore = Math.min(98, Math.round((currentReadiness * 0.72 + Math.min(100, projectsCount * 25) * 0.28) * 10) / 10);

  return {
    target_role: career.title,
    current_readiness: currentReadiness,
    target_readiness: prefs.targetReadiness || 90,
    readiness_gap: Math.max(0, Math.round(((prefs.targetReadiness || 90) - currentReadiness) * 10) / 10),
    completed_skills: completedSkills,
    remaining_skills: remainingSkills,
    required_projects: career.recommendedProjects,
    required_certifications: career.recommendedCertifications,
    interview_readiness_score: interviewReadinessScore,
    completed_certs: certs,
    completed_milestones_count: completedMilestones
  };
}

// ======================= AI CAREER COACH CONTROLLER =======================
export function initCareerCoachWidget({ uid, latestAnalysis, health }) {
  const messagesEl = document.getElementById('coach-messages');
  const formEl = document.getElementById('coach-form');
  const inputEl = document.getElementById('coach-input');
  const quickPromptBtns = document.querySelectorAll('[data-coach-prompt]');
  if (!messagesEl || !formEl || !inputEl) return;

  function appendMessage(role, text, actions = [], modeLabel = '') {
    const wrapper = document.createElement('div');
    wrapper.className = `coach-msg ${role === 'user' ? 'coach-msg-user' : 'coach-msg-ai'}`;
    const formatted = escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br/>');

    let actionsHtml = '';
    if (actions && actions.length) {
      actionsHtml = `
        <div class="mt-2 pt-2 border-top border-secondary border-opacity-25">
          <div class="fw-semibold mb-1" style="font-size: 0.86rem;">Recommended Next Actions</div>
          <ul class="ps-3 mb-0" style="font-size: 0.88rem;">
            ${actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    wrapper.innerHTML = `
      <div class="d-flex justify-content-between align-items-center mb-1" style="font-size: 0.82rem; opacity: 0.78;">
        <span class="fw-semibold">${role === 'user' ? 'You' : 'AI Career Coach'}</span>
        ${modeLabel ? `<span class="font-mono">${escapeHtml(modeLabel)}</span>` : ''}
      </div>
      <div style="font-size: 0.96rem; line-height: 1.55;">${formatted}</div>
      ${actionsHtml}
    `;
    messagesEl.appendChild(wrapper);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  async function askCoach(question) {
    const cleanQ = question.trim();
    if (!cleanQ) return;
    appendMessage('user', cleanQ);
    inputEl.value = '';
    inputEl.disabled = true;

    const pending = document.createElement('div');
    pending.className = 'coach-msg coach-msg-ai text-secondary';
    pending.textContent = 'Analyzing your skills, projects, and live market benchmarks...';
    messagesEl.appendChild(pending);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    try {
      const prefs = getCareerPrefs(uid);
      const flatSkills = extractFlatSkills(latestAnalysis);
      const profMap = getSkillProficiencyMap(uid, latestAnalysis);
      const certs = Array.from(new Set([...(latestAnalysis?.certifications || []), ...(prefs.completedCerts || [])]));
      const activeHealth = health?.available ? health : await checkBackendHealth();

      let reply = null;
      if (activeHealth?.available) {
        try {
          reply = await authorizedApiFetch('/api/coach/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              question: cleanQ,
              target_role: prefs.dreamRole || 'AI/ML Engineer',
              candidate_skills: flatSkills,
              projects: latestAnalysis?.projects || [],
              certifications: certs,
              overall_score: latestAnalysis?.overallScore || 0,
              skill_progress: profMap,
              completed_milestones: (prefs.completedMilestones || []).length
            })
          });
        } catch {
          reply = null;
        }
      }
      if (!reply) {
        const readiness = computeLocalDreamReadiness(uid, latestAnalysis, prefs.dreamRole);
        const jobs = computeClientMatchedJobs(latestAnalysis, uid);
        reply = {
          answer: `For **${readiness.target_role}**, your readiness is currently **${readiness.current_readiness}%** (Target: ${readiness.target_readiness}%). Top matching job is **${jobs[0]?.title}** (${jobs[0]?.overallFitScore}% fit). Focus next on: ${readiness.remaining_skills.slice(0, 3).join(', ') || 'mock interviews & applications'}.`,
          action_items: readiness.remaining_skills.slice(0, 3).map((s) => `Build a practical module using ${s}`),
          mode: 'grounded-local'
        };
      }

      pending.remove();
      appendMessage(
        'ai',
        reply.answer,
        reply.action_items || [],
        reply.mode === 'gemini' ? 'Gemini Coach' : 'Grounded Coach'
      );
    } catch (err) {
      pending.remove();
      appendMessage('ai', err?.message || 'Unable to reach coach right now. Try again shortly.');
    } finally {
      inputEl.disabled = false;
      inputEl.focus();
    }
  }

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    void askCoach(inputEl.value);
  });

  quickPromptBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-coach-prompt');
      if (prompt) void askCoach(prompt);
    });
  });

  // Initial welcome greeting grounded in current profile
  if (!messagesEl.children.length) {
    const prefs = getCareerPrefs(uid);
    const readiness = computeLocalDreamReadiness(uid, latestAnalysis, prefs.dreamRole);
    const skillCount = extractFlatSkills(latestAnalysis).length;
    appendMessage(
      'ai',
      skillCount
        ? `Ready to coach you toward **${readiness.target_role}** (${readiness.current_readiness}% readiness across ${skillCount} verified skills). Ask me anything about your next skills, job fit math, projects, or 30-day sprint.`
        : `Welcome! Load a sample resume or upload your PDF/DOCX on Upload Resume, or ask me what skills to prioritize for **${readiness.target_role}** right now.`,
      [],
      'Career Coach'
    );
  }
}
