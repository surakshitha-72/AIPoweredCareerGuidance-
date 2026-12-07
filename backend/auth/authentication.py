"""FastAPI dependency for verifying Firebase Authentication Bearer tokens."""

from dataclasses import dataclass
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.firebase_config import verify_firebase_id_token

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthenticatedUser:
    uid: str
    email: str
    name: str
    email_verified: bool
    picture: Optional[str] = None


async def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> AuthenticatedUser:
    """Validate Authorization: Bearer <firebase_id_token> on protected routes."""
    if creds is None or creds.scheme.lower() != "bearer" or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Bearer authentication token.",
        )

    try:
        decoded = verify_firebase_id_token(creds.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token.",
        ) from exc

    uid = decoded.get("uid") or decoded.get("sub")
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated token does not include a valid user ID.",
        )

    email_verified = bool(decoded.get("email_verified", False))
    if not email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verified email address is required.",
        )

    return AuthenticatedUser(
        uid=uid,
        email=decoded.get("email", ""),
        name=decoded.get("name", decoded.get("email", "Candidate").split("@")[0]),
        email_verified=email_verified,
        picture=decoded.get("picture"),
    )
