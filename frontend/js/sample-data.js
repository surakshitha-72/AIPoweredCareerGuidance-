// Enriched sample & market intelligence dataset for development and static preview mode.
// Clearly labeled whenever shown outside an authorized employer API feed.

export const SAMPLE_RESUMES = [
  {
    id: 'sample_ai_ml_student',
    title: 'Sample Resume — B.Tech CSE (AI & ML Focus)',
    fileName: 'ananya_sharma_resume.pdf',
    rawText: `ANANYA SHARMA
Email: ananya.sharma@example.edu | Hyderabad, India | GitHub: github.com/ananyasharma
EDUCATION
B.Tech in Computer Science and Engineering (AI & ML), BVRIT Hyderabad (2022 - 2026)
CGPA: 8.74 / 10.0
Relevant Coursework: Data Structures, Machine Learning, Deep Learning, Database Management Systems, Operating Systems, Cloud Computing

TECHNICAL SKILLS
Languages: Python, SQL, Java, JavaScript
Frameworks & Libraries: FastAPI, Scikit-learn, PyTorch, Pandas, NumPy, Bootstrap
Databases: PostgreSQL, Firebase Firestore, MongoDB
Cloud & DevOps: Docker, Google Cloud Run, Git, GitHub Actions

PROJECTS
1. Clinical Readmission Risk Predictor (Python, Scikit-learn, FastAPI, Docker)
- Built an explainable gradient-boosted classification pipeline on 45,000 anonymized hospital records to flag 30-day readmission risk.
- Reduced false-negative rate by 18% using SMOTE rebalancing and SHAP feature attribution; deployed REST API with FastAPI.
2. Multilingual Document Q&A Engine (Python, PyMuPDF, Sentence-Transformers, FAISS)
- Engineered semantic chunking and vector search across 300+ academic PDFs with sub-second cosine retrieval.
3. Campus Placement Tracker Portal (JavaScript, Bootstrap 5, Firebase Auth, Firestore)
- Developed role-based student dashboard tracking interview schedules and application statuses for 180 students.

EXPERIENCE
Machine Learning Intern, Veridian Analytics (May 2025 - Jul 2025)
- Cleaned and validated ETL pipelines in Python and Pandas, cutting batch processing latency by 27%.
- Implemented automated regression tests for scoring endpoints.

CERTIFICATIONS
- Google Cloud Associate Cloud Engineer (2025)
- DeepLearning.AI Machine Learning Specialization (2024)

ACHIEVEMENTS & PARTICIPATION
- Finalist (Top 8 of 240 teams), Smart India Hackathon Regional Round (2024)
- 2nd Place, Inter-College Data Science Ideathon (2024)
- Active member, Google Developer Student Club (Conducted 2 Python workshops)`
  },
  {
    id: 'sample_fullstack_student',
    title: 'Sample Resume — Software & Backend Developer',
    fileName: 'rohan_verma_resume.docx',
    rawText: `ROHAN VERMA
Email: rohan.verma@example.edu | Bengaluru, India
EDUCATION
B.E. in Information Technology (2021 - 2025)
Percentage: 81.5%
Coursework: Algorithms, Computer Networks, Distributed Systems, Web Engineering

TECHNICAL SKILLS
Languages: Python, TypeScript, SQL, Go
Frameworks: FastAPI, React, Bootstrap 5
Databases: PostgreSQL, Redis, Firestore
Tools: Docker, Git, Linux, pytest

PROJECTS
1. Real-Time API Rate Limiter & Gateway (Python, FastAPI, Redis, Docker)
- Designed sliding-window token bucket middleware handling 1,200 req/sec under Locust load tests.
2. Expense Split & Ledger App (Python, PostgreSQL, HTML5, Bootstrap)
- Implemented atomic balance reconciliation and CSV export with 94% unit test coverage.

ACHIEVEMENTS & PARTICIPATION
- Participated in HackMIT Open Track (2024)
- Solved 350+ algorithmic challenges across coding platforms`
  }
];

