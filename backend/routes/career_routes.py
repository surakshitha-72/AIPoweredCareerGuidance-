"""Career path recommendation routes."""

from typing import Dict, List
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from backend.auth.authentication import AuthenticatedUser, get_current_user
from backend.services.career_recommender import recommend_careers

router = APIRouter(prefix="/api/careers", tags=["Careers"])


class CareerRecommendRequest(BaseModel):
    technical_skills: Dict[str, List[str]] = Field(default_factory=dict)
    projects: List[Dict] = Field(default_factory=list)


@router.post("/recommend")
async def get_career_recommendations(
    body: CareerRecommendRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Rank 10 technical career tracks based on verified skills and projects."""
    recommendations = recommend_careers(body.technical_skills, body.projects)
    return {
        "user_id": current_user.uid,
        "recommendations": [r.model_dump() for r in recommendations],
    }
