export interface CareerDefinition {
  title: string;
  aliases?: string[];
  requiredSkills: string[];
  recommendedCertifications: string[];
  recommendedProjects: string[];
  roadmap: string[];
}

export interface CareerPathRecommendation {
  title: string;
  matchPercentage: number;
  whyRecommended: string;
  matchingSkills: string[];
  missingSkills: string[];
  recommendedProjects: string[];
  roadmap: string[];
}

export interface MissingSkillItem {
  skill: string;
  priority: 'High' | 'Medium' | 'Low';
  importance: 'Very High Priority' | 'High Priority' | 'Medium Priority' | 'Low Priority';
  market_demand: 'Very High Market Demand' | 'High Market Demand' | 'Growing Demand' | 'Steady Demand';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimated_time: string;
  course: string;
  project: string;
}

export interface WeeklyRoadmapMilestone {
  id: string;
  week: number;
  phase: '30-Day' | '60-Day' | '90-Day';
  title: string;
  focus_skill: string;
  course: string;
  project: string;
  practice_task: string;
  interview_prep: string;
}

export interface SkillGapReport {
  target_role: string;
  existing_skills: string[];
  missing_skills: MissingSkillItem[];
  roadmap_30: string[];
  roadmap_60: string[];
  roadmap_90: string[];
  weekly_plan: WeeklyRoadmapMilestone[];
  required_certifications: string[];
  recommended_projects: string[];
}

export interface DreamJobReadiness {
  target_role: string;
  current_readiness: number;
  target_readiness: number;
  readiness_gap: number;
  completed_skills: string[];
  remaining_skills: MissingSkillItem[];
  required_projects: string[];
  required_certifications: string[];
  interview_readiness_score: number;
  next_best_action: string;
}

const SKILL_INTELLIGENCE_META: Record<
  string,
  {
    importance: MissingSkillItem['importance'];
    market_demand: MissingSkillItem['market_demand'];
    difficulty: MissingSkillItem['difficulty'];
    estimated_time: string;
    course: string;
  }
> = {
  Docker: {
    importance: 'High Priority',
    market_demand: 'High Market Demand',
    difficulty: 'Beginner',
    estimated_time: '2 Weeks',
    course: 'Docker & Containerized Microservices Essentials',
  },
  Kubernetes: {
    importance: 'Very High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Advanced',
    estimated_time: '1 Month',
    course: 'Production Kubernetes & GKE Deployment Track',
  },
  MLOps: {
    importance: 'Very High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Advanced',
    estimated_time: '4 Weeks',
    course: 'MLOps Specialization: Model Registry, Drift & CI/CD',
  },
  'Vector Search': {
    importance: 'Very High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Intermediate',
    estimated_time: '2 Weeks',
    course: 'Embeddings, FAISS & Vector Databases for RAG',
  },
  'Vector Databases': {
    importance: 'Very High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Intermediate',
    estimated_time: '2 Weeks',
    course: 'Hybrid Retrieval & Vector Indexing Mastery',
  },
  'Generative AI': {
    importance: 'Very High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Intermediate',
    estimated_time: '3 Weeks',
    course: 'Applied Generative AI & LLM Engineering with Gemini',
  },
  LangChain: {
    importance: 'High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Intermediate',
    estimated_time: '2 Weeks',
    course: 'Orchestrating Multi-Step LLM Agents & Tool Calling',
  },
  'Apache Kafka': {
    importance: 'Medium Priority',
    market_demand: 'Growing Demand',
    difficulty: 'Intermediate',
    estimated_time: '3 Weeks',
    course: 'Event-Driven Streaming Pipelines with Apache Kafka',
  },
  PyTorch: {
    importance: 'Very High Priority',
    market_demand: 'High Market Demand',
    difficulty: 'Intermediate',
    estimated_time: '4 Weeks',
    course: 'Deep Learning with PyTorch: Custom Training & Evaluation',
  },
  TypeScript: {
    importance: 'High Priority',
    market_demand: 'High Market Demand',
    difficulty: 'Beginner',
    estimated_time: '2 Weeks',
    course: 'Strict TypeScript for Full-Stack & Node.js Systems',
  },
  Terraform: {
    importance: 'High Priority',
    market_demand: 'High Market Demand',
    difficulty: 'Intermediate',
    estimated_time: '3 Weeks',
    course: 'Infrastructure as Code with Terraform on Cloud Run',
  },
  'System Design': {
    importance: 'High Priority',
    market_demand: 'Very High Market Demand',
    difficulty: 'Advanced',
    estimated_time: '4 Weeks',
    course: 'Distributed Systems, Caching & Scalable Architecture',
  },
  'CI/CD': {
    importance: 'High Priority',
    market_demand: 'High Market Demand',
    difficulty: 'Beginner',
    estimated_time: '1 Week',
    course: 'Automated Testing & Deployment Pipelines with GitHub Actions',
  },
};

