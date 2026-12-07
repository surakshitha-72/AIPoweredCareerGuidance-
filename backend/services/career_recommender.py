"""Career path recommendation and 30/60/90-day skill gap roadmap engine."""

from typing import Dict, List

from backend.models.analysis import CareerPathRecommendation

CAREER_DEFINITIONS: List[Dict] = [
    {
        "title": "AI/ML Engineer",
        "required_skills": ["Python", "PyTorch", "Scikit-learn", "FastAPI", "Docker", "MLOps", "Vector Search", "SQL"],
        "recommended_projects": [
            "Semantic Document Q&A & Evaluation Pipeline with FastAPI and Sentence-Transformers",
            "Model Drift Monitoring Service deployed on Google Cloud Run",
        ],
        "roadmap": [
            "Build reproducible PyTorch/Scikit-learn training and evaluation pipelines",
            "Package inference APIs with FastAPI, Pydantic, and Docker",
            "Add experiment tracking and benchmark latency",
        ],
    },
    {
        "title": "Data Scientist",
        "required_skills": ["Python", "Pandas", "Scikit-learn", "SQL", "Statistics", "A/B Testing", "Feature Engineering", "SHAP"],
        "recommended_projects": [
            "Explainable Churn & Retention Modeling with SHAP Attribution",
            "Time-Series Demand Forecasting Study with Backtesting",
        ],
        "roadmap": [
            "Strengthen statistical inference and hypothesis testing",
            "Practice tabular feature engineering and model explainability",
            "Publish reproducible analytical case studies",
        ],
    },
    {
        "title": "Data Analyst",
        "required_skills": ["SQL", "Python", "Pandas", "Excel", "Power BI", "Tableau", "Statistics", "Data Cleaning"],
        "recommended_projects": [
            "Cohort Retention & Revenue Funnel SQL + BI Dashboard",
            "Automated Weekly KPI Anomaly Digest in Python",
        ],
        "roadmap": [
            "Master SQL window functions, CTEs, and query tuning",
            "Design clear executive BI dashboards",
            "Translate metrics into concrete product recommendations",
        ],
    },
    {
        "title": "Python Developer",
        "required_skills": ["Python", "FastAPI", "PostgreSQL", "pytest", "Docker", "AsyncIO", "Git", "REST APIs"],
        "recommended_projects": [
            "Async Task Queue & Rate-Limited REST API with FastAPI",
            "Automated Schema Validation & Reporting CLI Package",
        ],
        "roadmap": [
            "Master Pydantic, typing, and AsyncIO concurrency",
            "Write >90% pytest coverage with fixtures and integration tests",
            "Deploy containerized APIs with structured logging",
        ],
    },
    {
        "title": "Full Stack Developer",
        "required_skills": ["JavaScript", "TypeScript", "HTML5", "CSS3", "Bootstrap", "React", "Python", "PostgreSQL"],
        "recommended_projects": [
            "Role-Based SaaS Workspace with Firebase Auth & FastAPI",
            "Accessible Data Explorer Dashboard with Responsive Layout",
        ],
        "roadmap": [
            "Pair responsive Bootstrap/CSS interfaces with TypeScript modules",
            "Integrate REST APIs with robust loading and error states",
            "Optimize performance and WCAG accessibility",
        ],
    },
    {
        "title": "Backend Developer",
        "required_skills": ["Python", "FastAPI", "PostgreSQL", "Redis", "Docker", "System Design", "Authentication", "CI/CD"],
        "recommended_projects": [
            "Distributed Rate Limiter & Idempotent Webhook Service",
            "Multi-Service API Gateway with Health Checks",
        ],
        "roadmap": [
            "Master relational indexing, transactions, and caching",
            "Implement token verification and rate limiting",
            "Design automated CI/CD deployment workflows",
        ],
    },
    {
        "title": "Software Engineer",
        "required_skills": ["Data Structures", "Algorithms", "Python", "Java", "Git", "System Design", "Testing", "SQL"],
        "recommended_projects": [
            "In-Memory Search Indexer with Benchmark Suite",
            "Open-Source Library Contribution with Automated Tests",
        ],
        "roadmap": [
            "Practice algorithmic problem solving and complexity analysis",
            "Apply modular architecture and SOLID principles",
            "Strengthen automated testing and profiling",
        ],
    },
    {
        "title": "Cloud Engineer",
        "required_skills": ["Google Cloud", "Docker", "Kubernetes", "Terraform", "Linux", "CI/CD", "IAM", "Python"],
        "recommended_projects": [
            "Terraform-Provisioned Cloud Run + Firestore Stack",
            "Automated Security & IAM Least-Privilege Audit Pipeline",
        ],
        "roadmap": [
            "Codify infrastructure using Terraform",
            "Harden IAM permissions, secrets, and container images",
            "Implement structured monitoring and SLO alerts",
        ],
    },
    {
        "title": "Cybersecurity Analyst",
        "required_skills": ["Linux", "Networking", "OWASP", "Python", "SIEM", "IAM", "Cloud Security", "Vulnerability Scanning"],
        "recommended_projects": [
            "Python Automated Cloud Misconfiguration & Dependency Scanner",
            "Log Anomaly Triage Playbook for Web APIs",
        ],
        "roadmap": [
            "Master OWASP Top 10 and threat modeling",
            "Practice log correlation and network inspection",
            "Build automated security hygiene checks",
        ],
    },
    {
        "title": "Business Analyst",
        "required_skills": ["SQL", "Excel", "Requirements Gathering", "Process Modeling", "Power BI", "Stakeholder Communication", "Statistics"],
        "recommended_projects": [
            "SaaS Unit Economics & Cohort Sensitivity Model",
            "End-to-End Product Workflow & KPI Case Study",
        ],
        "roadmap": [
            "Master SQL data extraction and spreadsheet modeling",
            "Author crisp PRDs and process flow diagrams",
            "Present data-backed decisions to stakeholders",
        ],
    },
]


