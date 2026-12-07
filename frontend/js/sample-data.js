// Clearly labeled sample data for development and static preview mode.
// Never presented as live job listings or live Gemini API responses.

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
    title: 'Junior AI/ML Engineer',
    company: 'Kestrel Cognitive Systems',
    platform: 'LinkedIn (Sample Dataset)',
    location: 'Hyderabad, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['Python', 'FastAPI', 'Scikit-learn', 'PyTorch', 'Docker', 'SQL', 'Sentence-Transformers'],
    salary: 'INR 10 - 14 LPA (Sample Estimate)',
    description: 'Build production NLP and tabular ML services using Python, FastAPI, Scikit-learn, and PyTorch. Experience with embeddings, Docker, and cloud deployment preferred.',
    applyUrl: 'https://www.linkedin.com/jobs/search/?keywords=Junior%20AI%20ML%20Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.0
  },
  {
    jobId: 'sample_job_02',
    title: 'Python Backend Developer Intern',
    company: 'Northstar DataWorks',
    platform: 'Unstop (Sample Dataset)',
    location: 'Bengaluru, India',
    workMode: 'Remote',
    jobType: 'Internship',
    experienceLevel: 'Fresher / Student',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'Git', 'REST APIs'],
    salary: 'INR 35,000 / month (Sample Estimate)',
    description: 'Develop modular REST APIs with FastAPI and PostgreSQL, write pytest suites, and containerize services for Google Cloud Run.',
    applyUrl: 'https://unstop.com/internships',
    sourceType: 'sample_dataset',
    minCgpa: 7.0
  },
  {
    jobId: 'sample_job_03',
    title: 'Associate Data Scientist',
    company: 'Aurelia Health Analytics',
    platform: 'Indeed (Sample Dataset)',
    location: 'Pune, India',
    workMode: 'Hybrid',
    jobType: 'Full-time',
    experienceLevel: '0-1 years',
    requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Statistics', 'Data Visualization', 'SHAP'],
    salary: 'INR 9 - 12 LPA (Sample Estimate)',
    description: 'Analyze healthcare datasets, engineer predictive features, validate statistical models, and communicate findings clearly to clinical stakeholders.',
    applyUrl: 'https://in.indeed.com/jobs?q=Associate+Data+Scientist',
    sourceType: 'sample_dataset',
    minCgpa: 7.5
  },
  {
    jobId: 'sample_job_04',
    title: 'Cloud & Platform Engineer (Associate)',
    company: 'Stratos Cloud Services',
    platform: 'Naukri (Sample Dataset)',
    location: 'Remote - India',
    workMode: 'Remote',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['Docker', 'Google Cloud', 'Kubernetes', 'Terraform', 'Linux', 'Python', 'CI/CD'],
    salary: 'INR 8.5 - 11.5 LPA (Sample Estimate)',
    description: 'Automate containerized deployments on Google Cloud Run and GKE, configure IAM policies, and monitor CI/CD pipelines.',
    applyUrl: 'https://www.naukri.com/cloud-engineer-jobs',
    sourceType: 'sample_dataset',
    minCgpa: 6.5
  },
  {
    jobId: 'sample_job_05',
    title: 'Full Stack Software Engineer',
    company: 'Meridian FinTech Labs',
    platform: 'LinkedIn (Sample Dataset)',
    location: 'Chennai, India',
    workMode: 'Onsite',
    jobType: 'Full-time',
    experienceLevel: '1-2 years',
    requiredSkills: ['JavaScript', 'TypeScript', 'Python', 'FastAPI', 'PostgreSQL', 'Bootstrap', 'React'],
    salary: 'INR 11 - 15 LPA (Sample Estimate)',
    description: 'Design responsive web interfaces and reliable Python/TypeScript API services for financial workflow automation.',
    applyUrl: 'https://www.linkedin.com/jobs/search/?keywords=Full%20Stack%20Engineer',
    sourceType: 'sample_dataset',
    minCgpa: 7.0
  },
  {
    jobId: 'sample_job_06',
    title: 'Data Analyst Trainee',
    company: 'Beacon Retail Intelligence',
    platform: 'Naukri (Sample Dataset)',
    location: 'Gurugram, India',
    workMode: 'Hybrid',
    jobType: 'Internship',
    experienceLevel: 'Fresher',
    requiredSkills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Statistics'],
    salary: 'INR 25,000 / month (Sample Estimate)',
    description: 'Build weekly cohort reporting dashboards, write optimized SQL queries, and uncover retention drivers.',
    applyUrl: 'https://www.naukri.com/data-analyst-internship-jobs',
    sourceType: 'sample_dataset',
    minCgpa: 6.5
  },
  {
    jobId: 'sample_job_07',
    title: 'Junior Cybersecurity Analyst',
    company: 'Sentinel Grid Security',
    platform: 'Indeed (Sample Dataset)',
    location: 'Hyderabad, India',
    workMode: 'Onsite',
    jobType: 'Full-time',
    experienceLevel: '0-2 years',
    requiredSkills: ['Linux', 'Networking', 'Python', 'SIEM', 'OWASP', 'Cloud Security'],
    salary: 'INR 8 - 11 LPA (Sample Estimate)',
    description: 'Monitor cloud audit logs, investigate application security alerts, and assist with OWASP vulnerability assessments.',
    applyUrl: 'https://in.indeed.com/jobs?q=Junior+Cybersecurity+Analyst',
    sourceType: 'sample_dataset',
    minCgpa: 7.0
  }
];