export const CAREER_DEFINITIONS: CareerDefinition[] = [
  {
    title: 'AI/ML Engineer',
    aliases: ['AI Engineer', 'ML Engineer', 'Machine Learning Engineer'],
    requiredSkills: ['Python', 'PyTorch', 'Scikit-learn', 'FastAPI', 'Docker', 'MLOps', 'Vector Search', 'Kubernetes'],
    recommendedCertifications: [
      'DeepLearning.AI Machine Learning Specialization',
      'Google Cloud Professional Machine Learning Engineer',
    ],
    recommendedProjects: [
      'Semantic Document Q&A & RAG Evaluation Pipeline with Vector Search',
      'Model Drift Monitoring Service deployed with Docker & Kubernetes',
    ],
    roadmap: [
      'Build reproducible PyTorch/Scikit-learn training and evaluation pipelines',
      'Package inference APIs with clean schema validation and Docker',
      'Add MLOps experiment tracking, vector indexing, and latency benchmarks',
    ],
  },
  {
    title: 'Data Scientist',
    requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Statistics', 'A/B Testing', 'Feature Engineering', 'SHAP'],
    recommendedCertifications: [
      'IBM or DeepLearning.AI Applied Data Science Specialization',
      'Google Data Analytics Professional Certificate',
    ],
    recommendedProjects: [
      'Explainable Churn & Retention Modeling with SHAP Attribution',
      'Time-Series Demand Forecasting Study with Backtesting',
    ],
    roadmap: [
      'Strengthen statistical inference and hypothesis testing',
      'Practice tabular feature engineering and model explainability',
      'Publish reproducible analytical case studies',
    ],
  },
  {
    title: 'Data Analyst',
    requiredSkills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Cleaning'],
    recommendedCertifications: ['Microsoft Power BI Data Analyst Associate', 'Google Data Analytics Certificate'],
    recommendedProjects: [
      'Cohort Retention & Revenue Funnel SQL + BI Dashboard',
      'Automated Weekly KPI Anomaly Digest in Python',
    ],
    roadmap: [
      'Master SQL window functions, CTEs, and query tuning',
      'Design clear executive BI dashboards',
      'Translate metrics into concrete product recommendations',
    ],
  },
  {
    title: 'Python Developer',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'pytest', 'Docker', 'AsyncIO', 'Git', 'REST APIs'],
    recommendedCertifications: ['PCPP Certified Professional Python Programmer', 'Docker Certified Associate'],
    recommendedProjects: [
      'Async Task Queue & Rate-Limited REST API with FastAPI',
      'Automated Schema Validation & Reporting CLI Package',
    ],
    roadmap: [
      'Master typing, schema validation, and async concurrency',
      'Write >90% test coverage with fixtures and integration tests',
      'Deploy containerized APIs with structured logging',
    ],
  },
  {
    title: 'Full Stack Developer',
    requiredSkills: ['JavaScript', 'TypeScript', 'HTML5', 'CSS3', 'Bootstrap', 'React', 'Node.js', 'PostgreSQL'],
    recommendedCertifications: ['Meta Full-Stack Software Engineer Certificate', 'AWS Certified Developer'],
    recommendedProjects: [
      'Role-Based SaaS Workspace with Firebase Auth & Express API',
      'Accessible Data Explorer Dashboard with Responsive Layout',
    ],
    roadmap: [
      'Pair responsive interfaces with TypeScript modules',
      'Integrate REST APIs with robust loading and error states',
      'Optimize performance and WCAG accessibility',
    ],
  },
  {
    title: 'Backend Developer',
    requiredSkills: ['Node.js', 'TypeScript', 'Python', 'PostgreSQL', 'Redis', 'Docker', 'System Design', 'Authentication'],
    recommendedCertifications: ['PostgreSQL Associate Certification', 'Google Cloud Associate Cloud Engineer'],
    recommendedProjects: [
      'Distributed Rate Limiter & Idempotent Webhook Service',
      'Multi-Service API Gateway with Health Checks',
    ],
    roadmap: [
      'Master relational indexing, transactions, and caching',
      'Implement token verification and rate limiting',
      'Design automated CI/CD deployment workflows',
    ],
  },
  {
    title: 'Software Engineer',
    requiredSkills: ['Data Structures', 'Algorithms', 'Python', 'Java', 'Git', 'System Design', 'Testing', 'SQL'],
    recommendedCertifications: ['Google Associate Cloud Engineer', 'Oracle Java SE Programmer'],
    recommendedProjects: [
      'In-Memory Search Indexer with Benchmark Suite',
      'Open-Source Library Contribution with Automated Tests',
    ],
    roadmap: [
      'Practice algorithmic problem solving and complexity analysis',
      'Apply modular architecture and SOLID principles',
      'Strengthen automated testing and profiling',
    ],
  },
  {
    title: 'Cloud Engineer',
    requiredSkills: ['Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'Linux', 'CI/CD', 'IAM', 'Python'],
    recommendedCertifications: ['Google Cloud Associate Cloud Engineer', 'HashiCorp Certified Terraform Associate'],
    recommendedProjects: [
      'Terraform-Provisioned Cloud Run + Firestore Stack',
      'Automated Security & IAM Least-Privilege Audit Pipeline',
    ],
    roadmap: [
      'Codify infrastructure using Terraform',
      'Harden IAM permissions, secrets, and container images',
      'Implement structured monitoring and SLO alerts',
    ],
  },
  {
    title: 'Cybersecurity Analyst',
    requiredSkills: ['Linux', 'Networking', 'OWASP', 'Python', 'SIEM', 'IAM', 'Cloud Security', 'Vulnerability Scanning'],
    recommendedCertifications: ['CompTIA Security+', 'Google Cybersecurity Certificate'],
    recommendedProjects: [
      'Automated Cloud Misconfiguration & Dependency Scanner',
      'Log Anomaly Triage Playbook for Web APIs',
    ],
    roadmap: [
      'Master OWASP Top 10 and threat modeling',
      'Practice log correlation and network inspection',
      'Build automated security hygiene checks',
    ],
  },
  {
    title: 'Business Analyst',
    requiredSkills: ['SQL', 'Excel', 'Requirements Gathering', 'Process Modeling', 'Power BI', 'Stakeholder Communication', 'Statistics'],
    recommendedCertifications: ['IIBA ECBA Entry Certificate in Business Analysis', 'Microsoft Power BI Analyst'],
    recommendedProjects: [
      'SaaS Unit Economics & Cohort Sensitivity Model',
      'End-to-End Product Workflow & KPI Case Study',
    ],
    roadmap: [
      'Master SQL data extraction and spreadsheet modeling',
      'Author crisp PRDs and process flow diagrams',
      'Present data-backed decisions to stakeholders',
    ],
  },
];

