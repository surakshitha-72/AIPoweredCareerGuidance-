"""Structured Gemini resume analysis, scoring, and skill gap models."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ParameterScore(BaseModel):
    available: bool
    score: Optional[float] = Field(default=None, ge=0, le=100)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    evidence: str


class WeaknessDetail(BaseModel):
    title: str
    explanation: str
    why_it_matters: str
    recommended_skills: List[str] = Field(default_factory=list)
    project_ideas: List[str] = Field(default_factory=list)
    learning_resources: List[str] = Field(default_factory=list)


class StrengthDetail(BaseModel):
    title: str
    evidence: str


class CareerPathRecommendation(BaseModel):
    title: str
    match_percentage: float = Field(ge=0, le=100)
    why_recommended: str
    matching_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    recommended_projects: List[str] = Field(default_factory=list)
    roadmap: List[str] = Field(default_factory=list)


class ScoringWeights(BaseModel):
    projects: float = Field(default=30, ge=0, le=100)
    technicalSkills: float = Field(default=25, ge=0, le=100)
    academic: float = Field(default=15, ge=0, le=100)
    experience: float = Field(default=10, ge=0, le=100)
    achievements: float = Field(default=10, ge=0, le=100)
    certifications: float = Field(default=5, ge=0, le=100)
    participation: float = Field(default=5, ge=0, le=100)


class AnalysisRunRequest(BaseModel):
    resume_id: str = Field(min_length=1, max_length=128)
    raw_text: str = Field(min_length=20, max_length=45000)
    weights: Optional[ScoringWeights] = None


class SkillGapRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=120)
    existing_skills: List[str] = Field(default_factory=list)
    job_required_skills: List[str] = Field(default_factory=list)


class AnalysisResponse(BaseModel):
    analysis_id: str
    resume_id: str
    overall_score: float
    score_explanation: str
    parameter_scores: Dict[str, ParameterScore]
    candidate_profile: Dict
    academic_profile: Dict
    technical_skills: Dict[str, List[str]]
    projects: List[Dict]
    participation: List[str]
    achievements: List[str]
    certifications: List[str]
    experience: List[str]
    strengths: List[StrengthDetail]
    weaknesses: List[WeaknessDetail]
    missing_skills: List[str]
    recommended_career_paths: List[CareerPathRecommendation]
    improvement_suggestions: List[str]
