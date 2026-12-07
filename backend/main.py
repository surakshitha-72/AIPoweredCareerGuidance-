"""FastAPI entry point for AI Powered Career Guidance."""

import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded

from backend.config import get_settings, resolve_gemini_api_key
from backend.routes import (
    analysis_routes,
    career_routes,
    job_routes,
    resume_routes,
    user_routes,
)
from backend.utils.security import limiter

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)

settings = get_settings()
BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Modular FastAPI backend for AI Powered Career Guidance.",
)

app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": "Rate limit exceeded. Please wait before retrying."},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(user_routes.router)
app.include_router(resume_routes.router)
app.include_router(analysis_routes.router)
app.include_router(career_routes.router)
app.include_router(job_routes.router)


@app.get("/api/health")
async def health_check():
    """Health check endpoint confirming FastAPI Python backend availability."""
    return {
        "status": "ok",
        "backend": "fastapi-python",
        "gemini_configured": bool(resolve_gemini_api_key()),
    }


@app.get("/firebase-applet-config.json")
async def get_firebase_applet_config():
    """Serve non-secret public Firebase web SDK configuration."""
    cfg_path = BASE_DIR / "firebase-applet-config.json"
    if cfg_path.exists():
        return FileResponse(cfg_path, media_type="application/json")
    return JSONResponse(status_code=404, content={"detail": "Firebase config not found."})


src_assets_dir = BASE_DIR / "src" / "assets"
if src_assets_dir.exists():
    app.mount("/src/assets", StaticFiles(directory=str(src_assets_dir)), name="src-assets")

if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
