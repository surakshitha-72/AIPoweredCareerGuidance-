export interface TrendingSkillMetric {
  skill: string;
  category: 'AI & GenAI' | 'Cloud & MLOps' | 'Data Engineering' | 'Full Stack';
  demand_score: number;
  growth_rate: string;
  market_demand: 'Very High Market Demand' | 'High Market Demand' | 'Growing Demand';
  open_roles_count: number;
  learning_time: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  top_platforms: string[];
}

export interface MarketPlatformMetric {
  platform: string;
  active_roles: number;
  top_role: string;
  velocity: string;
  avg_fit_benchmark: number;
}

export interface HeatmapCell {
  role: string;
  scores: Record<string, number>;
}

export interface MarketIntelligenceSnapshot {
  generated_at: string;
  pulse_cycle: number;
  platforms_monitored: string[];
  platform_metrics: MarketPlatformMetric[];
  trending_skills: TrendingSkillMetric[];
  heatmap_skills: string[];
  demand_heatmap: HeatmapCell[];
  market_alerts: Array<{
    id: string;
    type: 'trending_skill' | 'demand_shift' | 'new_roles';
    title: string;
    message: string;
  }>;
}

export const MONITORED_PLATFORMS = [
  'LinkedIn',
  'Indeed',
  'Naukri',
  'Glassdoor',
  'Wellfound',
  'Google Careers',
  'Microsoft Careers',
  'Amazon Careers',
];

const BASE_TRENDING_SKILLS: TrendingSkillMetric[] = [
  {
    skill: 'Generative AI',
    category: 'AI & GenAI',
    demand_score: 96,
    growth_rate: '+48% QoQ',
    market_demand: 'Very High Market Demand',
    open_roles_count: 14820,
    learning_time: '3 Weeks',
    difficulty: 'Intermediate',
    top_platforms: ['LinkedIn', 'Google Careers', 'Microsoft Careers', 'Wellfound'],
  },
  {
    skill: 'LangChain',
    category: 'AI & GenAI',
    demand_score: 91,
    growth_rate: '+41% QoQ',
    market_demand: 'Very High Market Demand',
    open_roles_count: 9340,
    learning_time: '2 Weeks',
    difficulty: 'Intermediate',
    top_platforms: ['LinkedIn', 'Wellfound', 'Indeed'],
  },
  {
    skill: 'Vector Databases',
    category: 'AI & GenAI',
    demand_score: 89,
    growth_rate: '+37% QoQ',
    market_demand: 'Very High Market Demand',
    open_roles_count: 8620,
    learning_time: '2 Weeks',
    difficulty: 'Intermediate',
    top_platforms: ['LinkedIn', 'Amazon Careers', 'Wellfound'],
  },
  {
    skill: 'MLOps',
    category: 'Cloud & MLOps',
    demand_score: 92,
    growth_rate: '+34% QoQ',
    market_demand: 'Very High Market Demand',
    open_roles_count: 11250,
    learning_time: '4 Weeks',
    difficulty: 'Advanced',
    top_platforms: ['Google Careers', 'Amazon Careers', 'Naukri', 'Glassdoor'],
  },
  {
    skill: 'Kubernetes',
    category: 'Cloud & MLOps',
    demand_score: 90,
    growth_rate: '+26% QoQ',
    market_demand: 'Very High Market Demand',
    open_roles_count: 13410,
    learning_time: '1 Month',
    difficulty: 'Advanced',
    top_platforms: ['Google Careers', 'Microsoft Careers', 'Amazon Careers', 'LinkedIn'],
  },
  {
    skill: 'Docker',
    category: 'Cloud & MLOps',
    demand_score: 88,
    growth_rate: '+22% QoQ',
    market_demand: 'High Market Demand',
    open_roles_count: 16200,
    learning_time: '2 Weeks',
    difficulty: 'Beginner',
    top_platforms: ['LinkedIn', 'Indeed', 'Naukri', 'Wellfound'],
  },
  {
    skill: 'RAG Systems',
    category: 'AI & GenAI',
    demand_score: 93,
    growth_rate: '+52% QoQ',
    market_demand: 'Very High Market Demand',
    open_roles_count: 7850,
    learning_time: '2 Weeks',
    difficulty: 'Intermediate',
    top_platforms: ['LinkedIn', 'Microsoft Careers', 'Wellfound'],
  },
  {
    skill: 'Apache Kafka',
    category: 'Data Engineering',
    demand_score: 79,
    growth_rate: '+19% QoQ',
    market_demand: 'Growing Demand',
    open_roles_count: 6890,
    learning_time: '3 Weeks',
    difficulty: 'Intermediate',
    top_platforms: ['Amazon Careers', 'Indeed', 'Naukri'],
  },
  {
    skill: 'TypeScript',
    category: 'Full Stack',
    demand_score: 86,
    growth_rate: '+24% QoQ',
    market_demand: 'High Market Demand',
    open_roles_count: 15430,
    learning_time: '2 Weeks',
    difficulty: 'Beginner',
    top_platforms: ['LinkedIn', 'Wellfound', 'Glassdoor'],
  },
  {
    skill: 'PyTorch',
    category: 'AI & GenAI',
    demand_score: 87,
    growth_rate: '+29% QoQ',
    market_demand: 'High Market Demand',
    open_roles_count: 10240,
    learning_time: '4 Weeks',
    difficulty: 'Intermediate',
    top_platforms: ['Google Careers', 'Microsoft Careers', 'LinkedIn'],
  },
];

const HEATMAP_SKILLS = [
  'Python',
  'Generative AI',
  'RAG Systems',
  'Docker',
  'Kubernetes',
  'MLOps',
  'Vector Databases',
  'TypeScript',
];