export const SAMPLE_JOB_LISTINGS = [
  {
    jobId: 'sample_job_01',
    title: 'AI Engineer',
    company: 'Kestrel Cognitive Systems',
    platform: 'LinkedIn',
    location: 'Hyderabad, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['Python', 'PyTorch', 'Scikit-learn', 'FastAPI', 'SQL', 'NLP', 'RAG Systems'],
    requiredTools: ['Docker', 'FAISS', 'Git'],
    requiredCertifications: ['DeepLearning.AI Machine Learning Specialization'],
    requiredExperience: '0-2 years or applied AI internship',
    projectKeywords: ['rag', 'document', 'semantic', 'predictor', 'ml', 'nlp', 'fastapi', 'vector'],
    salary: 'INR 12 - 18 LPA (Market Estimate)',
    description: 'Build production NLP, RAG knowledge assistants, and predictive ML microservices using Python, PyTorch, FastAPI, FAISS vector search, and Docker.',
    applyUrl: 'https://www.linkedin.com/jobs/search/?keywords=AI%20Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '2 days ago',
    demandTrend: '+42% hiring surge'
  },
  {
    jobId: 'sample_job_02',
    title: 'Python Backend Developer Intern',
    company: 'Northstar DataWorks',
    platform: 'Wellfound',
    location: 'Bengaluru, India',
    workMode: 'Remote',
    jobType: 'Internship',
    experienceLevel: 'Fresher / Student',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'REST APIs', 'SQL'],
    requiredTools: ['Docker', 'Git', 'pytest'],
    requiredCertifications: [],
    requiredExperience: 'Student / Academic Projects',
    projectKeywords: ['api', 'fastapi', 'backend', 'postgresql', 'tracker', 'service'],
    salary: 'INR 40,000 / month (Market Estimate)',
    description: 'Develop modular REST APIs with FastAPI and PostgreSQL, write automated test suites, and ship containerized services on Google Cloud Run.',
    applyUrl: 'https://wellfound.com/jobs',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '1 day ago',
    demandTrend: '+28% remote openings'
  },
  {
    jobId: 'sample_job_03',
    title: 'Associate Data Scientist',
    company: 'Aurelia Health Analytics',
    platform: 'Indeed',
    location: 'Pune, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '0-1 years',
    requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Statistics', 'SHAP'],
    requiredTools: ['NumPy', 'Power BI', 'Jupyter'],
    requiredCertifications: ['Machine Learning Specialization'],
    requiredExperience: '0-1 years or clinical/analytics project',
    projectKeywords: ['clinical', 'risk', 'predictor', 'classification', 'shap', 'analytics', 'pandas'],
    salary: 'INR 10 - 14 LPA (Market Estimate)',
    description: 'Analyze healthcare datasets, engineer explainable classification models with Scikit-learn and SHAP, and translate model findings for clinical teams.',
    applyUrl: 'https://in.indeed.com/jobs?q=Associate+Data+Scientist',
    sourceType: 'sample_dataset',
    minCgpa: 7.5,
    postedAt: '3 days ago',
    demandTrend: '+24% healthcare AI demand'
  },
  {
    jobId: 'sample_job_04',
    title: 'Machine Learning Platform Engineer',
    company: 'Google Careers (Cloud AI Track)',
    platform: 'Google Careers',
    location: 'Bengaluru, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '1-2 years',
    requiredSkills: ['Python', 'PyTorch', 'MLOps', 'Kubernetes', 'Vector Databases', 'Generative AI'],
    requiredTools: ['Docker', 'Terraform', 'Google Cloud', 'CI/CD'],
    requiredCertifications: ['Google Cloud Associate Cloud Engineer', 'Google Cloud Professional ML Engineer'],
    requiredExperience: '1+ year production ML systems or cloud infrastructure',
    projectKeywords: ['cloud', 'drift', 'pipeline', 'vector', 'inference', 'docker', 'kubernetes'],
    salary: 'INR 22 - 34 LPA (Market Estimate)',
    description: 'Architect scalable model serving pipelines, vector retrieval clusters, and automated drift monitoring on Google Cloud and Kubernetes.',
    applyUrl: 'https://www.google.com/about/careers/applications/jobs/results/?q=Machine%20Learning%20Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.5,
    postedAt: 'Today',
    demandTrend: 'Very High Priority'
  },
  {
    jobId: 'sample_job_05',
    title: 'Full Stack Software Engineer',
    company: 'Meridian FinTech Labs',
    platform: 'LinkedIn',
    location: 'Chennai, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['JavaScript', 'TypeScript', 'React', 'Python', 'FastAPI', 'PostgreSQL'],
    requiredTools: ['Git', 'Docker', 'Bootstrap', 'Tailwind CSS'],
    requiredCertifications: [],
    requiredExperience: '0-2 years web engineering',
    projectKeywords: ['portal', 'dashboard', 'web', 'firebase', 'react', 'api', 'tracker'],
    salary: 'INR 11 - 16 LPA (Market Estimate)',
    description: 'Build responsive TypeScript/React interfaces paired with Python FastAPI and PostgreSQL microservices for financial analytics workflows.',
    applyUrl: 'https://www.linkedin.com/jobs/search/?keywords=Full%20Stack%20Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '4 days ago',
    demandTrend: 'Steady High Demand'
  },
  {
    jobId: 'sample_job_06',
    title: 'Applied Generative AI Engineer',
    company: 'Microsoft Careers (Copilot Studio)',
    platform: 'Microsoft Careers',
    location: 'Hyderabad, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '1-2 years',
    requiredSkills: ['Python', 'Generative AI', 'LangChain', 'RAG Systems', 'Vector Databases', 'TypeScript'],
    requiredTools: ['Docker', 'Kubernetes', 'Azure', 'CI/CD'],
    requiredCertifications: ['Azure AI Engineer Associate'],
    requiredExperience: '1+ year building LLM/RAG applications',
    projectKeywords: ['llm', 'rag', 'document', 'multilingual', 'semantic', 'embeddings', 'assistant'],
    salary: 'INR 20 - 30 LPA (Market Estimate)',
    description: 'Build grounded retrieval-augmented generation assistants, semantic chunking pipelines, and evaluation harnesses for enterprise copilots.',
    applyUrl: 'https://careers.microsoft.com/v2/global/en/search?q=AI%20Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.5,
    postedAt: 'Today',
    demandTrend: '+52% GenAI surge'
  },
  {
    jobId: 'sample_job_07',
    title: 'Cloud & DevOps Engineer (Associate)',
    company: 'Amazon Careers (AWS Cloud)',
    platform: 'Amazon Careers',
    location: 'Bengaluru, India',
    workMode: 'Onsite',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['Docker', 'Kubernetes', 'Terraform', 'Linux', 'Python', 'CI/CD', 'AWS'],
    requiredTools: ['GitHub Actions', 'Prometheus', 'IAM'],
    requiredCertifications: ['AWS Certified Solutions Architect', 'Google Cloud Associate Cloud Engineer'],
    requiredExperience: '0-2 years cloud automation',
    projectKeywords: ['cloud', 'docker', 'deployment', 'pipeline', 'ci/cd', 'terraform'],
    salary: 'INR 14 - 20 LPA (Market Estimate)',
    description: 'Automate container orchestration, infrastructure-as-code with Terraform, and resilient CI/CD release gates across distributed microservices.',
    applyUrl: 'https://www.amazon.jobs/en/search?base_query=Cloud+Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 6.8,
    postedAt: '2 days ago',
    demandTrend: '+31% Cloud Ops growth'
  },
  {
    jobId: 'sample_job_08',
    title: 'Data Analyst Trainee',
    company: 'Beacon Retail Intelligence',
    platform: 'Naukri',
    location: 'Gurugram, India',
    workMode: 'Hybrid',
    jobType: 'Internship',
    experienceLevel: 'Fresher / Student',
    requiredSkills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Statistics'],
    requiredTools: ['Tableau', 'Git'],
    requiredCertifications: ['Google Data Analytics Certificate'],
    requiredExperience: 'Fresher with portfolio dashboards',
    projectKeywords: ['analytics', 'etl', 'cohort', 'dashboard', 'sql', 'pandas'],
    salary: 'INR 30,000 / month (Market Estimate)',
    description: 'Build weekly cohort retention dashboards, optimize SQL reporting queries, and automate anomaly digests in Python and Pandas.',
    applyUrl: 'https://www.naukri.com/data-analyst-internship-jobs',
    sourceType: 'sample_dataset',
    minCgpa: 6.5,
    postedAt: '5 days ago',
    demandTrend: 'High fresher intake'
  },
  {
    jobId: 'sample_job_09',
    title: 'Data Engineer (Streaming & ML Pipelines)',
    company: 'PulseStream Analytics',
    platform: 'Glassdoor',
    location: 'Remote - India',
    workMode: 'Remote',
    jobType: 'Full-time',
    experienceLevel: '1-2 years',
    requiredSkills: ['Python', 'SQL', 'PostgreSQL', 'Apache Kafka', 'Docker', 'ETL'],
    requiredTools: ['Airflow', 'Redis', 'Git'],
    requiredCertifications: ['Google Cloud Data Engineer'],
    requiredExperience: '1+ year ETL & streaming pipelines',
    projectKeywords: ['etl', 'pipeline', 'latency', 'pandas', 'postgresql', 'streaming'],
    salary: 'INR 13 - 19 LPA (Market Estimate)',
    description: 'Architect real-time ingestion pipelines using Apache Kafka, Python, and PostgreSQL with strict schema validation and low-latency SLAs.',
    applyUrl: 'https://www.glassdoor.co.in/Job/data-engineer-jobs-SRCH_KO0,13.htm',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '3 days ago',
    demandTrend: '+19% streaming demand'
  },
  {
    jobId: 'sample_job_10',
    title: 'Junior Cybersecurity Analyst',
    company: 'Sentinel Grid Security',
    platform: 'Indeed',
    location: 'Hyderabad, India',
    workMode: 'Onsite',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['Linux', 'Networking', 'Python', 'SIEM', 'OWASP', 'Cloud Security'],
    requiredTools: ['Wireshark', 'Burp Suite', 'IAM'],
    requiredCertifications: ['CompTIA Security+'],
    requiredExperience: '0-2 years security operations',
    projectKeywords: ['security', 'auth', 'iam', 'scanner', 'audit', 'logs'],
    salary: 'INR 8.5 - 12.5 LPA (Market Estimate)',
    description: 'Monitor cloud audit logs, investigate application security alerts, and automate OWASP Top 10 and IAM misconfiguration checks.',
    applyUrl: 'https://in.indeed.com/jobs?q=Junior+Cybersecurity+Analyst',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '6 days ago',
    demandTrend: '+22% cloud security growth'
  },
  {
    jobId: 'sample_job_11',
    title: 'MLOps & Inference Reliability Engineer',
    company: 'VektorOps AI',
    platform: 'Wellfound',
    location: 'Remote',
    workMode: 'Remote',
    jobType: 'Full-time',
    experienceLevel: '1-2 years',
    requiredSkills: ['Python', 'MLOps', 'Kubernetes', 'Docker', 'FastAPI', 'CI/CD'],
    requiredTools: ['MLflow', 'Prometheus', 'Terraform'],
    requiredCertifications: ['CKA Kubernetes Administrator'],
    requiredExperience: '1+ year model deployment & container orchestration',
    projectKeywords: ['docker', 'fastapi', 'mlops', 'monitoring', 'deployment', 'cloud run'],
    salary: 'INR 16 - 24 LPA (Market Estimate)',
    description: 'Scale low-latency model inference endpoints across Kubernetes clusters with automated canary rollouts, drift telemetry, and GPU autoscaling.',
    applyUrl: 'https://wellfound.com/role/mlops-engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '1 day ago',
    demandTrend: '+34% MLOps growth'
  },
  {
    jobId: 'sample_job_12',
    title: 'Software Development Engineer I',
    company: 'Naukri Tech Guild Partner',
    platform: 'Naukri',
    location: 'Bengaluru, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '0-1 years',
    requiredSkills: ['Data Structures', 'Algorithms', 'Python', 'Java', 'SQL', 'Git'],
    requiredTools: ['Docker', 'Linux', 'REST APIs'],
    requiredCertifications: [],
    requiredExperience: '0-1 years software development',
    projectKeywords: ['portal', 'gateway', 'ledger', 'api', 'algorithm', 'tracker'],
    salary: 'INR 10 - 15 LPA (Market Estimate)',
    description: 'Design scalable backend services and clean algorithmic workflows with automated testing and collaborative code reviews.',
    applyUrl: 'https://www.naukri.com/software-developer-jobs',
    sourceType: 'sample_dataset',
    minCgpa: 7.0,
    postedAt: '2 days ago',
    demandTrend: 'Consistent high volume'
  }
];