export function resolveCareerDefinition(targetRole: string): CareerDefinition {
  const q = targetRole.trim().toLowerCase();
  return (
    CAREER_DEFINITIONS.find(
      (c) =>
        c.title.toLowerCase() === q ||
        (c.aliases || []).some((a) => a.toLowerCase() === q),
    ) || CAREER_DEFINITIONS[0]
  );
}

export function recommendCareers(
  technicalSkills: Record<string, string[]> | undefined,
  projects: Array<Record<string, unknown>> = [],
): CareerPathRecommendation[] {
  const flatSkills = new Set<string>();
  for (const list of Object.values(technicalSkills || {})) {
    if (Array.isArray(list)) {
      for (const skill of list) {
        const clean = String(skill || '').trim().toLowerCase();
        if (clean) flatSkills.add(clean);
      }
    }
  }

  const projectText = (projects || []).map((p) => JSON.stringify(p)).join(' ').toLowerCase();

  const results: CareerPathRecommendation[] = CAREER_DEFINITIONS.map((career) => {
    const req = career.requiredSkills;
    const matched = req.filter(
      (s) => flatSkills.has(s.toLowerCase()) || projectText.includes(s.toLowerCase()),
    );
    const missing = req.filter((s) => !matched.includes(s));
    const pct = req.length > 0 ? Math.round((matched.length / req.length) * 1000) / 10 : 0;

    const why = matched.length > 0
      ? `Matches ${matched.length} of ${req.length} core competencies (${matched.slice(0, 4).join(', ')}).`
      : 'Alternative career path available with foundational skill building.';

    return {
      title: career.title,
      matchPercentage: pct,
      whyRecommended: why,
      matchingSkills: matched,
      missingSkills: missing,
      recommendedProjects: career.recommendedProjects,
      roadmap: career.roadmap,
    };
  });

  results.sort((a, b) => b.matchPercentage - a.matchPercentage);
  return results;
}

