"""Authenticated user profile routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from google.cloud import firestore

from backend.auth.authentication import AuthenticatedUser, get_current_user
from backend.firebase_config import get_firestore_client
from backend.models.user import UserProfileUpdate

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("/me")
async def get_my_profile(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Fetch or bootstrap the authenticated user's profile in Firestore."""
    try:
        db = get_firestore_client()
        doc_ref = db.collection("users").document(current_user.uid)
        snap = doc_ref.get()
        if snap.exists:
            return snap.to_dict()
        payload = {
            "uid": current_user.uid,
            "name": current_user.name,
            "email": current_user.email,
            "photoUrl": current_user.picture or "",
            "consentAccepted": False,
            "createdAt": firestore.SERVER_TIMESTAMP,
            "updatedAt": firestore.SERVER_TIMESTAMP,
        }
        doc_ref.set(payload)
        return {"uid": current_user.uid, "name": current_user.name, "email": current_user.email}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Firestore profile read unavailable: {exc}",
        ) from exc


@router.put("/me")
async def update_my_profile(
    body: UserProfileUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update authenticated user's display name and consent status."""
    try:
        db = get_firestore_client()
        doc_ref = db.collection("users").document(current_user.uid)
        doc_ref.set(
            {
                "uid": current_user.uid,
                "name": body.name,
                "email": current_user.email,
                "consentAccepted": body.consent_accepted,
                "updatedAt": firestore.SERVER_TIMESTAMP,
            },
            merge=True,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Firestore profile update unavailable: {exc}",
        ) from exc
    return {"uid": current_user.uid, "name": body.name, "consent_accepted": body.consent_accepted}