export const CAREER_CATALOG = [
  {
    title: 'AI/ML Engineer',
    aliases: ['AI Engineer', 'ML Engineer'],
    requiredSkills: ['Python', 'PyTorch', 'Scikit-learn', 'FastAPI', 'Docker', 'MLOps', 'Vector Search', 'Kubernetes'],
    recommendedCertifications: [
      'DeepLearning.AI Machine Learning Specialization',
      'Google Cloud Professional Machine Learning Engineer'
    ],
    recommendedProjects: [
      'Semantic Document Q&A & RAG Evaluation Pipeline with Vector Search',
      'Model Drift Monitoring Service deployed with Docker & Kubernetes'
    ],
    roadmap: [
      'Master PyTorch training loops & evaluation metrics',
      'Build & containerize a FastAPI inference service',
      'Deploy with MLOps tracking, vector search, and latency benchmarks'
    ]
  },
  {
    title: 'Data Scientist',
    requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Statistics', 'A/B Testing', 'Feature Engineering', 'SHAP'],
    recommendedCertifications: [
      'Applied Data Science Specialization',
      'Google Data Analytics Professional Certificate'
    ],
    recommendedProjects: [
      'Customer Churn Causal & Uplift Modeling Study',
      'Interactive Forecast Accuracy Dashboard with Backtesting'
    ],
    roadmap: ['Deepen hypothesis testing & Bayesian A/B frameworks', 'Practice tabular feature engineering & SHAP interpretability', 'Publish reproducible analytical notebooks']
  },
  {
    title: 'Data Analyst',
    requiredSkills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Cleaning'],
    recommendedCertifications: ['Microsoft Power BI Data Analyst Associate', 'Google Data Analytics Certificate'],
    recommendedProjects: [
      'E-Commerce Funnel & Cohort Retention Analysis in SQL + BI',
      'Automated KPI Anomaly Briefing Script in Python'
    ],
    roadmap: ['Master window functions & CTE optimization in SQL', 'Build executive-ready BI dashboards', 'Document business recommendations with quantified impact']
  },
  {
    title: 'Python Developer',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'pytest', 'Docker', 'AsyncIO', 'Git', 'REST APIs'],
    recommendedCertifications: ['PCPP Certified Professional Python Programmer', 'Docker Certified Associate'],
    recommendedProjects: [
      'High-Concurrency Async Task Queue with FastAPI & Redis',
      'CLI + PyPI Package for Automated Data Validation'
    ],
    roadmap: ['Master typing, pydantic, and asyncio patterns', 'Achieve >90% pytest coverage with fixtures & mocks', 'Deploy containerized Python microservices']
  },
  {
    title: 'Full Stack Developer',
    requiredSkills: ['JavaScript', 'TypeScript', 'HTML5', 'CSS3', 'Bootstrap', 'React', 'Node.js', 'PostgreSQL'],
    recommendedCertifications: ['Meta Full-Stack Software Engineer Certificate', 'AWS Certified Developer'],
    recommendedProjects: [
      'Multi-Tenant SaaS Workspace with OAuth & Role-Based Access',
      'Real-Time Collaborative Board with Accessibility Audit'
    ],
    roadmap: ['Strengthen TypeScript and state management patterns', 'Connect REST/WebSocket backends with clean error states', 'Optimize Core Web Vitals and responsive design']
  },
  {
    title: 'Backend Developer',
    requiredSkills: ['Node.js', 'TypeScript', 'Python', 'PostgreSQL', 'Redis', 'Docker', 'System Design', 'Authentication'],
    recommendedCertifications: ['PostgreSQL Associate Certification', 'Google Cloud Associate Cloud Engineer'],
    recommendedProjects: [
      'Distributed Rate Limiter & Idempotent Webhook Processor',
      'Multi-Region Read-Replica API Benchmark'
    ],
    roadmap: ['Master indexing, query plans, and transactions', 'Implement JWT/OAuth verification and rate limiting', 'Design fault-tolerant background workers']
  },
  {
    title: 'Software Engineer',
    requiredSkills: ['Data Structures', 'Algorithms', 'Python', 'Java', 'Git', 'System Design', 'Testing', 'SQL'],
    recommendedCertifications: ['Google Associate Cloud Engineer', 'Oracle Java SE Programmer'],
    recommendedProjects: [
      'Concurrent Key-Value Store or Search Indexer with Benchmarks',
      'CI-Verified Open-Source Library Contribution'
    ],
    roadmap: ['Practice graph, DP, and concurrency problems', 'Write clean modular OOP & SOLID designs', 'Strengthen debugging and profiling fluency']
  },
  {
    title: 'Cloud Engineer',
    requiredSkills: ['Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'Linux', 'CI/CD', 'IAM', 'Python'],
    recommendedCertifications: ['Google Cloud Associate Cloud Engineer', 'HashiCorp Certified Terraform Associate'],
    recommendedProjects: [
      'Terraform-Provisioned Cloud Run + Firestore Stack with Least-Privilege IAM',
      'Zero-Downtime Blue/Green CI/CD Pipeline'
    ],
    roadmap: ['Automate infrastructure with Terraform IaC', 'Harden IAM roles, VPC networking, and secrets management', 'Implement structured observability and SLO alerts']
  },
  {
    title: 'Cybersecurity Analyst',
    requiredSkills: ['Linux', 'Networking', 'OWASP', 'Python', 'SIEM', 'IAM', 'Cloud Security', 'Vulnerability Scanning'],
    recommendedCertifications: ['CompTIA Security+', 'Google Cybersecurity Certificate'],
    recommendedProjects: [
      'Automated Cloud IAM Misconfiguration & Secret Scanner in Python',
      'SOC Alert Triage Playbook with Log Correlation'
    ],
    roadmap: ['Master OWASP Top 10 & threat modeling', 'Practice packet analysis & SIEM log querying', 'Earn security fundamentals certification']
  },
  {
    title: 'Business Analyst',
    requiredSkills: ['SQL', 'Excel', 'Requirements Gathering', 'Process Modeling', 'Power BI', 'Stakeholder Communication', 'Statistics'],
    recommendedCertifications: ['IIBA ECBA Entry Certificate', 'Microsoft Power BI Analyst'],
    recommendedProjects: [
      'SaaS Pricing & Unit Economics Sensitivity Model',
      'End-to-End Product Requirements & Workflow Optimization Case Study'
    ],
    roadmap: ['Master SQL reporting & spreadsheet financial modeling', 'Practice structured PRD and KPI tree authoring', 'Build executive storytelling skills']
  }
];

