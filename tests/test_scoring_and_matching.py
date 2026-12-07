"""Unit tests for explainable scoring, career recommendations, resume parsing, and security helpers."""

from pathlib import Path
from backend.models.analysis import ScoringWeights
from backend.services.career_recommender import build_skill_gap_report, recommend_careers
from backend.services.job_matcher import match_jobs_for_candidate
from backend.services.job_provider import SampleJobProvider
from backend.services.profile_scoring import compute_explainable_score
from backend.services.resume_parser import detect_missing_sections
from backend.utils.security import is_safe_external_url, redact_sensitive_text, safe_resolve_path


def test_explainable_scoring_ignores_unavailable_instead_of_zeroing():
    evaluations = {
        "projects": {"available": True, "score": 80, "confidence": 0.9, "evidence": "2 projects"},
        "technicalSkills": {"available": True, "score": 90, "confidence": 0.9, "evidence": "Python, SQL"},
        "academic": {"available": False, "score": None, "confidence": 0.0, "evidence": "Unavailable"},
        "experience": {"available": False, "score": None, "confidence": 0.0, "evidence": "Unavailable"},
        "achievements": {"available": False, "score": None, "confidence": 0.0, "evidence": "Unavailable"},
        "certifications": {"available": False, "score": None, "confidence": 0.0, "evidence": "Unavailable"},
        "participation": {"available": False, "score": None, "confidence": 0.0, "evidence": "Unavailable"},
    }
    score, explanation, params = compute_explainable_score(evaluations, ScoringWeights())
    # (80*30 + 90*25) / 55 = 4650 / 55 = 84.5
    assert score == 84.5
    assert params["academic"].available is False
    assert params["academic"].score is None
    assert "excluded rather than zeroed" in explanation


def test_missing_sections_detection():
    missing = detect_missing_sections("Skills: Python, SQL\nProjects: Built REST API")
    assert "Certifications" in missing
    assert "Technical Skills" not in missing


def test_career_recommendation_and_skill_gap():
    skills = {"languages": ["Python", "SQL"], "frameworks": ["FastAPI", "Scikit-learn"], "cloud": ["Docker"]}
    recs = recommend_careers(skills)
    assert len(recs) == 10
    assert recs[0].match_percentage >= recs[-1].match_percentage

    gap = build_skill_gap_report("AI/ML Engineer", ["Python", "FastAPI", "Docker"])
    assert len(gap["roadmap_30"]) == 3
    assert len(gap["roadmap_60"]) == 3
    assert len(gap["roadmap_90"]) == 3


def test_job_matching_sample_data():
    jobs = SampleJobProvider.SAMPLE_JOBS
    matched = match_jobs_for_candidate(
        jobs=jobs,
        candidate_skills=["Python", "FastAPI", "Docker", "PostgreSQL"],
        resume_summary="Built FastAPI backend services containerized with Docker.",
        candidate_cgpa=8.5,
        has_experience=True,
    )
    assert len(matched) == len(jobs)
    assert all(j.source_type == "sample_dataset" for j in matched)
    assert matched[0].match_percentage >= matched[-1].match_percentage


def test_security_guards():
    assert is_safe_external_url("https://www.linkedin.com/jobs") is True
    assert is_safe_external_url("http://127.0.0.1:8080/admin") is False
    assert is_safe_external_url("javascript:alert(1)") is False
    assert "[REDACTED_EMAIL]" in redact_sensitive_text("Contact me at test@example.com")
    base = Path("/tmp/test_uploads")
    resolved = safe_resolve_path(base, "../../etc/passwd")
    assert base.resolve() in resolved.parents


def test_optional_env_settings_do_not_crash(monkeypatch):
    from backend.config import Settings

    monkeypatch.setenv("AUTHORIZED_JOB_FEED_URL", "")
    monkeypatch.setenv("AUTHORIZED_JOB_FEED_API_KEY", "")
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "")
    monkeypatch.setenv("PORT", "")
    monkeypatch.setenv("MAX_UPLOAD_BYTES", "")
    monkeypatch.setenv("GEMINI_MODEL", "")
    monkeypatch.setenv("ENABLE_SAMPLE_JOBS", "")

    cfg = Settings(_env_file=None)
    assert cfg.PORT == 8080
    assert cfg.MAX_UPLOAD_BYTES == 10 * 1024 * 1024
    assert cfg.GEMINI_MODEL == "gemini-4-hydrogen"
    assert cfg.ENABLE_SAMPLE_JOBS is True

