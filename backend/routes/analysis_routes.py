"""Gemini resume analysis, explainable scoring, and skill gap routes."""

import logging
import uuid
from fastapi import APIRouter, Depends, HTTPException, Request, status
from google.cloud import firestore

from backend.auth.authentication import AuthenticatedUser, get_current_user
from backend.firebase_config import get_firestore_client
from backend.models.analysis import AnalysisResponse, AnalysisRunRequest, SkillGapRequest
from backend.services.career_recommender import build_skill_gap_report, recommend_careers
from backend.services.gemini_service import analyze_resume_with_gemini
from backend.services.profile_scoring import compute_explainable_score
from backend.utils.security import limiter
from backend.utils.validators import validate_safe_id

router = APIRouter(prefix="/api/analysis", tags=["Analysis"])
logger = logging.getLogger("career_guidance.analysis")


@router.post("/run", response_model=AnalysisResponse)
@limiter.limit("12/minute")
async def run_resume_analysis(
    request: Request,
    body: AnalysisRunRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Run Gemini structured analysis, explainable scoring, and career recommendations."""
    validate_safe_id(body.resume_id, "resume_id")

    try:
        gemini_output = analyze_resume_with_gemini(body.raw_text)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("Gemini analysis error for resume_id=%s: %s", body.resume_id, exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="AI analysis request failed.") from exc

    overall_score, score_explanation, param_scores = compute_explainable_score(
        gemini_output.get("parameter_evaluations", {}),
        weights=body.weights,
    )

    tech_skills = gemini_output.get("technical_skills", {})
    projects = gemini_output.get("projects", [])
    career_paths = recommend_careers(tech_skills, projects)
    analysis_id = f"ana_{uuid.uuid4().hex[:16]}"

    response_payload = AnalysisResponse(
        analysis_id=analysis_id,
        resume_id=body.resume_id,
        overall_score=overall_score,
        score_explanation=score_explanation,
        parameter_scores=param_scores,
        candidate_profile=gemini_output.get("candidate_profile", {}),
        academic_profile=gemini_output.get("academic_profile", {}),
        technical_skills=tech_skills,
        projects=projects,
        participation=gemini_output.get("participation", []),
        achievements=gemini_output.get("achievements", []),
        certifications=gemini_output.get("certifications", []),
        experience=gemini_output.get("experience", []),
        strengths=gemini_output.get("strengths", []),
        weaknesses=gemini_output.get("weaknesses", []),
        missing_skills=gemini_output.get("missing_skills", []),
        recommended_career_paths=career_paths,
        improvement_suggestions=gemini_output.get("improvement_suggestions", []),
    )

    try:
        db = get_firestore_client()
        db.collection("resume_analyses").document(analysis_id).set(
            {
                "analysisId": analysis_id,
                "userId": current_user.uid,
                "resumeId": body.resume_id,
                "overallScore": overall_score,
                "parameterScores": {k: v.model_dump() for k, v in param_scores.items()},
                "candidateProfile": response_payload.candidate_profile,
                "academicProfile": response_payload.academic_profile,
                "technicalSkills": response_payload.technical_skills,
                "projects": response_payload.projects,
                "participation": response_payload.participation,
                "achievements": response_payload.achievements,
                "certifications": response_payload.certifications,
                "experience": response_payload.experience,
                "strengths": [s.model_dump() for s in response_payload.strengths],
                "weaknesses": [w.model_dump() for w in response_payload.weaknesses],
                "missingSkills": response_payload.missing_skills,
                "improvementSuggestions": response_payload.improvement_suggestions,
                "createdAt": firestore.SERVER_TIMESTAMP,
                "updatedAt": firestore.SERVER_TIMESTAMP,
            }
        )
    except Exception as exc:
        logger.warning("Server-side Firestore analysis save skipped/deferred: %s", exc)

    return response_payload


@router.post("/skill-gap")
async def generate_skill_gap(
    body: SkillGapRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Generate a personalized 30/60/90-day skill gap improvement roadmap."""
    report = build_skill_gap_report(
        target_role=body.target_role,
        existing_skills=body.existing_skills,
        job_required_skills=body.job_required_skills,
    )
    return {"user_id": current_user.uid, **report}