function buildMissingSkillItem(skill: string, idx: number, career: CareerDefinition): MissingSkillItem {
  const meta = SKILL_INTELLIGENCE_META[skill];
  const priority: MissingSkillItem['priority'] = idx < 2 ? 'High' : idx < 4 ? 'Medium' : 'Low';
  const importance: MissingSkillItem['importance'] =
    meta?.importance ?? (idx === 0 ? 'Very High Priority' : idx < 3 ? 'High Priority' : 'Medium Priority');
  const market_demand: MissingSkillItem['market_demand'] =
    meta?.market_demand ?? (idx < 2 ? 'High Market Demand' : 'Growing Demand');
  const difficulty: MissingSkillItem['difficulty'] =
    meta?.difficulty ?? (idx < 2 ? 'Intermediate' : 'Beginner');
  const estimated_time = meta?.estimated_time ?? (idx < 2 ? '3 Weeks' : '2 Weeks');
  const course = meta?.course ?? `${skill} Applied Specialization & Official Documentation`;

  return {
    skill,
    priority,
    importance,
    market_demand,
    difficulty,
    estimated_time,
    course,
    project: career.recommendedProjects[idx % career.recommendedProjects.length],
  };
}

export function buildSkillGapReport(
  targetRole: string,
  existingSkills: string[],
  jobRequiredSkills: string[] = [],
): SkillGapReport {
  const career = resolveCareerDefinition(targetRole);

  const targetSkills = Array.from(new Set([...career.requiredSkills, ...jobRequiredSkills]));
  const existingLower = new Set(existingSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));

  const matched = targetSkills.filter((s) => existingLower.has(s.toLowerCase()));
  const missing = targetSkills.filter((s) => !existingLower.has(s.toLowerCase()));

  const missingItems: MissingSkillItem[] = missing.map((skill, idx) =>
    buildMissingSkillItem(skill, idx, career),
  );

  const topGap = missing.length ? missing.slice(0, 2).join(', ') : career.requiredSkills[0];
  const midGap = missing.length > 2 ? missing.slice(2, 4).join(', ') : 'automated testing & documentation';

  const focus0 = missingItems[0]?.skill || career.requiredSkills[0];
  const focus1 = missingItems[1]?.skill || career.requiredSkills[1];
  const focus2 = missingItems[2]?.skill || career.requiredSkills[2] || 'System Design';
  const focus3 = missingItems[3]?.skill || 'CI/CD & Testing';

  const weeklyPlan: WeeklyRoadmapMilestone[] = [
    {
      id: 'w1',
      week: 1,
      phase: '30-Day',
      title: `Core Foundations in ${focus0}`,
      focus_skill: focus0,
      course: missingItems[0]?.course || `${focus0} Fundamentals`,
      project: 'Environment setup & baseline benchmark repository',
      practice_task: `Complete 3 hands-on exercises implementing ${focus0} workflows`,
      interview_prep: `Review 10 core architecture & debugging questions on ${focus0}`,
    },
    {
      id: 'w2',
      week: 2,
      phase: '30-Day',
      title: `Applied Practice & Packaging (${focus1})`,
      focus_skill: focus1,
      course: missingItems[1]?.course || `${focus1} Practical Guide`,
      project: `Containerize & validate starter service with ${focus0}`,
      practice_task: 'Write clean modular functions with automated schema & unit tests',
      interview_prep: 'Practice explaining trade-offs from your starter implementation',
    },
    {
      id: 'w3',
      week: 3,
      phase: '30-Day',
      title: 'Metric Audit & Resume Refactoring',
      focus_skill: matched[0] || career.requiredSkills[0],
      course: 'Technical Documentation & Portfolio Storytelling',
      project: 'Upgrade 2 existing resume projects with latency/accuracy benchmarks',
      practice_task: 'Document README architecture diagrams & reproducible scripts',
      interview_prep: '2 behavioral STAR stories anchored on quantified project impact',
    },
    {
      id: 'w4',
      week: 4,
      phase: '30-Day',
      title: '30-Day Milestone Check & Mini-Capstone',
      focus_skill: focus0,
      course: 'Capstone Review Checklist',
      project: `Publish tested ${focus0} + ${focus1} starter module on GitHub`,
      practice_task: 'Pass self-assessment quiz & code linting checks',
      interview_prep: 'Timed 30-minute coding + design walkthrough',
    },
    {
      id: 'w5',
      week: 5,
      phase: '60-Day',
      title: `Flagship Build Kickoff: ${career.title}`,
      focus_skill: focus2,
      course: missingItems[2]?.course || `${focus2} Production Patterns`,
      project: career.recommendedProjects[0],
      practice_task: 'Design API contracts, data pipeline, and evaluation metrics',
      interview_prep: 'System design whiteboarding for end-to-end data/model flow',
    },
    {
      id: 'w6',
      week: 6,
      phase: '60-Day',
      title: `Production Integration & ${focus3}`,
      focus_skill: focus3,
      course: missingItems[3]?.course || `${focus3} Deep Dive`,
      project: `Integrate ${focus2} & ${focus3} into flagship project`,
      practice_task: 'Add error handling, logging, and automated CI workflow',
      interview_prep: 'Walk through failure modes, retries, and latency bottlenecks',
    },
    {
      id: 'w7',
      week: 7,
      phase: '60-Day',
      title: 'Cloud Deployment & Load Testing',
      focus_skill: 'Cloud Deployment',
      course: 'Cloud Run / Kubernetes Deployment Workshop',
      project: 'Deploy live endpoint with health checks and evaluation report',
      practice_task: 'Run load benchmark and capture p95 response latency',
      interview_prep: 'Deep-dive technical mock round focused on deployed project',
    },
    {
      id: 'w8',
      week: 8,
      phase: '60-Day',
      title: '60-Day Portfolio & Certification Prep',
      focus_skill: career.recommendedCertifications[0] || focus1,
      course: career.recommendedCertifications[0] || 'Role Certification Practice Labs',
      project: 'Complete practice exam & polish flagship repository demo video/docs',
      practice_task: 'Fix edge-case bugs and validate >= 85% test coverage',
      interview_prep: 'Peer or AI Coach architecture review session',
    },
    {
      id: 'w9',
      week: 9,
      phase: '90-Day',
      title: 'Secondary Differentiator Project',
      focus_skill: career.requiredSkills[career.requiredSkills.length - 1],
      course: 'Advanced Role Specialization Labs',
      project: career.recommendedProjects[career.recommendedProjects.length - 1],
      practice_task: 'Build monitoring/evaluation dashboard around real data',
      interview_prep: 'Solve 8 role-relevant coding & SQL/ML scenario prompts',
    },
    {
      id: 'w10',
      week: 10,
      phase: '90-Day',
      title: `Technical Interview Sprint (${career.title})`,
      focus_skill: 'Technical Interviews',
      course: `${career.title} Interview Playbook`,
      project: 'Synthesize 1-page architecture cheat sheets for top 2 projects',
      practice_task: 'Complete 3 timed mock technical & system design interviews',
      interview_prep: 'Practice explaining model choices, scaling, and trade-offs',
    },
    {
      id: 'w11',
      week: 11,
      phase: '90-Day',
      title: 'Resume Alignment & Eligibility Audit',
      focus_skill: 'Job Readiness',
      course: 'ATS & Evidence-Based Resume Calibration',
      project: 'Re-run AI Resume Analysis to verify >= 80% Eligible Now status',
      practice_task: 'Update portfolio links and Skills Tracker stages to Mastered',
      interview_prep: 'Final behavioral & salary/scope negotiation prep',
    },
    {
      id: 'w12',
      week: 12,
      phase: '90-Day',
      title: 'Targeted Applications & Referral Outreach',
      focus_skill: 'Job Search Execution',
      course: 'Targeted Outreach & Application Strategy',
      project: 'Apply to top 8 Eligible Now & stretch roles with verified resume',
      practice_task: 'Track application statuses and tailor cover notes per company',
      interview_prep: 'Company-specific pre-interview briefing with AI Career Coach',
    },
  ];

  return {
    target_role: career.title,
    existing_skills: matched,
    missing_skills: missingItems,
    roadmap_30: [
      `Focus on high-priority skill fundamentals: ${topGap}.`,
      'Audit existing resume projects to add quantified performance or accuracy outcomes.',
      `Complete structured exercises covering ${career.requiredSkills[0]} and ${career.requiredSkills[1]}.`,
    ],
    roadmap_60: [
      `Build and document flagship project: ${career.recommendedProjects[0]}.`,
      `Integrate ${midGap} with clean version control and unit tests.`,
      career.roadmap[1],
    ],
    roadmap_90: [
      `Ship secondary portfolio project: ${career.recommendedProjects[career.recommendedProjects.length - 1]}.`,
      `Practice role-specific technical interviews tailored for ${career.title}.`,
      'Apply directly to matched roles through authorized job feeds with verified resume.',
    ],
    weekly_plan: weeklyPlan,
    required_certifications: career.recommendedCertifications,
    recommended_projects: career.recommendedProjects,
  };
}

