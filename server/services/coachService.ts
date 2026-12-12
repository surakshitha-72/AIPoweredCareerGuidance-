import { getConfig } from '../config.ts';
import {
  buildSkillGapReport,
  computeDreamJobReadiness,
  type CareerDefinition,
  resolveCareerDefinition,
} from './careerRecommender.ts';
import { createGeminiClient } from './geminiService.ts';
import { matchJobsForCandidate, categorizeMatchedJobs } from './jobMatcher.ts';
import { collectAvailableJobs } from './jobProvider.ts';
import { getMarketIntelligenceSnapshot } from './marketIntelligence.ts';

export interface CoachAskInput {
  question: string;
  target_role?: string;
  candidate_skills?: string[];
  projects?: Array<Record<string, unknown> | string>;
  certifications?: string[];
  overall_score?: number;
  skill_progress?: Record<string, number>;
  completed_milestones?: number;
  selected_job_title?: string;
}

export interface CoachAskResponse {
  answer: string;
  action_items: string[];
  suggested_prompts: string[];
  mode: 'gemini' | 'grounded-local';
  dream_job_readiness: number;
  target_role: string;
}

function buildGroundedLocalCoachReply(params: {
  question: string;
  career: CareerDefinition;
  skills: string[];
  projects: Array<Record<string, unknown> | string>;
  certifications: string[];
  readiness: ReturnType<typeof computeDreamJobReadiness>;
  skillGap: ReturnType<typeof buildSkillGapReport>;
  matchedJobs: Awaited<ReturnType<typeof matchJobsForCandidate>>;
  categorized: ReturnType<typeof categorizeMatchedJobs>;
  trendingSkills: ReturnType<typeof getMarketIntelligenceSnapshot>['trending_skills'];
  selectedJobTitle?: string;
}): { answer: string; action_items: string[] } {
  const {
    question,
    career,
    skills,
    projects,
    readiness,
    skillGap,
    matchedJobs,
    categorized,
    trendingSkills,
    selectedJobTitle,
  } = params;

  const q = question.toLowerCase();
  const topMissing = skillGap.missing_skills.slice(0, 3);
  const topJob =
    (selectedJobTitle
      ? matchedJobs.find((j) => j.title.toLowerCase().includes(selectedJobTitle.toLowerCase()))
      : null) || matchedJobs[0];

  if (q.includes('why') && (q.includes('job') || q.includes('recommend') || q.includes('match'))) {
    if (!topJob) {
      return {
        answer: 'Upload or select a resume profile first so I can explain exact skill and project weights for matched roles.',
        action_items: ['Upload or load a sample resume on Upload Resume'],
      };
    }
    return {
      answer:
        `**${topJob.title}** at **${topJob.company}** scored **${topJob.overall_fit_score}%** (${topJob.category_label}) using our 40/40/10/10 model: ` +
        `Skill Match **${topJob.skill_match_score}%** (40%), Project Relevance **${topJob.project_relevance_score}%** (40%), ` +
        `Certifications **${topJob.certification_score}%** (10%), and Education **${topJob.education_score}%** (10%).\n\n` +
        `• Matched Skills: ${topJob.matched_skills.join(', ') || 'Foundational coverage'}\n` +
        `• Matched Projects: ${topJob.matched_projects.join(' · ') || 'Aligned technical workflow'}\n` +
        `• Remaining Gaps: ${topJob.missing_skills.concat(topJob.missing_tools).slice(0, 4).join(', ') || 'None — ready to apply!'}`,
      action_items: topJob.estimated_learning_path.length
        ? topJob.estimated_learning_path.slice(0, 3)
        : [`Prepare tailored application for ${topJob.title} (${topJob.platform})`],
    };
  }

  if (q.includes('how close') || q.includes('readiness') || q.includes('becoming') || q.includes('target') || q.includes('dream')) {
    return {
      answer:
        `You are currently **${readiness.current_readiness}% ready** for **${career.title}** (Target benchmark: **${readiness.target_readiness}%**, gap: **${readiness.readiness_gap}%**).\n\n` +
        `You already verify **${readiness.completed_skills.length}** core skills (${readiness.completed_skills.slice(0, 5).join(', ') || 'building foundation'}) and **${projects.length}** portfolio projects. ` +
        `Across the live catalog, **${categorized.eligible_now.length}** role(s) are **Eligible Now (>=80%)** and **${categorized.needs_skill_upgrade.length}** are in **Needs Skill Upgrade (50–79%)**.`,
      action_items: [
        readiness.next_best_action,
        ...(topMissing.slice(0, 2).map((m) => `Learn ${m.skill} (${m.estimated_time} · ${m.market_demand})`)),
        `Recommended Certification: ${career.recommendedCertifications[0]}`,
      ],
    };
  }

  if (q.includes('project') || q.includes('portfolio') || q.includes('resume')) {
    const projectNames = projects
      .map((p) => (typeof p === 'string' ? p : String(p.title || '')))
      .filter(Boolean);
    return {
      answer:
        `Because **Projects carry 40% of your job ranking weight**, adding deployment & evaluation depth creates the fastest jump in match scores.\n\n` +
        `• Current detected projects (${projectNames.length}): ${projectNames.slice(0, 3).join(' · ') || 'None parsed yet'}\n` +
        `• Highest-leverage builds for **${career.title}**:\n  1) ${career.recommendedProjects[0]}\n  2) ${career.recommendedProjects[1] || career.recommendedProjects[0]}\n\n` +
        `Include quantified metrics (latency p95, F1/accuracy gain, containerization with Docker) in every project description.`,
      action_items: [
        `Build: ${career.recommendedProjects[0]}`,
        `Expose a FastAPI/Express endpoint & containerize with Docker`,
        `Add automated tests and benchmark numbers to your resume bullets`,
      ],
    };
  }

  if (q.includes('month') || q.includes('week') || q.includes('roadmap') || q.includes('plan')) {
    const first4 = skillGap.weekly_plan.slice(0, 4);
    return {
      answer:
        `Here is your **30-Day Execution Plan** for **${career.title}**:\n\n` +
        first4.map((w) => `• **Week ${w.week} — ${w.title}**: ${w.practice_task} (Project: ${w.project})`).join('\n'),
      action_items: first4.map((w) => `Week ${w.week}: ${w.focus_skill} — ${w.course}`),
    };
  }

  // Default: "What skills should I learn next?"
  const marketTop = trendingSkills
    .filter((t) => !skills.some((s) => s.toLowerCase() === t.skill.toLowerCase()))
    .slice(0, 3);
  return {
    answer:
      `Based on your **${skills.length} verified skills** and **${career.title}** target (**${readiness.current_readiness}% readiness**), prioritize these high-ROI missing skills next:\n\n` +
      (topMissing.length
        ? topMissing
            .map(
              (m, idx) =>
                `${idx + 1}. **${m.skill}** — ${m.importance} · ${m.market_demand} (${m.estimated_time}, ${m.difficulty})`,
            )
            .join('\n')
        : `You cover all baseline skills for ${career.title}! Focus on trending differentiators: ${marketTop.map((m) => m.skill).join(', ')}.`) +
      `\n\nMarket Intelligence Signal: **${marketTop[0]?.skill || 'Generative AI'}** (${marketTop[0]?.growth_rate || '+48% QoQ'}) is currently surging across monitored tech boards.`,
    action_items: [
      ...(topMissing.slice(0, 2).map((m) => `Start ${m.skill}: ${m.course} (${m.estimated_time})`)),
      `Apply ${topMissing[0]?.skill || 'Docker'} inside "${career.recommendedProjects[0]}"`,
    ],
  };
}