def recommend_careers(technical_skills: Dict[str, List[str]], projects: List[Dict] | None = None) -> List[CareerPathRecommendation]:
    """Rank all 10 career paths using candidate's verified technical skills and projects."""
    flat_skills = set()
    for skill_list in (technical_skills or {}).values():
        for skill in skill_list:
            flat_skills.add(skill.strip().lower())

    project_text = " ".join(str(p) for p in (projects or [])).lower()
    results: List[CareerPathRecommendation] = []

    for career in CAREER_DEFINITIONS:
        req = career["required_skills"]
        matched = [s for s in req if s.lower() in flat_skills or s.lower() in project_text]
        missing = [s for s in req if s not in matched]
        pct = round((len(matched) / len(req)) * 100, 1) if req else 0.0

        why = (
            f"Matches {len(matched)} of {len(req)} core competencies ({', '.join(matched[:4])})."
            if matched
            else "Alternative career path available with foundational skill building."
        )

        results.append(
            CareerPathRecommendation(
                title=career["title"],
                match_percentage=pct,
                why_recommended=why,
                matching_skills=matched,
                missing_skills=missing,
                recommended_projects=career["recommended_projects"],
                roadmap=career["roadmap"],
            )
        )

    results.sort(key=lambda r: r.match_percentage, reverse=True)
    return results


def build_skill_gap_report(
    target_role: str,
    existing_skills: List[str],
    job_required_skills: List[str] | None = None,
) -> Dict:
    """Generate prioritized skill gaps and a 30/60/90-day improvement roadmap."""
    career = next(
        (c for c in CAREER_DEFINITIONS if c["title"].lower() == target_role.lower()),
        CAREER_DEFINITIONS[0],
    )
    target_skills = list(dict.fromkeys([*(career["required_skills"]), *(job_required_skills or [])]))
    existing_lower = {s.strip().lower() for s in existing_skills}

    matched = [s for s in target_skills if s.lower() in existing_lower]
    missing = [s for s in target_skills if s.lower() not in existing_lower]

    missing_items = [
        {
            "skill": skill,
            "priority": "High" if idx < 2 else ("Medium" if idx < 4 else "Low"),
            "course": f"{skill} Applied Specialization & Official Documentation",
            "project": career["recommended_projects"][idx % len(career["recommended_projects"])],
        }
        for idx, skill in enumerate(missing)
    ]

    top_gap = ", ".join(missing[:2]) if missing else career["required_skills"][0]
    mid_gap = ", ".join(missing[2:4]) if len(missing) > 2 else "automated testing & documentation"

    return {
        "target_role": career["title"],
        "existing_skills": matched,
        "missing_skills": missing_items,
        "roadmap_30": [
            f"Focus on high-priority skill fundamentals: {top_gap}.",
            "Audit existing resume projects to add quantified performance or accuracy outcomes.",
            f"Complete structured exercises covering {career['required_skills'][0]} and {career['required_skills'][1]}.",
        ],
        "roadmap_60": [
            f"Build and document flagship project: {career['recommended_projects'][0]}.",
            f"Integrate {mid_gap} with clean version control and unit tests.",
            career["roadmap"][1],
        ],
        "roadmap_90": [
            f"Ship secondary portfolio project: {career['recommended_projects'][-1]}.",
            f"Practice role-specific technical interviews tailored for {career['title']}.",
            "Apply directly to matched roles through authorized job feeds with verified resume.",
        ],
    }