export const CAREER_CATALOG = [
  {
    title: 'AI/ML Engineer',
    requiredSkills: ['Python', 'PyTorch', 'Scikit-learn', 'FastAPI', 'Docker', 'MLOps', 'Vector Search', 'SQL'],
    recommendedProjects: [
      'End-to-end RAG & Semantic Document Retrieval Service with FastAPI & Evaluation Suite',
      'Model Drift Monitoring Pipeline with Docker & Cloud Run'
    ],
    roadmap: ['Master PyTorch training loops & evaluation metrics', 'Build & containerize a FastAPI inference service', 'Deploy with experiment tracking and latency benchmarks']
  },
  {
    title: 'Data Scientist',
    requiredSkills: ['Python', 'Pandas', 'Scikit-learn', 'SQL', 'Statistics', 'A/B Testing', 'Feature Engineering', 'SHAP'],
    recommendedProjects: [
      'Customer Churn Causal & Uplift Modeling Study',
      'Interactive Forecast Accuracy Dashboard with Backtesting'
    ],
    roadmap: ['Deepen hypothesis testing & Bayesian A/B frameworks', 'Practice tabular feature engineering & SHAP interpretability', 'Publish reproducible analytical notebooks']
  },
  {
    title: 'Data Analyst',
    requiredSkills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Cleaning'],
    recommendedProjects: [
      'E-Commerce Funnel & Cohort Retention Analysis in SQL + BI',
      'Automated KPI Anomaly Briefing Script in Python'
    ],
    roadmap: ['Master window functions & CTE optimization in SQL', 'Build executive-ready BI dashboards', 'Document business recommendations with quantified impact']
  },
  {
    title: 'Python Developer',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'pytest', 'Docker', 'AsyncIO', 'Git', 'REST APIs'],
    recommendedProjects: [
      'High-Concurrency Async Task Queue with FastAPI & Redis',
      'CLI + PyPI Package for Automated Data Validation'
    ],
    roadmap: ['Master typing, pydantic, and asyncio patterns', 'Achieve >90% pytest coverage with fixtures & mocks', 'Deploy containerized Python microservices']
  },
  {
    title: 'Full Stack Developer',
    requiredSkills: ['JavaScript', 'TypeScript', 'HTML5', 'CSS3', 'Bootstrap', 'React', 'Python', 'PostgreSQL'],
    recommendedProjects: [
      'Multi-Tenant SaaS Workspace with OAuth & Role-Based Access',
      'Real-Time Collaborative Board with Accessibility Audit'
    ],
    roadmap: ['Strengthen TypeScript and state management patterns', 'Connect REST/WebSocket backends with clean error states', 'Optimize Core Web Vitals and responsive design']
  },
  {
    title: 'Backend Developer',
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Docker', 'System Design', 'Authentication', 'CI/CD'],
    recommendedProjects: [
      'Distributed Rate Limiter & Idempotent Webhook Processor',
      'Multi-Region Read-Replica API Benchmark'
    ],
    roadmap: ['Master indexing, query plans, and transactions', 'Implement JWT/OAuth verification and rate limiting', 'Design fault-tolerant background workers']
  },
  {
    title: 'Software Engineer',
    requiredSkills: ['Data Structures', 'Algorithms', 'Python', 'Java', 'Git', 'System Design', 'Testing', 'SQL'],
    recommendedProjects: [
      'Concurrent Key-Value Store or Search Indexer with Benchmarks',
      'CI-Verified Open-Source Library Contribution'
    ],
    roadmap: ['Practice graph, DP, and concurrency problems', 'Write clean modular OOP & SOLID designs', 'Strengthen debugging and profiling fluency']
  },
  {
    title: 'Cloud Engineer',
    requiredSkills: ['Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'Linux', 'CI/CD', 'IAM', 'Python'],
    recommendedProjects: [
      'Terraform-Provisioned Cloud Run + Firestore Stack with Least-Privilege IAM',
      'Zero-Downtime Blue/Green CI/CD Pipeline'
    ],
    roadmap: ['Automate infrastructure with Terraform IaC', 'Harden IAM roles, VPC networking, and secrets management', 'Implement structured observability and SLO alerts']
  },
  {
    title: 'Cybersecurity Analyst',
    requiredSkills: ['Linux', 'Networking', 'OWASP', 'Python', 'SIEM', 'IAM', 'Cloud Security', 'Vulnerability Scanning'],
    recommendedProjects: [
      'Automated Cloud IAM Misconfiguration & Secret Scanner in Python',
      'SOC Alert Triage Playbook with Log Correlation'
    ],
    roadmap: ['Master OWASP Top 10 & threat modeling', 'Practice packet analysis & SIEM log querying', 'Earn security fundamentals certification']
  },
  {
    title: 'Business Analyst',
    requiredSkills: ['SQL', 'Excel', 'Requirements Gathering', 'Process Modeling', 'Power BI', 'Stakeholder Communication', 'Statistics'],
    recommendedProjects: [
      'SaaS Pricing & Unit Economics Sensitivity Model',
      'End-to-End Product Requirements & Workflow Optimization Case Study'
    ],
    roadmap: ['Master SQL reporting & spreadsheet financial modeling', 'Practice structured PRD and KPI tree authoring', 'Build executive storytelling skills']
  }
];
