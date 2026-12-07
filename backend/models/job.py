"""Job listing and semantic match response models."""

from typing import List, Optional
from pydantic import BaseModel, Field


class JobMatchRequest(BaseModel):
    analysis_id: Optional[str] = None
    candidate_skills: List[str] = Field(default_factory=list)
    resume_summary: str = ""
    role_filter: str = ""
    company_filter: str = ""
    location_filter: str = ""
    work_mode: str = ""
    job_type: str = ""
    experience_level: str = ""
    min_match_percentage: float = Field(default=0.0, ge=0.0, le=100.0)


class MatchedJobListing(BaseModel):
    job_id: str
    title: str
    company: str
    platform: str
    location: str
    work_mode: str
    job_type: str
    experience_level: str
    required_skills: List[str] = Field(default_factory=list)
    salary: Optional[str] = None
    description: str
    apply_url: str
    source_type: str
    match_percentage: float
    why_matches: str
    missing_requirements: List[str] = Field(default_factory=list)