export async function askCareerCoach(input: CoachAskInput): Promise<CoachAskResponse> {
  const question = String(input.question || '').trim();
  const targetRoleInput = String(input.target_role || 'AI/ML Engineer').trim();
  const career = resolveCareerDefinition(targetRoleInput);
  const skills = Array.isArray(input.candidate_skills) ? input.candidate_skills : [];
  const projects = Array.isArray(input.projects) ? input.projects : [];
  const certifications = Array.isArray(input.certifications) ? input.certifications : [];
  const skillProgress = input.skill_progress || {};

  const readiness = computeDreamJobReadiness({
    targetRole: career.title,
    existingSkills: skills,
    certifications,
    projectsCount: projects.length,
    skillProficiencyMap: skillProgress,
    completedMilestoneCount: input.completed_milestones ?? 0,
  });

  const skillGap = buildSkillGapReport(career.title, skills);
  const market = getMarketIntelligenceSnapshot();
  const allJobs = await collectAvailableJobs();
  const matchedJobs = await matchJobsForCandidate({
    jobs: allJobs,
    candidateSkills: skills,
    resumeSummary: projects.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' '),
    candidateProjects: projects as Array<string | { title?: string; technologies?: string[] }>,
    candidateCertifications: certifications,
    hasExperience: true,
    skillProficiencyMap: skillProgress,
  });
  const categorized = categorizeMatchedJobs(matchedJobs);

  const suggestedPrompts = [
    'What skills should I learn next?',
    'Why was my top job recommended?',
    `How close am I to becoming a ${career.title}?`,
    'What projects will improve my resume?',
    'What should I learn this month?',
  ];

  const cfg = getConfig();
  const isTestEnv = process.env.NODE_ENV === 'test';
  const ai = !isTestEnv ? createGeminiClient() : null;

  if (ai && question) {
    try {
      const topJobsSummary = matchedJobs.slice(0, 4).map((j) => ({
        title: j.title,
        company: j.company,
        overall_fit_score: j.overall_fit_score,
        skill_match_score: j.skill_match_score,
        project_relevance_score: j.project_relevance_score,
        category: j.category_label,
        matched_skills: j.matched_skills,
        matched_projects: j.matched_projects,
        missing_skills: j.missing_skills,
      }));

      const contextPayload = {
        target_role: career.title,
        dream_job_readiness: readiness.current_readiness,
        target_readiness: readiness.target_readiness,
        verified_skills: skills,
        projects_count: projects.length,
        certifications,
        top_missing_skills: skillGap.missing_skills.slice(0, 5),
        trending_market_skills: market.trending_skills.slice(0, 5).map((t) => `${t.skill} (${t.growth_rate})`),
        top_matched_jobs: topJobsSummary,
        eligible_now_count: categorized.eligible_now.length,
        needs_upgrade_count: categorized.needs_skill_upgrade.length,
      };

      const response = await ai.models.generateContent({
        model: cfg.geminiModel,
        contents: `Candidate Context:\n${JSON.stringify(contextPayload, null, 2)}\n\nCandidate Question: ${question}`,
        config: {
          systemInstruction:
            'You are an evidence-based AI Career Coach. Answer concisely, practically, and strictly grounded in the candidate context JSON provided. Highlight exact fit percentages (40% Skills, 40% Projects, 10% Certifications, 10% Education), concrete missing skills with timelines, and 2-3 immediate next steps. Never invent fake credentials.',
        },
      });

      const text = (response.text ?? '').trim();
      if (text) {
        return {
          answer: text,
          action_items: [
            readiness.next_best_action,
            ...(skillGap.missing_skills.slice(0, 2).map((m) => `${m.skill}: ${m.course} (${m.estimated_time})`)),
          ],
          suggested_prompts: suggestedPrompts,
          mode: 'gemini',
          dream_job_readiness: readiness.current_readiness,
          target_role: career.title,
        };
      }
    } catch {
      // Gracefully fall back to deterministic evidence-grounded coach response
    }
  }

  const localReply = buildGroundedLocalCoachReply({
    question,
    career,
    skills,
    projects,
    certifications,
    readiness,
    skillGap,
    matchedJobs,
    categorized,
    trendingSkills: market.trending_skills,
    selectedJobTitle: input.selected_job_title,
  });

  return {
    answer: localReply.answer,
    action_items: localReply.action_items,
    suggested_prompts: suggestedPrompts,
    mode: 'grounded-local',
    dream_job_readiness: readiness.current_readiness,
    target_role: career.title,
  };
}
