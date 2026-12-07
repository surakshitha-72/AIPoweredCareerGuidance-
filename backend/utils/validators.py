"""Input validation helpers for resume uploads and identifiers."""

import re
from pathlib import Path
from fastapi import HTTPException, UploadFile, status

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
}
SAFE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")


def validate_safe_id(value: str, label: str = "id") -> str:
    if not SAFE_ID_PATTERN.match(value or ""):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {label} format.",
        )
    return value


def validate_upload_metadata(file: UploadFile, content: bytes, max_bytes: int) -> str:
    """Validate extension, size, and binary magic header of uploaded PDF/DOCX."""
    filename = Path(file.filename or "").name
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Only PDF and DOCX resumes are accepted.",
        )

    if file.content_type and file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported MIME type for uploaded resume.",
        )

    if len(content) == 0 or len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File size must be between 1 byte and {max_bytes // (1024 * 1024)} MB.",
        )

    # Magic-byte check: PDF starts with %PDF-, DOCX (ZIP) starts with PK\x03\x04
    if ext == ".pdf" and not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File header does not match a valid PDF document.",
        )
    if ext == ".docx" and not content.startswith(b"PK\x03\x04"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File header does not match a valid DOCX archive.",
        )

    return ext.lstrip(".")
