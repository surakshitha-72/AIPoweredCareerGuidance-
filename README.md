# AI Powered Career Guidance

Modular, evidence-grounded career intelligence platform built with **Python 3.11+ / FastAPI**, **Google Gemini (`google-genai`)**, **PyMuPDF**, **python-docx**, **sentence-transformers**, **scikit-learn**, **Firebase Authentication & Firestore**, and **Bootstrap 5**.

## Architecture

- `backend/` — FastAPI API server, Firebase ID token verification, PDF/DOCX extraction, Google Gemini structured JSON analysis, explainable weighted scoring, career recommender, semantic job matcher, and pluggable authorized job providers.
- `frontend/` — Multi-page HTML5, CSS3, ES-module JavaScript, Bootstrap 5, and Chart.js interface (`index.html`, `dashboard.html`, `upload.html`, `analysis.html`, `jobs.html`, `career_roadmap.html`).
- `firestore.rules` & `firebase-blueprint.json` — User-isolated Firestore security rules across `users`, `resumes`, `resume_analyses`, `career_recommendations`, `job_listings`, `saved_jobs`, and `skill_gap_reports`.
- `Dockerfile` — Container build ready for Google Cloud Run.

## Local Setup & Execution (Python FastAPI)

### 1. Create Python 3.11+ virtual environment & install dependencies

```bash
python3.11 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

*(Optional OCR support for scanned PDFs requires Tesseract installed on the OS, e.g. `sudo apt-get install tesseract-ocr` or `brew install tesseract`.)*

### 2. Configure environment variables

Copy `.env.example` to `.env` and populate your server-side secrets:

```bash
cp .env.example .env
```

Required variables:
- `GEMINI_API_KEY`: Server-side Google Gemini API key (never exposed to frontend JavaScript).
- `FIREBASE_PROJECT_ID` and `FIREBASE_DATABASE_ID`: Pre-populated from `firebase-applet-config.json`.
- `GOOGLE_APPLICATION_CREDENTIALS`: Path to a Firebase service account JSON if running server-side Firestore writes outside Google Cloud Run ADC.
- `AUTHORIZED_JOB_FEED_URL` / `AUTHORIZED_JOB_FEED_API_KEY` (optional): Connect licensed/authorized job APIs. Sample development listings remain clearly labeled (`source_type: "sample_dataset"`).

### 3. Run the FastAPI server

```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8080 --reload
```

Open `http://localhost:8080` to access the full application served directly by FastAPI.

### 4. Run unit tests

```bash
pytest -v
```

## Deploy to Google Cloud Run

```bash
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/ai-career-guidance
gcloud run deploy ai-career-guidance \
  --image gcr.io/YOUR_PROJECT_ID/ai-career-guidance \
  --platform managed \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_MODEL=gemini-4-hydrogen,FIREBASE_PROJECT_ID=YOUR_PROJECT_ID \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
```

## Security Safeguards

- `GEMINI_API_KEY` stays strictly in server environment variables.
- Protected FastAPI routes verify Firebase ID tokens via `Authorization: Bearer <token>`.
- Uploaded resumes undergo extension, MIME, size, and binary magic-byte validation (`%PDF-` / `PK\x03\x04`).
- External job application links are validated against unsafe schemes and private/loopback SSRF targets, and applications are never marked submitted without official platform confirmation.
