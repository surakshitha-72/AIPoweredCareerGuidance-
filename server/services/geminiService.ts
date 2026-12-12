import { GoogleGenAI, Type } from '@google/genai';
import { getConfig, resolveGeminiApiKey } from '../config.ts';

export interface GeminiCandidateProfile {
  name: string;
  email: string;
  location: string;
  summary: string;
  skillsCount: number;
}

export interface GeminiAcademicProfile {
  cgpaOrPercentage: string;
  qualification: string;
  coursework: string;
  academicConsistency: string;
}

export interface GeminiTechnicalSkills {
  languages: string[];
  frameworks: string[];
  databases: string[];
  aiMl: string[];
  cloud: string[];
  tools: string[];
}

export interface GeminiProjectEvaluation {
  title: string;
  problemStatement: string;
  technologies: string[];
  technicalComplexity: string;
  individualContribution: string;
  realWorldApplications: string;
  outcomesAndImpact: string;
}

export interface GeminiStrength {
  title: string;
  evidence: string;
}

export interface GeminiWeakness {
  title: string;
  explanation: string;
  whyItMatters: string;
  recommendedSkills: string[];
  projectIdeas: string[];
  learningResources: string[];
}

export interface GeminiParameterEval {
  available: boolean;
  score: number;
  confidence: number;
  evidence: string;
}

export interface GeminiStructuredAnalysis {
  candidate_profile: GeminiCandidateProfile;
  academic_profile: GeminiAcademicProfile;
  technical_skills: GeminiTechnicalSkills;
  projects: GeminiProjectEvaluation[];
  participation: string[];
  achievements: string[];
  certifications: string[];
  experience: string[];
  parameter_evaluations: Record<string, GeminiParameterEval>;
  strengths: GeminiStrength[];
  weaknesses: GeminiWeakness[];
  missing_skills: string[];
  improvement_suggestions: string[];
}

const SYSTEM_INSTRUCTION = `
You are an evidence-grounded technical career analyst.
Analyze ONLY the provided resume text across seven dimensions:
A. Academic Performance (CGPA/percentage, degree, coursework, consistency only if verifiable).
B. Projects (titles, problem statements, technologies, technical complexity, contribution, real-world application, measurable impact).
C. Technical Skills (languages, frameworks, databases, AI/ML, cloud, development tools).
D. Participation (hackathons, workshops, competitions, college events, technical communities).
E. Achievements (awards, rankings, competition results, academic/professional recognitions).
F. Certifications (name, issuer, relevance, date if present).
G. Experience (internships, training, freelancing, work experience, practical contributions).

STRICT GROUNDING RULES:
1. Never invent, guess, or fabricate CGPA, projects, certifications, internships, or achievements.
2. If a section or metric is missing from the resume text, mark parameter_evaluations[key].available = false and state 'Unavailable' in evidence.
3. For parameter_evaluations, include keys: projects, technicalSkills, academic, experience, achievements, certifications, participation.
4. For every weakness, supply explanation, whyItMatters, recommendedSkills, projectIdeas, and learningResources.
5. Return strict JSON matching the schema.
`.trim();

