"""Google Gemini API integration using the official google-genai Python SDK."""

import json
import logging
from typing import Any, Dict, List

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from backend.config import get_settings, resolve_gemini_api_key

logger = logging.getLogger("career_guidance.gemini")


class GeminiAcademicProfile(BaseModel):
    cgpa_or_percentage: str = "Unavailable"
    qualification: str = "Unavailable"
    coursework: List[str] = Field(default_factory=list)
    academic_consistency: str = "Unavailable"


class GeminiTechnicalSkills(BaseModel):
    languages: List[str] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    databases: List[str] = Field(default_factory=list)
    ai_ml: List[str] = Field(default_factory=list)
    cloud: List[str] = Field(default_factory=list)
    tools: List[str] = Field(default_factory=list)


class GeminiProjectEvaluation(BaseModel):
    title: str
    problem_statement: str = "Unavailable"
    technologies: List[str] = Field(default_factory=list)
    technical_complexity: str = "Moderate"
    individual_contribution: str = "Unavailable"
    real_world_applications: str = "Unavailable"
    outcomes_and_impact: str = "Unavailable"


class GeminiStrength(BaseModel):
    title: str
    evidence: str


class GeminiWeakness(BaseModel):
    title: str
    explanation: str
    why_it_matters: str
    recommended_skills: List[str] = Field(default_factory=list)
    project_ideas: List[str] = Field(default_factory=list)
    learning_resources: List[str] = Field(default_factory=list)


class GeminiParameterEval(BaseModel):
    available: bool
    score: float = Field(default=0.0, ge=0, le=100)
    confidence: float = Field(default=0.0, ge=0, le=1)
    evidence: str


class GeminiStructuredAnalysis(BaseModel):
    candidate_profile: Dict[str, Any] = Field(default_factory=dict)
    academic_profile: GeminiAcademicProfile
    technical_skills: GeminiTechnicalSkills
    projects: List[GeminiProjectEvaluation] = Field(default_factory=list)
    participation: List[str] = Field(default_factory=list)
    achievements: List[str] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    experience: List[str] = Field(default_factory=list)
    parameter_evaluations: Dict[str, GeminiParameterEval]
    strengths: List[GeminiStrength] = Field(default_factory=list)
    weaknesses: List[GeminiWeakness] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    improvement_suggestions: List[str] = Field(default_factory=list)


SYSTEM_INSTRUCTION = """
You are an evidence-grounded technical career analyst.
Analyze ONLY the provided resume text across seven dimensions:
A. Academic Performance (CGPA/percentage, degree, coursework, consistency only if verifiable).
B. Projects (titles, problem statements, technologies, technical complexity, contribution, real-world application, measurable impact).
C. Technical Skills (languages, frameworks, databases, AI/ML, cloud, development tools).
D. Participation (hackathons, workshops, competitions, college events, technical communities).
E. Achievements (awards, rankings, competition results, academic/professional recognitions).
F. Certifications (name, issuer, relevance, date if present).
G. Experience (internships, training, freelancing, work experience, practical contributions).

STRICT GROUNDING RULES:
1. Never invent, guess, or fabricate CGPA, projects, certifications, internships, or achievements.
2. If a section or metric is missing from the resume text, mark parameter_evaluations[key].available = false and state 'Unavailable' in evidence.
3. For parameter_evaluations, include keys: projects, technicalSkills, academic, experience, achievements, certifications, participation.
4. For every weakness, supply explanation, why_it_matters, recommended_skills, project_ideas, and learning_resources.
5. Return strict JSON matching the schema.
""".strip()


def analyze_resume_with_gemini(raw_text: str) -> Dict[str, Any]:
    """Call Google Gen AI Python SDK to produce structured resume evaluation JSON."""
    settings = get_settings()
    api_key = resolve_gemini_api_key()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in server environment variables."
        )

    client = genai.Client(api_key=api_key)
    prompt = f"Analyze this verified resume text strictly based on evidence:\n\n{raw_text[:35000]}"

    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            response_mime_type="application/json",
            response_schema=GeminiStructuredAnalysis,
        ),
    )

    parsed_text = (response.text or "").strip()
    if not parsed_text:
        raise RuntimeError("Gemini API returned an empty response.")

    return json.loads(parsed_text)
