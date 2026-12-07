"""Resume extraction and verification Pydantic models."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ResumeUploadResponse(BaseModel):
    resume_id: str
    file_name: str
    file_type: Literal["pdf", "docx"]
    file_size_bytes: int
    extraction_method: Literal["pymupdf", "python-docx", "ocr"]
    raw_text: str
    missing_sections: List[str] = Field(default_factory=list)
    status: str = "extracted"


class ResumeVerificationRequest(BaseModel):
    resume_id: str = Field(min_length=1, max_length=128)
    raw_text: str = Field(min_length=20, max_length=45000)
    consent_given: bool = True
    file_name: Optional[str] = None
