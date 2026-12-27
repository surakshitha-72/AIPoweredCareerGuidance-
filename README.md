# AI Powered Career Guidance

Modular, evidence-grounded career intelligence platform built with **Node.js / Express**, **Google Gemini (`@google/genai`)**, **pdf-parse**, **mammoth**, **Firebase Authentication & Firestore**, and **Bootstrap 5**.

## Architecture

- `server.ts` & `server/` — Express API server on port `3000`, Firebase ID token verification, PDF/DOCX extraction (`pdf-parse` / `mammoth`) with optional Gemini OCR fallback, Google Gemini structured JSON analysis, explainable weighted scoring, career recommender, Gemini-embedding + TF-IDF cosine job matcher, and pluggable authorized job providers.
- `frontend/` — Multi-page HTML5, CSS3, ES-module JavaScript, Bootstrap 5, and Chart.js interface (`index.html`, `dashboard.html`, `upload.html`, `analysis.html`, `jobs.html`, `career_roadmap.html`).
- `firestore.rules` & `firebase-blueprint.json` — User-isolated Firestore security rules across `users`, `resumes`, `resume_analyses`, `career_recommendations`, `job_listings`, `saved_jobs`, and `skill_gap_reports`.

## Local Setup & Execution (Node.js)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and populate your server-side secrets (in Google AI Studio, configure `GEMINI_API_KEY` under **Settings > Secrets**):

```bash
cp .env.example .env
```

- `GEMINI_API_KEY`: Server-side Google Gemini API key (never exposed to frontend JavaScript).
- `FIREBASE_PROJECT_ID` and `FIREBASE_DATABASE_ID`: Pre-populated from `firebase-applet-config.json`.
- `AUTHORIZED_JOB_FEED_URL` / `AUTHORIZED_JOB_FEED_API_KEY` (optional): Connect licensed/authorized job APIs. Sample development listings remain clearly labeled (`source_type: "sample_dataset"`).

### 3. Run the application

Development mode (Express + Vite middlewares on port `3000`):

```bash
npm run dev
```

Production build & start:

```bash
npm run build
npm start
```

### 4. Run unit & integration tests

```bash
npx tsx --test tests/server.test.ts
```

## Security Safeguards

- `GEMINI_API_KEY` and `AUTHORIZED_JOB_FEED_API_KEY` stay strictly in server `process.env`.
- Protected Express routes verify Firebase ID tokens via `Authorization: Bearer <token>` and require verified email accounts.
- Uploaded resumes undergo extension, MIME, size, and binary magic-byte validation (`%PDF-` / `PK\x03\x04`).
- External job application links are validated against unsafe schemes and private/loopback network targets, and applications are never marked submitted without official platform confirmation.
Firebase authentication configuration updated.