export function computeDreamJobReadiness(params: {
  targetRole: string;
  existingSkills: string[];
  certifications?: string[];
  projectsCount?: number;
  skillProficiencyMap?: Record<string, number>;
  completedMilestoneCount?: number;
}): DreamJobReadiness {
  const {
    targetRole,
    existingSkills,
    certifications = [],
    projectsCount = 0,
    skillProficiencyMap = {},
    completedMilestoneCount = 0,
  } = params;

  const career = resolveCareerDefinition(targetRole);
  const existingLower = new Set(existingSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const report = buildSkillGapReport(career.title, existingSkills);

  let skillScoreAcc = 0;
  const completedSkills: string[] = [];
  for (const req of career.requiredSkills) {
    const tracked =
      skillProficiencyMap[req] ??
      skillProficiencyMap[req.toLowerCase()] ??
      (existingLower.has(req.toLowerCase()) ? 85 : 0);
    if (existingLower.has(req.toLowerCase()) || tracked >= 75) {
      completedSkills.push(req);
    }
    skillScoreAcc += Math.min(100, Math.max(0, tracked));
  }

  const avgSkillScore =
    career.requiredSkills.length > 0 ? skillScoreAcc / career.requiredSkills.length : 0;
  const projectScore = Math.min(100, projectsCount * 32 + completedMilestoneCount * 4);
  const certScore = certifications.length > 0 ? Math.min(100, 65 + certifications.length * 18) : 25;

  const currentReadiness = Math.min(
    99,
    Math.round((avgSkillScore * 0.55 + projectScore * 0.30 + certScore * 0.15) * 10) / 10,
  );
  const targetReadiness = 90;
  const readinessGap = Math.max(0, Math.round((targetReadiness - currentReadiness) * 10) / 10);

  const interviewReadinessScore = Math.min(
    98,
    Math.round((currentReadiness * 0.72 + Math.min(100, projectsCount * 25) * 0.28) * 10) / 10,
  );

  const nextSkill = report.missing_skills[0];
  const nextBestAction = nextSkill
    ? `Complete ${nextSkill.skill} (${nextSkill.estimated_time}) and apply it inside "${career.recommendedProjects[0]}" to gain +10–14% readiness.`
    : `You cover all core ${career.title} skills! Complete a timed mock interview and apply to top 80%+ matches.`;

  return {
    target_role: career.title,
    current_readiness: currentReadiness,
    target_readiness: targetReadiness,
    readiness_gap: readinessGap,
    completed_skills: completedSkills,
    remaining_skills: report.missing_skills,
    required_projects: career.recommendedProjects,
    required_certifications: career.recommendedCertifications,
    interview_readiness_score: interviewReadinessScore,
    next_best_action: nextBestAction,
  };
}
