"""Pluggable job provider interfaces for authorized APIs and clearly labeled sample datasets."""

from abc import ABC, abstractmethod
import logging
from typing import Dict, List

import httpx

from backend.config import get_settings
from backend.utils.security import is_safe_external_url

logger = logging.getLogger("career_guidance.job_provider")


class JobProvider(ABC):
    """Abstract interface for authorized job feeds or sample development providers."""

    @abstractmethod
    async def fetch_jobs(self) -> List[Dict]:
        """Return normalized job listing dictionaries."""


class AuthorizedPartnerFeedProvider(JobProvider):
    """
    Integrates with an authorized external job feed API configured via environment variables.
    Never bypasses authentication, CAPTCHAs, or scrapes restricted sites.
    """

    def __init__(self, feed_url: str, api_key: str) -> None:
        self.feed_url = feed_url
        self.api_key = api_key

    async def fetch_jobs(self) -> List[Dict]:
        if not self.feed_url or not is_safe_external_url(self.feed_url):
            return []

        headers = {"Accept": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(self.feed_url, headers=headers)
                resp.raise_for_status()
                payload = resp.json()
        except Exception as exc:
            logger.warning("Authorized job feed fetch failed: %s", exc)
            return []

        raw_items = payload.get("jobs", []) if isinstance(payload, dict) else []
        normalized: List[Dict] = []
        for idx, item in enumerate(raw_items[:50]):
            apply_url = str(item.get("apply_url", ""))
            if not is_safe_external_url(apply_url):
                continue
            normalized.append(
                {
                    "job_id": str(item.get("id", f"auth_job_{idx}")),
                    "title": str(item.get("title", "Software Role")),
                    "company": str(item.get("company", "Partner Employer")),
                    "platform": str(item.get("platform", "Authorized Partner API")),
                    "location": str(item.get("location", "Remote")),
                    "work_mode": str(item.get("work_mode", "Remote")),
                    "job_type": str(item.get("job_type", "Full-time")),
                    "experience_level": str(item.get("experience_level", "0-2 years")),
                    "required_skills": list(item.get("required_skills", [])),
                    "salary": item.get("salary"),
                    "description": str(item.get("description", "")),
                    "apply_url": apply_url,
                    "source_type": "authorized_api",
                    "min_cgpa": item.get("min_cgpa"),
                }
            )
        return normalized


class SampleJobProvider(JobProvider):
    """Development/testing dataset explicitly labeled as sample_dataset."""

    SAMPLE_JOBS: List[Dict] = [
        {
            "job_id": "sample_job_01",
            "title": "Junior AI/ML Engineer",
            "company": "Kestrel Cognitive Systems",
            "platform": "LinkedIn (Sample Dataset)",
            "location": "Hyderabad, India",
            "work_mode": "Hybrid",
            "job_type": "Full-time",
            "experience_level": "0-2 years",
            "required_skills": ["Python", "FastAPI", "Scikit-learn", "PyTorch", "Docker", "SQL", "Sentence-Transformers"],
            "salary": "INR 10 - 14 LPA (Sample Estimate)",
            "description": "Build production NLP and tabular ML services using Python, FastAPI, Scikit-learn, and PyTorch.",
            "apply_url": "https://www.linkedin.com/jobs/search/?keywords=Junior%20AI%20ML%20Engineer",
            "source_type": "sample_dataset",
            "min_cgpa": 7.0,
        },
        {
            "job_id": "sample_job_02",
            "title": "Python Backend Developer Intern",
            "company": "Northstar DataWorks",
            "platform": "Unstop (Sample Dataset)",
            "location": "Bengaluru, India",
            "work_mode": "Remote",
            "job_type": "Internship",
            "experience_level": "Fresher / Student",
            "required_skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Git", "REST APIs"],
            "salary": "INR 35,000 / month (Sample Estimate)",
            "description": "Develop modular REST APIs with FastAPI and PostgreSQL, write pytest suites, and containerize for Cloud Run.",
            "apply_url": "https://unstop.com/internships",
            "source_type": "sample_dataset",
            "min_cgpa": 7.0,
        },
        {
            "job_id": "sample_job_03",
            "title": "Associate Data Scientist",
            "company": "Aurelia Health Analytics",
            "platform": "Indeed (Sample Dataset)",
            "location": "Pune, India",
            "work_mode": "Hybrid",
            "job_type": "Full-time",
            "experience_level": "0-1 years",
            "required_skills": ["Python", "Pandas", "Scikit-learn", "SQL", "Statistics", "SHAP"],
            "salary": "INR 9 - 12 LPA (Sample Estimate)",
            "description": "Analyze healthcare datasets, engineer predictive features, and validate statistical models.",
            "apply_url": "https://in.indeed.com/jobs?q=Associate+Data+Scientist",
            "source_type": "sample_dataset",
            "min_cgpa": 7.5,
        },
        {
            "job_id": "sample_job_04",
            "title": "Cloud & Platform Engineer (Associate)",
            "company": "Stratos Cloud Services",
            "platform": "Naukri (Sample Dataset)",
            "location": "Remote - India",
            "work_mode": "Remote",
            "job_type": "Full-time",
            "experience_level": "0-2 years",
            "required_skills": ["Docker", "Google Cloud", "Kubernetes", "Terraform", "Linux", "Python", "CI/CD"],
            "salary": "INR 8.5 - 11.5 LPA (Sample Estimate)",
            "description": "Automate containerized deployments on Google Cloud Run and GKE with least-privilege IAM.",
            "apply_url": "https://www.naukri.com/cloud-engineer-jobs",
            "source_type": "sample_dataset",
            "min_cgpa": 6.5,
        },
        {
            "job_id": "sample_job_05",
            "title": "Full Stack Software Engineer",
            "company": "Meridian FinTech Labs",
            "platform": "LinkedIn (Sample Dataset)",
            "location": "Chennai, India",
            "work_mode": "Onsite",
            "job_type": "Full-time",
            "experience_level": "1-2 years",
            "required_skills": ["JavaScript", "TypeScript", "Python", "FastAPI", "PostgreSQL", "Bootstrap", "React"],
            "salary": "INR 11 - 15 LPA (Sample Estimate)",
            "description": "Design responsive web interfaces and reliable Python/TypeScript API services.",
            "apply_url": "https://www.linkedin.com/jobs/search/?keywords=Full%20Stack%20Engineer",
            "source_type": "sample_dataset",
            "min_cgpa": 7.0,
        },
    ]

    async def fetch_jobs(self) -> List[Dict]:
        return list(self.SAMPLE_JOBS)


async def collect_available_jobs() -> List[Dict]:
    """Aggregate jobs from authorized configured providers and optional sample dataset."""
    settings = get_settings()
    jobs: List[Dict] = []

    if settings.AUTHORIZED_JOB_FEED_URL:
        authorized = AuthorizedPartnerFeedProvider(
            feed_url=settings.AUTHORIZED_JOB_FEED_URL,
            api_key=settings.AUTHORIZED_JOB_FEED_API_KEY,
        )
        jobs.extend(await authorized.fetch_jobs())

    if settings.ENABLE_SAMPLE_JOBS:
        sample = SampleJobProvider()
        jobs.extend(await sample.fetch_jobs())

    return jobs
