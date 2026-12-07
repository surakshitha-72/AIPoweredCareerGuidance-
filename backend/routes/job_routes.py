"""Job discovery and semantic matching routes."""

import re
from fastapi import APIRouter, Depends

from backend.auth.authentication import AuthenticatedUser, get_current_user
from backend.firebase_config import get_firestore_client
from backend.models.job import JobMatchRequest
from backend.services.job_matcher import match_jobs_for_candidate
from backend.services.job_provider import collect_available_jobs

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])


@router.post("/match")
async def match_jobs(
    body: JobMatchRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Match candidate profile against authorized job feeds and clearly labeled sample jobs."""
    skills = list(body.candidate_skills)
    summary = body.resume_summary
    cgpa_val = None
    has_exp = False

    if body.analysis_id and not skills:
        try:
            db = get_firestore_client()
            snap = db.collection("resume_analyses").document(body.analysis_id).get()
            if snap.exists and snap.to_dict().get("userId") == current_user.uid:
                data = snap.to_dict()
                tech = data.get("technicalSkills", {})
                for vals in tech.values():
                    if isinstance(vals, list):
                        skills.extend(vals)
                has_exp = bool(data.get("experience"))
                cgpa_raw = str(data.get("academicProfile", {}).get("cgpaOrPercentage", ""))
                m = re.search(r"([0-9]+(?:\.[0-9]+)?)", cgpa_raw)
                if m and float(m.group(1)) <= 10.0:
                    cgpa_val = float(m.group(1))
                summary = " ".join(str(p) for p in data.get("projects", []))
        except Exception:
            pass

    jobs = await collect_available_jobs()
    matched = match_jobs_for_candidate(
        jobs=jobs,
        candidate_skills=skills,
        resume_summary=summary,
        candidate_cgpa=cgpa_val,
        has_experience=has_exp,
    )

    filtered = []
    for job in matched:
        if body.role_filter and body.role_filter.lower() not in f"{job.title} {job.description}".lower():
            continue
        if body.company_filter and body.company_filter.lower() not in job.company.lower():
            continue
        if body.location_filter and body.location_filter.lower() not in f"{job.location} {job.work_mode}".lower():
            continue
        if body.work_mode and job.work_mode.lower() != body.work_mode.lower():
            continue
        if body.job_type and job.job_type.lower() != body.job_type.lower():
            continue
        if body.experience_level and body.experience_level.lower() not in job.experience_level.lower():
            continue
        if job.match_percentage < body.min_match_percentage:
            continue
        filtered.append(job.model_dump())

    return {"user_id": current_user.uid, "jobs": filtered}