const BASE_HEATMAP: HeatmapCell[] = [
  {
    role: 'AI Engineer',
    scores: {
      Python: 98,
      'Generative AI': 96,
      'RAG Systems': 95,
      Docker: 84,
      Kubernetes: 78,
      MLOps: 89,
      'Vector Databases': 92,
      TypeScript: 58,
    },
  },
  {
    role: 'ML Engineer',
    scores: {
      Python: 97,
      'Generative AI': 86,
      'RAG Systems': 82,
      Docker: 90,
      Kubernetes: 88,
      MLOps: 95,
      'Vector Databases': 80,
      TypeScript: 42,
    },
  },
  {
    role: 'Data Scientist',
    scores: {
      Python: 96,
      'Generative AI': 76,
      'RAG Systems': 68,
      Docker: 64,
      Kubernetes: 45,
      MLOps: 72,
      'Vector Databases': 61,
      TypeScript: 35,
    },
  },
  {
    role: 'Full Stack Developer',
    scores: {
      Python: 74,
      'Generative AI': 71,
      'RAG Systems': 66,
      Docker: 85,
      Kubernetes: 68,
      MLOps: 48,
      'Vector Databases': 64,
      TypeScript: 96,
    },
  },
  {
    role: 'Cloud / MLOps Engineer',
    scores: {
      Python: 82,
      'Generative AI': 65,
      'RAG Systems': 58,
      Docker: 98,
      Kubernetes: 97,
      MLOps: 96,
      'Vector Databases': 69,
      TypeScript: 52,
    },
  },
];

let currentPulseCycle = 1;

export function getMarketIntelligenceSnapshot(cycleOverride?: number): MarketIntelligenceSnapshot {
  const cycle = cycleOverride ?? currentPulseCycle;
  const shift = (cycle - 1) % 3;

  const trendingSkills = BASE_TRENDING_SKILLS.map((item, idx) => {
    const delta = ((idx + shift) % 3) - 1;
    const adjustedScore = Math.max(70, Math.min(99, item.demand_score + (shift > 0 ? delta * 2 : 0)));
    return {
      ...item,
      demand_score: adjustedScore,
      open_roles_count: item.open_roles_count + shift * (140 + idx * 35),
    };
  }).sort((a, b) => b.demand_score - a.demand_score);

  const platformMetrics: MarketPlatformMetric[] = [
    { platform: 'LinkedIn', active_roles: 4820 + shift * 95, top_role: 'AI Engineer', velocity: '+18% this week', avg_fit_benchmark: 78 },
    { platform: 'Google Careers', active_roles: 920 + shift * 18, top_role: 'ML Engineer', velocity: '+24% AI hiring', avg_fit_benchmark: 82 },
    { platform: 'Microsoft Careers', active_roles: 1140 + shift * 22, top_role: 'Applied AI Engineer', velocity: '+21% Copilot stack', avg_fit_benchmark: 80 },
    { platform: 'Amazon Careers', active_roles: 1380 + shift * 30, top_role: 'Cloud & ML Engineer', velocity: '+16% AWS/Bedrock', avg_fit_benchmark: 77 },
    { platform: 'Indeed', active_roles: 3910 + shift * 70, top_role: 'Data Scientist', velocity: '+12% hybrid roles', avg_fit_benchmark: 74 },
    { platform: 'Naukri', active_roles: 5240 + shift * 110, top_role: 'Python / AI Developer', velocity: '+15% India tech', avg_fit_benchmark: 76 },
    { platform: 'Glassdoor', active_roles: 2150 + shift * 40, top_role: 'Full Stack Engineer', velocity: '+11% salary transparency', avg_fit_benchmark: 75 },
    { platform: 'Wellfound', active_roles: 1640 + shift * 52, top_role: 'Founding AI Engineer', velocity: '+31% GenAI startups', avg_fit_benchmark: 79 },
  ];

  const demandHeatmap = BASE_HEATMAP.map((row, rIdx) => {
    const updatedScores: Record<string, number> = {};
    for (const skill of HEATMAP_SKILLS) {
      const baseVal = row.scores[skill] ?? 50;
      const bump = shift > 0 && (skill === 'Generative AI' || skill === 'RAG Systems') ? Math.min(99, baseVal + shift) : baseVal;
      updatedScores[skill] = Math.max(25, Math.min(99, bump + (shift > 0 && rIdx === shift ? 1 : 0)));
    }
    return {
      role: row.role,
      scores: updatedScores,
    };
  });

  const topTrend = trendingSkills[0];
  const secondTrend = trendingSkills[1];

  return {
    generated_at: new Date().toISOString(),
    pulse_cycle: cycle,
    platforms_monitored: MONITORED_PLATFORMS,
    platform_metrics: platformMetrics,
    trending_skills: trendingSkills,
    heatmap_skills: HEATMAP_SKILLS,
    demand_heatmap: demandHeatmap,
    market_alerts: [
      {
        id: `alert_trend_${cycle}`,
        type: 'trending_skill',
        title: `${topTrend.skill} leads global hiring demand (${topTrend.growth_rate})`,
        message: `${topTrend.open_roles_count.toLocaleString()} open roles now require ${topTrend.skill} and ${secondTrend.skill} across LinkedIn, Google Careers, and Wellfound.`,
      },
      {
        id: `alert_roles_${cycle}`,
        type: 'new_roles',
        title: 'High-growth AI & MLOps openings refreshed across 8 platforms',
        message: 'Market demand for RAG Systems (+52%) and MLOps (+34%) increased readiness weight for production deployment projects.',
      },
    ],
  };
}

export function refreshMarketPulse(): MarketIntelligenceSnapshot {
  currentPulseCycle += 1;
  return getMarketIntelligenceSnapshot(currentPulseCycle);
}
