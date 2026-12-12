import { getConfig } from '../config.ts';
import { isSafeExternalUrl } from '../utils/security.ts';

export interface JobListingRecord {
  job_id: string;
  title: string;
  company: string;
  platform: string;
  location: string;
  work_mode: string;
  job_type: string;
  experience_level: string;
  required_skills: string[];
  required_tools: string[];
  required_certifications: string[];
  required_experience: string;
  project_keywords: string[];
  required_education?: string;
  salary: string | null;
  description: string;
  apply_url: string;
  source_type: 'authorized_api' | 'sample_dataset';
  min_cgpa: number | null;
  posted_at?: string;
  demand_trend?: string;
}

export const SAMPLE_JOBS: JobListingRecord[] = [
  {
    job_id: 'sample_job_01',
    title: 'AI Engineer',
    company: 'Kestrel Cognitive Systems',
    platform: 'LinkedIn',
    location: 'Hyderabad, India',
    work_mode: 'Hybrid',
    job_type: 'Full-time',
    experience_level: '0-2 years',
    required_skills: ['Python', 'PyTorch', 'Scikit-learn', 'FastAPI', 'SQL', 'NLP', 'RAG Systems'],
    required_tools: ['Docker', 'FAISS', 'Git'],
    required_certifications: ['DeepLearning.AI Machine Learning Specialization'],
    required_experience: '0-2 years or applied AI internship',
    project_keywords: ['rag', 'document', 'semantic', 'predictor', 'ml', 'nlp', 'fastapi', 'vector'],
    required_education: 'B.Tech / B.E. in Computer Science or AI',
    salary: 'INR 12 - 18 LPA (Market Estimate)',
    description:
      'Build production NLP, RAG knowledge assistants, and predictive ML microservices using Python, PyTorch, FastAPI, FAISS vector search, and Docker.',
    apply_url: 'https://www.linkedin.com/jobs/search/?keywords=AI%20Engineer',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '2 days ago',
    demand_trend: '+42% hiring surge',
  },
  {
    job_id: 'sample_job_02',
    title: 'Python Backend Developer Intern',
    company: 'Northstar DataWorks',
    platform: 'Wellfound',
    location: 'Bengaluru, India',
    work_mode: 'Remote',
    job_type: 'Internship',
    experience_level: 'Fresher / Student',
    required_skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST APIs', 'SQL'],
    required_tools: ['Docker', 'Git', 'pytest'],
    required_certifications: [],
    required_experience: 'Student / Academic Projects',
    project_keywords: ['api', 'fastapi', 'backend', 'postgresql', 'tracker', 'service'],
    required_education: 'Pursuing B.Tech / B.E. / B.Sc CS',
    salary: 'INR 40,000 / month (Market Estimate)',
    description:
      'Develop modular REST APIs with FastAPI and PostgreSQL, write automated test suites, and ship containerized services on Google Cloud Run.',
    apply_url: 'https://wellfound.com/jobs',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '1 day ago',
    demand_trend: '+28% remote openings',
  },
  {
    job_id: 'sample_job_03',
    title: 'Associate Data Scientist',
    company: 'Aurelia Health Analytics',
    platform: 'Indeed',
    location: 'Pune, India',
    work_mode: 'Hybrid',
    job_type: 'Full-time',
    experience_level: '0-1 years',
    required_skills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Statistics', 'SHAP'],
    required_tools: ['NumPy', 'Power BI', 'Jupyter'],
    required_certifications: ['Machine Learning Specialization'],
    required_experience: '0-1 years or clinical/analytics project',
    project_keywords: ['clinical', 'risk', 'predictor', 'classification', 'shap', 'analytics', 'pandas'],
    required_education: 'B.Tech / M.Sc in CS, Data Science, or Statistics',
    salary: 'INR 10 - 14 LPA (Market Estimate)',
    description:
      'Analyze healthcare datasets, engineer explainable classification models with Scikit-learn and SHAP, and translate model findings for clinical teams.',
    apply_url: 'https://in.indeed.com/jobs?q=Associate+Data+Scientist',
    source_type: 'sample_dataset',
    min_cgpa: 7.5,
    posted_at: '3 days ago',
    demand_trend: '+24% healthcare AI demand',
  },
  {
    job_id: 'sample_job_04',
    title: 'Machine Learning Platform Engineer',
    company: 'Google Careers (Cloud AI Track)',
    platform: 'Google Careers',
    location: 'Bengaluru, India',
    work_mode: 'Hybrid',
    job_type: 'Full-time',
    experience_level: '1-2 years',
    required_skills: ['Python', 'PyTorch', 'MLOps', 'Kubernetes', 'Vector Databases', 'Generative AI'],
    required_tools: ['Docker', 'Terraform', 'Google Cloud', 'CI/CD'],
    required_certifications: ['Google Cloud Associate Cloud Engineer', 'Google Cloud Professional ML Engineer'],
    required_experience: '1+ year production ML systems or cloud infrastructure',
    project_keywords: ['cloud', 'drift', 'pipeline', 'vector', 'inference', 'docker', 'kubernetes'],
    required_education: 'B.Tech / M.Tech in Computer Science',
    salary: 'INR 22 - 34 LPA (Market Estimate)',
    description:
      'Architect scalable model serving pipelines, vector retrieval clusters, and automated drift monitoring on Google Cloud and Kubernetes.',
    apply_url: 'https://www.google.com/about/careers/applications/jobs/results/?q=Machine%20Learning%20Engineer',
    source_type: 'sample_dataset',
    min_cgpa: 7.5,
    posted_at: 'Today',
    demand_trend: 'Very High Priority',
  },
  {
    job_id: 'sample_job_05',
    title: 'Full Stack Software Engineer',
    company: 'Meridian FinTech Labs',
    platform: 'LinkedIn',
    location: 'Chennai, India',
    work_mode: 'Hybrid',
    job_type: 'Full-time',
    experience_level: '0-2 years',
    required_skills: ['JavaScript', 'TypeScript', 'React', 'Python', 'FastAPI', 'PostgreSQL'],
    required_tools: ['Git', 'Docker', 'Bootstrap', 'Tailwind CSS'],
    required_certifications: [],
    required_experience: '0-2 years web engineering',
    project_keywords: ['portal', 'dashboard', 'web', 'firebase', 'react', 'api', 'tracker'],
    required_education: 'B.Tech / B.E. in CS/IT',
    salary: 'INR 11 - 16 LPA (Market Estimate)',
    description:
      'Build responsive TypeScript/React interfaces paired with Python FastAPI and PostgreSQL microservices for financial analytics workflows.',
    apply_url: 'https://www.linkedin.com/jobs/search/?keywords=Full%20Stack%20Engineer',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '4 days ago',
    demand_trend: 'Steady High Demand',
  },
  {
    job_id: 'sample_job_06',
    title: 'Applied Generative AI Engineer',
    company: 'Microsoft Careers (Copilot Studio)',
    platform: 'Microsoft Careers',
    location: 'Hyderabad, India',
    work_mode: 'Hybrid',
    job_type: 'Full-time',
    experience_level: '1-2 years',
    required_skills: ['Python', 'Generative AI', 'LangChain', 'RAG Systems', 'Vector Databases', 'TypeScript'],
    required_tools: ['Docker', 'Kubernetes', 'Azure', 'CI/CD'],
    required_certifications: ['Azure AI Engineer Associate'],
    required_experience: '1+ year building LLM/RAG applications',
    project_keywords: ['llm', 'rag', 'document', 'multilingual', 'semantic', 'embeddings', 'assistant'],
    required_education: 'B.Tech / M.Tech in Computer Science',
    salary: 'INR 20 - 30 LPA (Market Estimate)',
    description:
      'Build grounded retrieval-augmented generation assistants, semantic chunking pipelines, and evaluation harnesses for enterprise copilots.',
    apply_url: 'https://careers.microsoft.com/v2/global/en/search?q=AI%20Engineer',
    source_type: 'sample_dataset',
    min_cgpa: 7.5,
    posted_at: 'Today',
    demand_trend: '+52% GenAI surge',
  },
  {
    job_id: 'sample_job_07',
    title: 'Cloud & DevOps Engineer (Associate)',
    company: 'Amazon Careers (AWS Cloud)',
    platform: 'Amazon Careers',
    location: 'Bengaluru, India',
    work_mode: 'Onsite',
    job_type: 'Full-time',
    experience_level: '0-2 years',
    required_skills: ['Docker', 'Kubernetes', 'Terraform', 'Linux', 'Python', 'CI/CD', 'AWS'],
    required_tools: ['GitHub Actions', 'Prometheus', 'IAM'],
    required_certifications: ['AWS Certified Solutions Architect', 'Google Cloud Associate Cloud Engineer'],
    required_experience: '0-2 years cloud automation',
    project_keywords: ['cloud', 'docker', 'deployment', 'pipeline', 'ci/cd', 'terraform'],
    required_education: 'B.Tech / B.E. in Computer Science or IT',
    salary: 'INR 14 - 20 LPA (Market Estimate)',
    description:
      'Automate container orchestration, infrastructure-as-code with Terraform, and resilient CI/CD release gates across distributed microservices.',
    apply_url: 'https://www.amazon.jobs/en/search?base_query=Cloud+Engineer',
    source_type: 'sample_dataset',
    min_cgpa: 6.8,
    posted_at: '2 days ago',
    demand_trend: '+31% Cloud Ops growth',
  },
  {
    job_id: 'sample_job_08',
    title: 'Data Analyst Trainee',
    company: 'Beacon Retail Intelligence',
    platform: 'Naukri',
    location: 'Gurugram, India',
    work_mode: 'Hybrid',
    job_type: 'Internship',
    experience_level: 'Fresher / Student',
    required_skills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Statistics'],
    required_tools: ['Tableau', 'Git'],
    required_certifications: ['Google Data Analytics Certificate'],
    required_experience: 'Fresher with portfolio dashboards',
    project_keywords: ['analytics', 'etl', 'cohort', 'dashboard', 'sql', 'pandas'],
    required_education: 'Bachelor Degree in Engineering, Math, or Analytics',
    salary: 'INR 30,000 / month (Market Estimate)',
    description:
      'Build weekly cohort retention dashboards, optimize SQL reporting queries, and automate anomaly digests in Python and Pandas.',
    apply_url: 'https://www.naukri.com/data-analyst-internship-jobs',
    source_type: 'sample_dataset',
    min_cgpa: 6.5,
    posted_at: '5 days ago',
    demand_trend: 'High fresher intake',
  },
  {
    job_id: 'sample_job_09',
    title: 'Data Engineer (Streaming & ML Pipelines)',
    company: 'PulseStream Analytics',
    platform: 'Glassdoor',
    location: 'Remote - India',
    work_mode: 'Remote',
    job_type: 'Full-time',
    experience_level: '1-2 years',
    required_skills: ['Python', 'SQL', 'PostgreSQL', 'Apache Kafka', 'Docker', 'ETL'],
    required_tools: ['Airflow', 'Redis', 'Git'],
    required_certifications: ['Google Cloud Data Engineer'],
    required_experience: '1+ year ETL & streaming pipelines',
    project_keywords: ['etl', 'pipeline', 'latency', 'pandas', 'postgresql', 'streaming'],
    required_education: 'B.Tech / B.E. in CS/IT',
    salary: 'INR 13 - 19 LPA (Market Estimate)',
    description:
      'Architect real-time ingestion pipelines using Apache Kafka, Python, and PostgreSQL with strict schema validation and low-latency SLAs.',
    apply_url: 'https://www.glassdoor.co.in/Job/data-engineer-jobs-SRCH_KO0,13.htm',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '3 days ago',
    demand_trend: '+19% streaming demand',
  },
  {
    job_id: 'sample_job_10',
    title: 'Junior Cybersecurity Analyst',
    company: 'Sentinel Grid Security',
    platform: 'Indeed',
    location: 'Hyderabad, India',
    work_mode: 'Onsite',
    job_type: 'Full-time',
    experience_level: '0-2 years',
    required_skills: ['Linux', 'Networking', 'Python', 'SIEM', 'OWASP', 'Cloud Security'],
    required_tools: ['Wireshark', 'Burp Suite', 'IAM'],
    required_certifications: ['CompTIA Security+'],
    required_experience: '0-2 years security operations',
    project_keywords: ['security', 'auth', 'iam', 'scanner', 'audit', 'logs'],
    required_education: 'B.Tech / B.E. in Cybersecurity or CS',
    salary: 'INR 8.5 - 12.5 LPA (Market Estimate)',
    description:
      'Monitor cloud audit logs, investigate application security alerts, and automate OWASP Top 10 and IAM misconfiguration checks.',
    apply_url: 'https://in.indeed.com/jobs?q=Junior+Cybersecurity+Analyst',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '6 days ago',
    demand_trend: '+22% cloud security growth',
  },
  {
    job_id: 'sample_job_11',
    title: 'MLOps & Inference Reliability Engineer',
    company: 'VektorOps AI',
    platform: 'Wellfound',
    location: 'Remote',
    work_mode: 'Remote',
    job_type: 'Full-time',
    experience_level: '1-2 years',
    required_skills: ['Python', 'MLOps', 'Kubernetes', 'Docker', 'FastAPI', 'CI/CD'],
    required_tools: ['MLflow', 'Prometheus', 'Terraform'],
    required_certifications: ['CKA Kubernetes Administrator'],
    required_experience: '1+ year model deployment & container orchestration',
    project_keywords: ['docker', 'fastapi', 'mlops', 'monitoring', 'deployment', 'cloud run'],
    required_education: 'B.Tech / B.E. in CS',
    salary: 'INR 16 - 24 LPA (Market Estimate)',
    description:
      'Scale low-latency model inference endpoints across Kubernetes clusters with automated canary rollouts, drift telemetry, and GPU autoscaling.',
    apply_url: 'https://wellfound.com/role/mlops-engineer',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '1 day ago',
    demand_trend: '+34% MLOps growth',
  },
  {
    job_id: 'sample_job_12',
    title: 'Software Development Engineer I',
    company: 'Naukri Tech Guild Partner',
    platform: 'Naukri',
    location: 'Bengaluru, India',
    work_mode: 'Hybrid',
    job_type: 'Full-time',
    experience_level: '0-1 years',
    required_skills: ['Data Structures', 'Algorithms', 'Python', 'Java', 'SQL', 'Git'],
    required_tools: ['Docker', 'Linux', 'REST APIs'],
    required_certifications: [],
    required_experience: '0-1 years software development',
    project_keywords: ['portal', 'gateway', 'ledger', 'api', 'algorithm', 'tracker'],
    required_education: 'B.Tech / B.E. in CS/IT',
    salary: 'INR 10 - 15 LPA (Market Estimate)',
    description:
      'Design scalable backend services and clean algorithmic workflows with automated testing and collaborative code reviews.',
    apply_url: 'https://www.naukri.com/software-developer-jobs',
    source_type: 'sample_dataset',
    min_cgpa: 7.0,
    posted_at: '2 days ago',
    demand_trend: 'Consistent high volume',
  },
];

