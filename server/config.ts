import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

export interface AppConfig {
  appName: string;
  appUrl: string;
  environment: string;
  developmentMode: boolean;
  port: number;
  geminiModel: string;
  firebaseProjectId: string;
  firebaseDatabaseId: string;
  googleApplicationCredentials: string;
  maxUploadBytes: number;
  uploadDir: string;
  allowedOrigins: string[];
  authorizedJobFeedUrl: string;
  authorizedJobFeedApiKey: string;
  enableSampleJobs: boolean;
}

const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

function cleanEnv(value: string | undefined): string {
  return (value ?? '').trim().replace(/^["']|["']$/g, '');
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const cleaned = cleanEnv(value);
  if (!cleaned) return fallback;
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  const cleaned = cleanEnv(value).toLowerCase();
  if (!cleaned) return fallback;
  if (['true', '1', 'yes', 'on'].includes(cleaned)) return true;
  if (['false', '0', 'no', 'off'].includes(cleaned)) return false;
  return fallback;
}

export function resolveGeminiApiKey(): string {
  const candidates = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY];
  for (const raw of candidates) {
    const cleaned = cleanEnv(raw);
    if (cleaned && cleaned !== 'MY_GEMINI_API_KEY') {
      return cleaned;
    }
  }
  return '';
}

export function readFirebaseAppletConfig(): {
  projectId?: string;
  firestoreDatabaseId?: string;
} {
  const moduleDir = typeof import.meta?.dirname === 'string' ? import.meta.dirname : process.cwd();
  const candidates = [
    path.resolve(moduleDir, '..', 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const raw = fs.readFileSync(cfgPath, 'utf-8');
      return JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    } catch {
      // try next path
    }
  }
  return {};
}

export function getConfig(): AppConfig {
  const appletCfg = readFirebaseAppletConfig();
  const appUrl = cleanEnv(process.env.APP_URL);
  const rawOrigins = cleanEnv(process.env.ALLOWED_ORIGINS);
  const configuredOrigins = rawOrigins
    ? rawOrigins.split(',').map((o) => o.trim()).filter(Boolean)
    : DEFAULT_ORIGINS;
  const originsSet = new Set<string>(configuredOrigins);
  if (appUrl && appUrl !== 'MY_APP_URL') {
    originsSet.add(appUrl.replace(/\/$/, ''));
  }

  const environment =
    cleanEnv(process.env.NODE_ENV) || cleanEnv(process.env.ENVIRONMENT) || 'production';
  // Do not force local/development mode solely because DEVELOPMENT_MODE=true;
  // local mode is reserved for genuine Firebase authentication failures.
  const developmentMode = false;

  return {
    appName: 'AI Powered Career Guidance',
    appUrl: appUrl === 'MY_APP_URL' ? '' : appUrl,
    environment,
    developmentMode,
    port: 3000,
    geminiModel: cleanEnv(process.env.GEMINI_MODEL) || 'gemini-4-hydrogen',
    firebaseProjectId: appletCfg.projectId || cleanEnv(process.env.FIREBASE_PROJECT_ID) || '',
    firebaseDatabaseId:
      appletCfg.firestoreDatabaseId || cleanEnv(process.env.FIREBASE_DATABASE_ID) || '(default)',
    googleApplicationCredentials: cleanEnv(process.env.GOOGLE_APPLICATION_CREDENTIALS),
    maxUploadBytes: parsePositiveInt(process.env.MAX_UPLOAD_BYTES, 10 * 1024 * 1024),
    uploadDir: cleanEnv(process.env.UPLOAD_DIR) || '/tmp/career_guidance_uploads',
    allowedOrigins: Array.from(originsSet),
    authorizedJobFeedUrl: cleanEnv(process.env.AUTHORIZED_JOB_FEED_URL),
    authorizedJobFeedApiKey: cleanEnv(process.env.AUTHORIZED_JOB_FEED_API_KEY),
    enableSampleJobs: parseBoolean(process.env.ENABLE_SAMPLE_JOBS, true),
  };
}