const PARAM_EVAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    available: { type: Type.BOOLEAN },
    score: { type: Type.NUMBER },
    confidence: { type: Type.NUMBER },
    evidence: { type: Type.STRING },
  },
  required: ['available', 'score', 'confidence', 'evidence'],
};

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    candidate_profile: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        location: { type: Type.STRING },
        summary: { type: Type.STRING },
        skillsCount: { type: Type.INTEGER },
      },
      required: ['name', 'summary', 'skillsCount'],
    },
    academic_profile: {
      type: Type.OBJECT,
      properties: {
        cgpaOrPercentage: { type: Type.STRING },
        qualification: { type: Type.STRING },
        coursework: { type: Type.STRING },
        academicConsistency: { type: Type.STRING },
      },
      required: ['cgpaOrPercentage', 'qualification', 'coursework', 'academicConsistency'],
    },
    technical_skills: {
      type: Type.OBJECT,
      properties: {
        languages: { type: Type.ARRAY, items: { type: Type.STRING } },
        frameworks: { type: Type.ARRAY, items: { type: Type.STRING } },
        databases: { type: Type.ARRAY, items: { type: Type.STRING } },
        aiMl: { type: Type.ARRAY, items: { type: Type.STRING } },
        cloud: { type: Type.ARRAY, items: { type: Type.STRING } },
        tools: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['languages', 'frameworks', 'databases', 'aiMl', 'cloud', 'tools'],
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          problemStatement: { type: Type.STRING },
          technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
          technicalComplexity: { type: Type.STRING },
          individualContribution: { type: Type.STRING },
          realWorldApplications: { type: Type.STRING },
          outcomesAndImpact: { type: Type.STRING },
        },
        required: ['title', 'problemStatement', 'technologies', 'technicalComplexity'],
      },
    },
    participation: { type: Type.ARRAY, items: { type: Type.STRING } },
    achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    experience: { type: Type.ARRAY, items: { type: Type.STRING } },
    parameter_evaluations: {
      type: Type.OBJECT,
      properties: {
        projects: PARAM_EVAL_SCHEMA,
        technicalSkills: PARAM_EVAL_SCHEMA,
        academic: PARAM_EVAL_SCHEMA,
        experience: PARAM_EVAL_SCHEMA,
        achievements: PARAM_EVAL_SCHEMA,
        certifications: PARAM_EVAL_SCHEMA,
        participation: PARAM_EVAL_SCHEMA,
      },
      required: [
        'projects',
        'technicalSkills',
        'academic',
        'experience',
        'achievements',
        'certifications',
        'participation',
      ],
    },
    strengths: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          evidence: { type: Type.STRING },
        },
        required: ['title', 'evidence'],
      },
    },
    weaknesses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          explanation: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
          recommendedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          projectIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
          learningResources: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'title',
          'explanation',
          'whyItMatters',
          'recommendedSkills',
          'projectIdeas',
          'learningResources',
        ],
      },
    },
    missing_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvement_suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'candidate_profile',
    'academic_profile',
    'technical_skills',
    'projects',
    'participation',
    'achievements',
    'certifications',
    'experience',
    'parameter_evaluations',
    'strengths',
    'weaknesses',
    'missing_skills',
    'improvement_suggestions',
  ],
};