async function fetchAuthorizedFeed(feedUrl: string, apiKey: string): Promise<JobListingRecord[]> {
  if (!feedUrl || !isSafeExternalUrl(feedUrl)) {
    return [];
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  try {
    const resp = await fetch(feedUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      return [];
    }
    const payload = (await resp.json()) as { jobs?: unknown[] };
    const rawItems = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const normalized: JobListingRecord[] = [];

    for (let idx = 0; idx < Math.min(rawItems.length, 50); idx++) {
      const item = rawItems[idx] as Record<string, unknown>;
      const applyUrl = String(item?.apply_url || '');
      if (!isSafeExternalUrl(applyUrl)) continue;
      normalized.push({
        job_id: String(item.id || `auth_job_${idx}`),
        title: String(item.title || 'Software Role'),
        company: String(item.company || 'Partner Employer'),
        platform: String(item.platform || 'Authorized Partner API'),
        location: String(item.location || 'Remote'),
        work_mode: String(item.work_mode || 'Remote'),
        job_type: String(item.job_type || 'Full-time'),
        experience_level: String(item.experience_level || '0-2 years'),
        required_skills: Array.isArray(item.required_skills)
          ? item.required_skills.map((s) => String(s))
          : [],
        required_tools: Array.isArray(item.required_tools)
          ? item.required_tools.map((s) => String(s))
          : [],
        required_certifications: Array.isArray(item.required_certifications)
          ? item.required_certifications.map((s) => String(s))
          : [],
        required_experience: String(item.required_experience || item.experience_level || '0-2 years'),
        project_keywords: Array.isArray(item.project_keywords)
          ? item.project_keywords.map((s) => String(s))
          : [],
        required_education: item.required_education ? String(item.required_education) : undefined,
        salary: item.salary ? String(item.salary) : null,
        description: String(item.description || ''),
        apply_url: applyUrl,
        source_type: 'authorized_api',
        min_cgpa: typeof item.min_cgpa === 'number' ? item.min_cgpa : null,
        posted_at: item.posted_at ? String(item.posted_at) : 'Recently posted',
        demand_trend: item.demand_trend ? String(item.demand_trend) : undefined,
      });
    }
    return normalized;
  } catch {
    return [];
  }
}

export async function collectAvailableJobs(): Promise<JobListingRecord[]> {
  const cfg = getConfig();
  const jobs: JobListingRecord[] = [];

  if (!cfg.developmentMode && cfg.authorizedJobFeedUrl) {
    const authorized = await fetchAuthorizedFeed(cfg.authorizedJobFeedUrl, cfg.authorizedJobFeedApiKey);
    jobs.push(...authorized);
  }

  if (cfg.enableSampleJobs || jobs.length === 0) {
    jobs.push(...SAMPLE_JOBS);
  }

  return jobs;
}
