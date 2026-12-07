"""Firebase Admin SDK initialization for token verification and Firestore persistence."""

import json
import logging
from pathlib import Path
from typing import Optional

import firebase_admin
from firebase_admin import auth, credentials, firestore

from backend.config import get_settings

logger = logging.getLogger("career_guidance.firebase")

_firebase_app: Optional[firebase_admin.App] = None


def _resolve_project_id() -> str:
    settings = get_settings()
    if settings.FIREBASE_PROJECT_ID:
        return settings.FIREBASE_PROJECT_ID
    cfg_path = Path(__file__).resolve().parent.parent / "firebase-applet-config.json"
    if cfg_path.exists():
        data = json.loads(cfg_path.read_text(encoding="utf-8"))
        return data.get("projectId", "")
    return ""


def _resolve_database_id() -> str:
    settings = get_settings()
    if settings.FIREBASE_DATABASE_ID:
        return settings.FIREBASE_DATABASE_ID
    cfg_path = Path(__file__).resolve().parent.parent / "firebase-applet-config.json"
    if cfg_path.exists():
        data = json.loads(cfg_path.read_text(encoding="utf-8"))
        return data.get("firestoreDatabaseId", "(default)")
    return "(default)"


def get_firebase_app() -> firebase_admin.App:
    """Initialize Firebase Admin SDK once using ADC or projectId."""
    global _firebase_app
    if _firebase_app is not None:
        return _firebase_app

    if firebase_admin._apps:
        _firebase_app = firebase_admin.get_app()
        return _firebase_app

    settings = get_settings()
    project_id = _resolve_project_id()
    options = {"projectId": project_id} if project_id else {}

    if settings.GOOGLE_APPLICATION_CREDENTIALS:
        cred_path = Path(settings.GOOGLE_APPLICATION_CREDENTIALS)
        if cred_path.exists():
            cred = credentials.Certificate(str(cred_path))
            _firebase_app = firebase_admin.initialize_app(cred, options=options)
        else:
            logger.warning(
                "GOOGLE_APPLICATION_CREDENTIALS path does not exist (%s); falling back to ADC/projectId.",
                cred_path,
            )
            _firebase_app = firebase_admin.initialize_app(options=options)
    else:
        _firebase_app = firebase_admin.initialize_app(options=options)

    logger.info("Firebase Admin initialized for project=%s", project_id or "default")
    return _firebase_app


def get_firestore_client():
    """Return a Firestore client bound to the configured database ID."""
    app = get_firebase_app()
    database_id = _resolve_database_id()
    if database_id and database_id not in ("(default)", "default"):
        return firestore.client(app=app, database_id=database_id)
    return firestore.client(app=app)


def verify_firebase_id_token(id_token: str) -> dict:
    """Verify a Firebase ID token without requiring IAM permissions."""
    get_firebase_app()
    return auth.verify_id_token(id_token)