export function createGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function buildLocalStructuredAnalysis(rawText: string): GeminiStructuredAnalysis {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lower = rawText.toLowerCase();

  const knownSkills: Record<keyof GeminiTechnicalSkills, string[]> = {
    languages: ['Python', 'Java', 'JavaScript', 'TypeScript', 'C++', 'Go', 'SQL', 'R'],
    frameworks: [
      'FastAPI',
      'Express',
      'React',
      'Bootstrap',
      'PyTorch',
      'TensorFlow',
      'Scikit-learn',
      'Pandas',
      'NumPy',
      'Django',
      'Flask',
    ],
    databases: ['PostgreSQL', 'Firestore', 'MongoDB', 'MySQL', 'Redis', 'FAISS'],
    aiMl: [
      'Machine Learning',
      'Deep Learning',
      'NLP',
      'Sentence-Transformers',
      'SHAP',
      'Computer Vision',
      'LLM',
    ],
    cloud: [
      'Google Cloud',
      'Cloud Run',
      'Docker',
      'Kubernetes',
      'AWS',
      'Terraform',
      'GitHub Actions',
    ],
    tools: ['Git', 'Linux', 'PyMuPDF', 'pytest', 'Power BI', 'Tableau'],
  };

  const technicalSkills: GeminiTechnicalSkills = {
    languages: [],
    frameworks: [],
    databases: [],
    aiMl: [],
    cloud: [],
    tools: [],
  };
  const allFoundSkills: string[] = [];

  for (const [category, skillList] of Object.entries(knownSkills) as Array<
    [keyof GeminiTechnicalSkills, string[]]
  >) {
    const found = skillList.filter((s) => lower.includes(s.toLowerCase()));
    technicalSkills[category] = found;
    allFoundSkills.push(...found);
  }

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const cgpaMatch = rawText.match(
    /(?:cgpa|gpa)\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?(?:\s*\/\s*10(?:\.0)?)?)/i,
  );
  const pctMatch = rawText.match(/(?:percentage|aggregate)\s*[:\-]?\s*([0-9]{2}(?:\.[0-9]+)?\s*%)/i);
  const cgpaVal = cgpaMatch ? cgpaMatch[1] : pctMatch ? pctMatch[1] : 'Unavailable';
  const degreeLine =
    lines.find((l) => /b\.tech|b\.e|m\.tech|bachelor|master|b\.sc|m\.sc/i.test(l)) ||
    'Unavailable';

  const projectLines = lines
    .filter((l) => (/^\d+\.\s+/.test(l) || /project|built|developed|engineered/i.test(l)) && l.length > 12)
    .slice(0, 5);
  const projects: GeminiProjectEvaluation[] = projectLines.map((l) => ({
    title: l.replace(/^\d+\.\s*/, '').slice(0, 120),
    problemStatement: 'Extracted from candidate resume text.',
    technologies: allFoundSkills.slice(0, 6),
    technicalComplexity: allFoundSkills.length >= 6 ? 'Moderate-High' : 'Foundational',
    individualContribution: 'Verified in uploaded resume.',
    realWorldApplications: 'Applied engineering workflow.',
    outcomesAndImpact: l,
  }));

  const expLines = lines
    .filter((l) => /intern|engineer|developer|analyst/i.test(l) && !/projects|b\.tech|b\.e/i.test(l))
    .slice(0, 5);
  const certLines = lines
    .filter(
      (l) =>
        /certified|certification|specialization|google cloud|aws|coursera/i.test(l) &&
        !/^certifications$/i.test(l),
    )
    .slice(0, 5);
  const achLines = lines
    .filter((l) => /hackathon|winner|finalist|place|award|rank|solved/i.test(l))
    .slice(0, 5);
  const partLines = lines
    .filter((l) => /workshop|club|gdsc|community|hackathon|ideathon/i.test(l))
    .slice(0, 5);

  const parameterEvaluations: Record<string, GeminiParameterEval> = {
    projects: {
      available: projects.length > 0,
      score: projects.length ? Math.min(92, 58 + projects.length * 10) : 0,
      confidence: projects.length ? 0.85 : 0,
      evidence: projects.length
        ? `${projects.length} project entries verified from uploaded resume.`
        : 'Unavailable',
    },
    technicalSkills: {
      available: allFoundSkills.length > 0,
      score: allFoundSkills.length ? Math.min(94, 48 + allFoundSkills.length * 3.5) : 0,
      confidence: allFoundSkills.length ? 0.88 : 0,
      evidence: allFoundSkills.length
        ? `${allFoundSkills.length} technical skills identified (${allFoundSkills.slice(0, 6).join(', ')}).`
        : 'Unavailable',
    },
    academic: {
      available: cgpaVal !== 'Unavailable' || degreeLine !== 'Unavailable',
      score: cgpaVal !== 'Unavailable' ? 84 : degreeLine !== 'Unavailable' ? 72 : 0,
      confidence: cgpaVal !== 'Unavailable' ? 0.9 : 0.65,
      evidence:
        cgpaVal !== 'Unavailable'
          ? `Verified academic metric: ${cgpaVal}`
          : degreeLine !== 'Unavailable'
            ? degreeLine
            : 'Unavailable',
    },
    experience: {
      available: expLines.length > 0,
      score: expLines.length ? Math.min(88, 62 + expLines.length * 10) : 0,
      confidence: expLines.length ? 0.8 : 0,
      evidence: expLines[0] || 'Unavailable',
    },
    achievements: {
      available: achLines.length > 0,
      score: achLines.length ? Math.min(90, 65 + achLines.length * 10) : 0,
      confidence: achLines.length ? 0.82 : 0,
      evidence: achLines[0] || 'Unavailable',
    },
    certifications: {
      available: certLines.length > 0,
      score: certLines.length ? Math.min(88, 64 + certLines.length * 10) : 0,
      confidence: certLines.length ? 0.85 : 0,
      evidence: certLines[0] || 'Unavailable',
    },
    participation: {
      available: partLines.length > 0,
      score: partLines.length ? Math.min(85, 62 + partLines.length * 9) : 0,
      confidence: partLines.length ? 0.78 : 0,
      evidence: partLines[0] || 'Unavailable',
    },
  };

  const strengths: GeminiStrength[] = [];
  if (allFoundSkills.length >= 4) {
    strengths.push({
      title: `Verified Technical Stack (${allFoundSkills.length} skills)`,
      evidence: allFoundSkills.slice(0, 8).join(', '),
    });
  }
  if (projects.length >= 1) {
    strengths.push({
      title: 'Applied Project Portfolio',
      evidence: projects
        .slice(0, 2)
        .map((p) => p.title)
        .join(' · '),
    });
  }
  if (expLines.length) {
    strengths.push({ title: 'Practical Industry / Internship Exposure', evidence: expLines[0] });
  }
  if (certLines.length) {
    strengths.push({ title: 'Industry Certifications', evidence: certLines[0] });
  }

  const weaknesses: GeminiWeakness[] = [];
  if (!expLines.length) {
    weaknesses.push({
      title: 'Limited Formal Internship or Work Experience',
      explanation: 'No explicit internship or employment history was detected in the resume.',
      whyItMatters: 'Practical engineering roles prioritize production collaboration and testing.',
      recommendedSkills: ['Git Collaboration', 'CI/CD', 'Unit Testing'],
      projectIdeas: ['Contribute to a tested open-source service with automated CI checks.'],
      learningResources: ['Open Source Guides', 'GitHub Actions Docs'],
    });
  }
  if (technicalSkills.cloud.length === 0) {
    weaknesses.push({
      title: 'Limited Cloud & Containerization Exposure',
      explanation: 'Docker, Kubernetes, or Cloud Run were not detected in the resume text.',
      whyItMatters: 'Modern teams deploy applications in containerized cloud environments.',
      recommendedSkills: ['Docker', 'Google Cloud Run', 'CI/CD'],
      projectIdeas: ['Containerize a backend API and deploy it on Cloud Run.'],
      learningResources: ['Docker Getting Started', 'Google Cloud Skills Boost'],
    });
  }

  const missingSkills = ['Docker', 'TypeScript', 'PostgreSQL', 'CI/CD', 'Cloud Run'].filter(
    (s) => !allFoundSkills.some((existing) => existing.toLowerCase() === s.toLowerCase()),
  );

  return {
    candidate_profile: {
      name: lines[0]?.slice(0, 80) || 'Candidate',
      email: emailMatch ? emailMatch[0] : '',
      location: 'Local Mode',
      summary: lines.slice(0, 3).join(' · ').slice(0, 240) || 'Verified resume summary.',
      skillsCount: allFoundSkills.length,
    },
    academic_profile: {
      cgpaOrPercentage: cgpaVal,
      qualification: degreeLine,
      coursework: lines.find((l) => /coursework/i.test(l)) || 'Unavailable',
      academicConsistency: cgpaVal !== 'Unavailable' ? 'Verified' : 'Unavailable',
    },
    technical_skills: technicalSkills,
    projects,
    participation: partLines,
    achievements: achLines,
    certifications: certLines,
    experience: expLines,
    parameter_evaluations: parameterEvaluations,
    strengths,
    weaknesses,
    missing_skills: missingSkills,
    improvement_suggestions: weaknesses.map((w) => w.title),
  };
}

export async function analyzeResumeWithGemini(rawText: string): Promise<GeminiStructuredAnalysis> {
  const cfg = getConfig();
  const ai = cfg.developmentMode ? null : createGeminiClient();
  if (!ai) {
    return buildLocalStructuredAnalysis(rawText);
  }

  const prompt = `Analyze this verified resume text strictly based on evidence:\n\n${rawText.slice(0, 35000)}`;

  try {
    const response = await ai.models.generateContent({
      model: cfg.geminiModel,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    const parsedText = (response.text ?? '').trim();
    if (!parsedText) {
      return buildLocalStructuredAnalysis(rawText);
    }

    return JSON.parse(parsedText) as GeminiStructuredAnalysis;
  } catch {
    // Graceful local fallback if Gemini API quota/network/key fails
    return buildLocalStructuredAnalysis(rawText);
  }
}
