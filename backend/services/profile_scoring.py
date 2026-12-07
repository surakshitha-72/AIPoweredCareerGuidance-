"""Explainable profile scoring engine with configurable weights and unavailable-data handling."""

from typing import Any, Dict, Tuple

from backend.models.analysis import ParameterScore, ScoringWeights

PARAM_LABELS = {
    "projects": "Projects",
    "technicalSkills": "Technical Skills",
    "academic": "Academic Performance",
    "experience": "Internships & Experience",
    "achievements": "Achievements",
    "certifications": "Certifications",
    "participation": "Participation",
}


def compute_explainable_score(
    raw_evaluations: Dict[str, Any],
    weights: ScoringWeights | None = None,
) -> Tuple[float, str, Dict[str, ParameterScore]]:
    """
    Calculate an explainable score out of 100.

    - Missing information is marked available=False (Unavailable), NOT treated as zero.
    - Total score normalizes across the sum of available parameter weights.
    - CGPA is never used as an automatic rejection criterion.
    """
    w = weights or ScoringWeights()
    weight_map = w.model_dump()

    normalized_params: Dict[str, ParameterScore] = {}
    weighted_sum = 0.0
    available_weight = 0.0
    formula_parts = []

    for key, label in PARAM_LABELS.items():
        entry = raw_evaluations.get(key, {}) if isinstance(raw_evaluations, dict) else {}
        available = bool(entry.get("available", False))
        raw_score = entry.get("score")
        confidence = float(entry.get("confidence", 0.0) or 0.0)
        evidence = str(entry.get("evidence", "Unavailable"))

        if available and isinstance(raw_score, (int, float)):
            clamped_score = round(max(0.0, min(100.0, float(raw_score))), 1)
            weight_val = float(weight_map.get(key, 0.0))
            weighted_sum += clamped_score * weight_val
            available_weight += weight_val
            formula_parts.append(f"{label} ({clamped_score:.0f} × {weight_val:.0f}%)")
            normalized_params[key] = ParameterScore(
                available=True,
                score=clamped_score,
                confidence=round(max(0.0, min(1.0, confidence)), 2),
                evidence=evidence,
            )
        else:
            normalized_params[key] = ParameterScore(
                available=False,
                score=None,
                confidence=0.0,
                evidence=evidence if evidence else "Unavailable in resume",
            )

    if available_weight <= 0:
        return 0.0, "No evaluated parameters available to compute a composite score.", normalized_params

    overall = round(weighted_sum / available_weight, 1)
    explanation = (
        f"Calculated across {available_weight:.0f}% available weight "
        f"(unavailable parameters excluded rather than zeroed): "
        f"{' + '.join(formula_parts)} ÷ {available_weight:.0f}% = {overall:.1f}/100."
    )
    return overall, explanation, normalized_params
