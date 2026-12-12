export interface ParameterScore {
  available: boolean;
  score: number | null;
  confidence: number;
  evidence: string;
}

export interface ScoringWeights {
  projects: number;
  technicalSkills: number;
  academic: number;
  experience: number;
  achievements: number;
  certifications: number;
  participation: number;
}

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  projects: 30,
  technicalSkills: 25,
  academic: 15,
  experience: 10,
  achievements: 10,
  certifications: 5,
  participation: 5,
};

export const PARAM_LABELS: Record<keyof ScoringWeights, string> = {
  projects: 'Projects',
  technicalSkills: 'Technical Skills',
  academic: 'Academic Performance',
  experience: 'Internships & Experience',
  achievements: 'Achievements',
  certifications: 'Certifications',
  participation: 'Participation',
};

export function computeExplainableScore(
  rawEvaluations: Record<string, Record<string, unknown>> | undefined,
  weights?: Partial<ScoringWeights> | null,
): {
  overallScore: number;
  scoreExplanation: string;
  parameterScores: Record<string, ParameterScore>;
} {
  const effectiveWeights: ScoringWeights = {
    ...DEFAULT_SCORING_WEIGHTS,
    ...(weights ?? {}),
  };

  const normalizedParams: Record<string, ParameterScore> = {};
  let weightedSum = 0;
  let availableWeight = 0;
  const formulaParts: string[] = [];

  for (const [key, label] of Object.entries(PARAM_LABELS) as Array<[keyof ScoringWeights, string]>) {
    const entry = rawEvaluations && typeof rawEvaluations === 'object' ? rawEvaluations[key] : undefined;
    const available = Boolean(entry?.available);
    const rawScore = entry?.score;
    const rawConfidence = typeof entry?.confidence === 'number' ? entry.confidence : Number(entry?.confidence ?? 0);
    const evidence = typeof entry?.evidence === 'string' && entry.evidence.trim()
      ? entry.evidence
      : 'Unavailable in resume';

    if (available && typeof rawScore === 'number' && Number.isFinite(rawScore)) {
      const clampedScore = Math.round(Math.max(0, Math.min(100, rawScore)) * 10) / 10;
      const weightVal = Math.max(0, Number(effectiveWeights[key] ?? 0));
      weightedSum += clampedScore * weightVal;
      availableWeight += weightVal;
      formulaParts.push(`${label} (${clampedScore.toFixed(0)} × ${weightVal.toFixed(0)}%)`);
      normalizedParams[key] = {
        available: true,
        score: clampedScore,
        confidence: Math.round(Math.max(0, Math.min(1, Number.isFinite(rawConfidence) ? rawConfidence : 0)) * 100) / 100,
        evidence,
      };
    } else {
      normalizedParams[key] = {
        available: false,
        score: null,
        confidence: 0,
        evidence,
      };
    }
  }

  if (availableWeight <= 0) {
    return {
      overallScore: 0,
      scoreExplanation: 'No evaluated parameters available to compute a composite score.',
      parameterScores: normalizedParams,
    };
  }

  const overallScore = Math.round((weightedSum / availableWeight) * 10) / 10;
  const scoreExplanation =
    `Calculated across ${availableWeight.toFixed(0)}% available weight ` +
    '(unavailable parameters excluded rather than zeroed): ' +
    `${formulaParts.join(' + ')} ÷ ${availableWeight.toFixed(0)}% = ${overallScore.toFixed(1)}/100.`;

  return {
    overallScore,
    scoreExplanation,
    parameterScores: normalizedParams,
  };
}
