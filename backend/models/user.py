"""User profile Pydantic models."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class UserProfileUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    consent_accepted: bool = False


class UserProfileResponse(BaseModel):
    uid: str
    name: str
    email: EmailStr
    photo_url: Optional[str] = ""
    consent_accepted: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
