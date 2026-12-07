"""Resume upload, PyMuPDF/python-docx extraction, verification, and user-scoped storage routes."""

import logging
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from google.cloud import firestore

from backend.auth.authentication import AuthenticatedUser, get_current_user
from backend.config import get_settings
from backend.firebase_config import get_firestore_client
from backend.models.resume import ResumeUploadResponse, ResumeVerificationRequest
from backend.services.resume_parser import detect_missing_sections, parse_resume_bytes
from backend.utils.security import limiter, safe_resolve_path
from backend.utils.validators import validate_safe_id, validate_upload_metadata

router = APIRouter(prefix="/api/resumes", tags=["Resumes"])
logger = logging.getLogger("career_guidance.resumes")


@router.post("/upload", response_model=ResumeUploadResponse)
@limiter.limit("20/minute")
async def upload_and_extract_resume(
    request: Request,
    file: UploadFile = File(...),
    ocr_enabled: bool = Form(default=False),
    consent_given: bool = Form(default=False),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Validate uploaded PDF/DOCX, store securely, and extract text without inventing data."""
    if not consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit user consent is required before processing and retaining resumes.",
        )

    settings = get_settings()
    content = await file.read()
    file_type = validate_upload_metadata(file, content, settings.MAX_UPLOAD_BYTES)

    resume_id = f"res_{uuid.uuid4().hex[:16]}"
    safe_path = safe_resolve_path(settings.upload_path, f"{current_user.uid}_{resume_id}.{file_type}")
    safe_path.write_bytes(content)

    try:
        raw_text, method, missing_sections = parse_resume_bytes(
            content=content,
            file_type=file_type,
            ocr_enabled=ocr_enabled,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    logger.info("Extracted resume_id=%s method=%s length=%d", resume_id, method, len(raw_text))

    # Persist metadata when server-side Firestore is writable
    try:
        db = get_firestore_client()
        db.collection("resumes").document(resume_id).set(
            {
                "resumeId": resume_id,
                "userId": current_user.uid,
                "fileName": (file.filename or f"resume.{file_type}")[:200],
                "fileType": file_type,
                "fileSizeBytes": len(content),
                "extractionMethod": method,
                "rawText": raw_text[:45000],
                "missingSections": missing_sections,
                "consentGiven": True,
                "status": "extracted",
                "createdAt": firestore.SERVER_TIMESTAMP,
                "updatedAt": firestore.SERVER_TIMESTAMP,
            }
        )
    except Exception as exc:
        logger.warning("Server-side Firestore save skipped/deferred for resume_id=%s: %s", resume_id, exc)

    return ResumeUploadResponse(
        resume_id=resume_id,
        file_name=(file.filename or f"resume.{file_type}")[:200],
        file_type=file_type,
        file_size_bytes=len(content),
        extraction_method=method,
        raw_text=raw_text[:45000],
        missing_sections=missing_sections,
        status="extracted",
    )


@router.post("/verify")
async def verify_extracted_resume(
    body: ResumeVerificationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Allow authenticated user to verify or edit extracted resume text."""
    validate_safe_id(body.resume_id, "resume_id")
    if not body.consent_given:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Consent is required.")

    missing = detect_missing_sections(body.raw_text)
    try:
        db = get_firestore_client()
        doc_ref = db.collection("resumes").document(body.resume_id)
        snap = doc_ref.get()
        if snap.exists and snap.to_dict().get("userId") != current_user.uid:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this resume.")

        doc_ref.set(
            {
                "resumeId": body.resume_id,
                "userId": current_user.uid,
                "rawText": body.raw_text,
                "missingSections": missing,
                "status": "verified",
                "updatedAt": firestore.SERVER_TIMESTAMP,
            },
            merge=True,
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Server-side Firestore verify save skipped/deferred for resume_id=%s: %s", body.resume_id, exc)
    return {"resume_id": body.resume_id, "missing_sections": missing, "status": "verified"}