export const FALLBACK_MARKET_INTELLIGENCE = {
  platforms_monitored: [
    'LinkedIn',
    'Indeed',
    'Naukri',
    'Glassdoor',
    'Wellfound',
    'Google Careers',
    'Microsoft Careers',
    'Amazon Careers'
  ],
  platform_metrics: [
    { platform: 'LinkedIn', active_roles: 4820, top_role: 'AI Engineer', velocity: '+18% this week', avg_fit_benchmark: 78 },
    { platform: 'Google Careers', active_roles: 920, top_role: 'ML Engineer', velocity: '+24% AI hiring', avg_fit_benchmark: 82 },
    { platform: 'Microsoft Careers', active_roles: 1140, top_role: 'Applied AI Engineer', velocity: '+21% Copilot stack', avg_fit_benchmark: 80 },
    { platform: 'Amazon Careers', active_roles: 1380, top_role: 'Cloud & ML Engineer', velocity: '+16% AWS/Bedrock', avg_fit_benchmark: 77 },
    { platform: 'Indeed', active_roles: 3910, top_role: 'Data Scientist', velocity: '+12% hybrid roles', avg_fit_benchmark: 74 },
    { platform: 'Naukri', active_roles: 5240, top_role: 'Python / AI Developer', velocity: '+15% India tech', avg_fit_benchmark: 76 },
    { platform: 'Glassdoor', active_roles: 2150, top_role: 'Full Stack Engineer', velocity: '+11% salary transparency', avg_fit_benchmark: 75 },
    { platform: 'Wellfound', active_roles: 1640, top_role: 'Founding AI Engineer', velocity: '+31% GenAI startups', avg_fit_benchmark: 79 }
  ],
  trending_skills: [
    { skill: 'Generative AI', category: 'AI & GenAI', demand_score: 96, growth_rate: '+48% QoQ', market_demand: 'Very High Market Demand', open_roles_count: 14820, learning_time: '3 Weeks', difficulty: 'Intermediate' },
    { skill: 'RAG Systems', category: 'AI & GenAI', demand_score: 93, growth_rate: '+52% QoQ', market_demand: 'Very High Market Demand', open_roles_count: 7850, learning_time: '2 Weeks', difficulty: 'Intermediate' },
    { skill: 'MLOps', category: 'Cloud & MLOps', demand_score: 92, growth_rate: '+34% QoQ', market_demand: 'Very High Market Demand', open_roles_count: 11250, learning_time: '4 Weeks', difficulty: 'Advanced' },
    { skill: 'LangChain', category: 'AI & GenAI', demand_score: 91, growth_rate: '+41% QoQ', market_demand: 'Very High Market Demand', open_roles_count: 9340, learning_time: '2 Weeks', difficulty: 'Intermediate' },
    { skill: 'Kubernetes', category: 'Cloud & MLOps', demand_score: 90, growth_rate: '+26% QoQ', market_demand: 'Very High Market Demand', open_roles_count: 13410, learning_time: '1 Month', difficulty: 'Advanced' },
    { skill: 'Vector Databases', category: 'AI & GenAI', demand_score: 89, growth_rate: '+37% QoQ', market_demand: 'Very High Market Demand', open_roles_count: 8620, learning_time: '2 Weeks', difficulty: 'Intermediate' },
    { skill: 'Docker', category: 'Cloud & MLOps', demand_score: 88, growth_rate: '+22% QoQ', market_demand: 'High Market Demand', open_roles_count: 16200, learning_time: '2 Weeks', difficulty: 'Beginner' },
    { skill: 'Apache Kafka', category: 'Data Engineering', demand_score: 79, growth_rate: '+19% QoQ', market_demand: 'Growing Demand', open_roles_count: 6890, learning_time: '3 Weeks', difficulty: 'Intermediate' }
  ],
  heatmap_skills: ['Python', 'Generative AI', 'RAG Systems', 'Docker', 'Kubernetes', 'MLOps', 'Vector Databases', 'TypeScript'],
  demand_heatmap: [
    { role: 'AI Engineer', scores: { Python: 98, 'Generative AI': 96, 'RAG Systems': 95, Docker: 84, Kubernetes: 78, MLOps: 89, 'Vector Databases': 92, TypeScript: 58 } },
    { role: 'ML Engineer', scores: { Python: 97, 'Generative AI': 86, 'RAG Systems': 82, Docker: 90, Kubernetes: 88, MLOps: 95, 'Vector Databases': 80, TypeScript: 42 } },
    { role: 'Data Scientist', scores: { Python: 96, 'Generative AI': 76, 'RAG Systems': 68, Docker: 64, Kubernetes: 45, MLOps: 72, 'Vector Databases': 61, TypeScript: 35 } },
    { role: 'Full Stack Developer', scores: { Python: 74, 'Generative AI': 71, 'RAG Systems': 66, Docker: 85, Kubernetes: 68, MLOps: 48, 'Vector Databases': 64, TypeScript: 96 } },
    { role: 'Cloud / MLOps Engineer', scores: { Python: 82, 'Generative AI': 65, 'RAG Systems': 58, Docker: 98, Kubernetes: 97, MLOps: 96, 'Vector Databases': 69, TypeScript: 52 } }
  ]
};
