"""Semantic and skill-based job matching using sentence-transformers and scikit-learn."""

import logging
from typing import Dict, List, Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.models.job import MatchedJobListing

logger = logging.getLogger("career_guidance.matcher")

_EMBEDDING_MODEL = None
_EMBEDDING_ATTEMPTED = False


def _get_sentence_transformer():
    global _EMBEDDING_MODEL, _EMBEDDING_ATTEMPTED
    if _EMBEDDING_ATTEMPTED:
        return _EMBEDDING_MODEL
    _EMBEDDING_ATTEMPTED = True
    try:
        from sentence_transformers import SentenceTransformer

        _EMBEDDING_MODEL = SentenceTransformer("all-MiniLM-L6-v2")
    except Exception as exc:
        logger.info("SentenceTransformer unavailable (%s); using scikit-learn TF-IDF cosine similarity.", exc)
        _EMBEDDING_MODEL = None
    return _EMBEDDING_MODEL


def _compute_semantic_similarities(candidate_text: str, job_texts: List[str]) -> List[float]:
    if not candidate_text.strip() or not job_texts:
        return [0.0 for _ in job_texts]

    model = _get_sentence_transformer()
    if model is not None:
        try:
            cand_vec = model.encode([candidate_text])
            job_vecs = model.encode(job_texts)
            sims = cosine_similarity(cand_vec, job_vecs)[0]
            return [max(0.0, min(1.0, float(s))) for s in sims]
        except Exception as exc:
            logger.warning("Embedding encoding fallback to TF-IDF: %s", exc)

    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform([candidate_text, *job_texts])
    sims = cosine_similarity(matrix[0:1], matrix[1:])[0]
    return [max(0.0, min(1.0, float(s))) for s in sims]


def match_jobs_for_candidate(
    jobs: List[Dict],
    candidate_skills: List[str],
    resume_summary: str,
    candidate_cgpa: Optional[float] = None,
    has_experience: bool = False,
) -> List[MatchedJobListing]:
    """Score and explain job fit combining exact skill overlap and semantic similarity."""
    cand_lower = {s.strip().lower() for s in candidate_skills if s.strip()}
    candidate_doc = f"{' '.join(candidate_skills)} {resume_summary}".strip()
    job_docs = [f"{j.get('title', '')} {' '.join(j.get('required_skills', []))} {j.get('description', '')}" for j in jobs]
    semantic_scores = _compute_semantic_similarities(candidate_doc, job_docs)

    matched_list: List[MatchedJobListing] = []
    for job, sem_sim in zip(jobs, semantic_scores):
        req_skills = job.get("required_skills", [])
        matched_skills = [s for s in req_skills if s.lower() in cand_lower]
        missing_skills = [s for s in req_skills if s.lower() not in cand_lower]

        skill_ratio = (len(matched_skills) / len(req_skills)) if req_skills else 0.0
        exp_bonus = 0.06 if has_experience else 0.0

        reasons: List[str] = []
        if matched_skills:
            reasons.append(f"Covers {len(matched_skills)}/{len(req_skills)} required skills ({', '.join(matched_skills[:5])})")
        reasons.append(f"Semantic profile similarity: {sem_sim * 100:.0f}%")
        if has_experience:
            reasons.append("Supported by practical experience")

        min_cgpa = job.get("min_cgpa")
        if min_cgpa is not None and candidate_cgpa is not None:
            if candidate_cgpa >= float(min_cgpa):
                reasons.append(f"Meets {min_cgpa}+ CGPA criterion ({candidate_cgpa:.2f})")
            else:
                reasons.append(f"Listed CGPA preference is {min_cgpa}+ (yours: {candidate_cgpa:.2f})")

        composite = min(99.0, round((skill_ratio * 0.65 + sem_sim * 0.29 + exp_bonus) * 100, 1)) if cand_lower or resume_summary else 0.0

        matched_list.append(
            MatchedJobListing(
                job_id=job["job_id"],
                title=job["title"],
                company=job["company"],
                platform=job["platform"],
                location=job["location"],
                work_mode=job["work_mode"],
                job_type=job["job_type"],
                experience_level=job.get("experience_level", "Entry Level"),
                required_skills=req_skills,
                salary=job.get("salary"),
                description=job.get("description", ""),
                apply_url=job["apply_url"],
                source_type=job["source_type"],
                match_percentage=composite,
                why_matches=" · ".join(reasons),
                missing_requirements=missing_skills,
            )
        )

    matched_list.sort(key=lambda m: m.match_percentage, reverse=True)
    return matched_list
