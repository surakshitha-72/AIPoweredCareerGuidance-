import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getConfig, readFirebaseAppletConfig } from './config.ts';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
  picture?: string;
  authMode: 'firebase' | 'development';
  authWarning?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

function resolveProjectId(): string {
  const appletCfg = readFirebaseAppletConfig();
  if (appletCfg.projectId) return appletCfg.projectId;
  const cfg = getConfig();
  return cfg.firebaseProjectId || '';
}

function resolveDatabaseId(): string {
  const appletCfg = readFirebaseAppletConfig();
  if (
    appletCfg.firestoreDatabaseId &&
    appletCfg.firestoreDatabaseId !== '(default)' &&
    appletCfg.firestoreDatabaseId !== 'default'
  ) {
    return appletCfg.firestoreDatabaseId;
  }
  const cfg = getConfig();
  if (
    cfg.firebaseDatabaseId &&
    cfg.firebaseDatabaseId !== '(default)' &&
    cfg.firebaseDatabaseId !== 'default'
  ) {
    return cfg.firebaseDatabaseId;
  }
  return '(default)';
}

export function getFirebaseAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  const projectId = resolveProjectId();
  if (projectId && projectId !== 'remixed-project-id') {
    return initializeApp({ projectId });
  }
  return initializeApp();
}

export function getAdminFirestore(): Firestore | null {
  const cfg = getConfig();
  if (cfg.developmentMode) {
    return null;
  }
  try {
    const app = getFirebaseAdminApp();
    const dbId = resolveDatabaseId();
    if (dbId && dbId !== '(default)' && dbId !== 'default') {
      return getFirestore(app, dbId);
    }
    return getFirestore(app);
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdToken(idToken: string) {
  const app = getFirebaseAdminApp();
  return getAuth(app).verifyIdToken(idToken);
}

function decodeUnverifiedJwtClaims(authHeader?: string): Record<string, unknown> | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+([^.\s]+)\.([^.\s]+)\.[^.\s]+$/i.exec(authHeader.trim());
  if (!match || !match[2]) return null;
  try {
    const json = Buffer.from(match[2], 'base64url').toString('utf8');
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function buildDevelopmentUser(
  authHeader?: string,
  authWarning?: string,
): AuthenticatedUser {
  const claims = decodeUnverifiedJwtClaims(authHeader);
  const uid = String(claims?.user_id || claims?.sub || 'dev_local_user').replace(
    /[^a-zA-Z0-9_-]/g,
    '_',
  );
  const email =
    typeof claims?.email === 'string' && claims.email
      ? claims.email
      : 'dev@local.career-guidance';
  const name =
    typeof claims?.name === 'string' && claims.name ? claims.name : 'Local Developer';
  return {
    uid: uid || 'dev_local_user',
    email,
    name,
    emailVerified: true,
    picture: typeof claims?.picture === 'string' ? claims.picture : undefined,
    authMode: 'development',
    authWarning,
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const cfg = getConfig();
  const authHeader = req.headers.authorization || '';

  if (cfg.developmentMode) {
    req.user = buildDevelopmentUser(
      authHeader,
      authHeader
        ? undefined
        : 'Running in local development mode without Firebase token verification.',
    );
    next();
    return;
  }

  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match || !match[1]) {
    res.status(401).json({
      detail: 'Authentication required. Sign in with Google or enable DEVELOPMENT_MODE=true.',
    });
    return;
  }

  let decoded: Record<string, unknown>;
  try {
    decoded = (await verifyFirebaseIdToken(match[1])) as Record<string, unknown>;
  } catch {
    res.status(401).json({
      detail:
        'Firebase authentication session could not be verified. Please sign in again or enable DEVELOPMENT_MODE=true.',
    });
    return;
  }

  const uid = String(decoded.uid || decoded.sub || '');
  if (!uid) {
    res.status(401).json({ detail: 'Authenticated token does not include a valid user ID.' });
    return;
  }

  const emailVerified = Boolean(decoded.email_verified);
  if (!emailVerified) {
    res.status(403).json({ detail: 'Verified email address is required.' });
    return;
  }

  const email = typeof decoded.email === 'string' ? decoded.email : '';
  const fallbackName = email ? email.split('@')[0] : 'Candidate';
  const name = typeof decoded.name === 'string' && decoded.name ? decoded.name : fallbackName;

  req.user = {
    uid,
    email,
    name,
    emailVerified,
    picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
    authMode: 'firebase',
  };
  next();
}

/**
 * Non-blocking authentication middleware for resume upload, analysis,
 * skill-gap roadmaps, job matching, market intelligence, and career coaching.
 * Uses verified Firebase auth when available, and gracefully falls back to
 * Local Career Coach Mode when Firebase Auth is unavailable or blocked.
 */
export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const cfg = getConfig();
  const authHeader = req.headers.authorization || '';
  const clientDevMode = String(req.headers['x-dev-mode'] || '').toLowerCase() === 'true';

  if (cfg.developmentMode || clientDevMode) {
    req.user = buildDevelopmentUser(
      authHeader,
      authHeader ? undefined : 'Authentication unavailable. Running in Local Career Coach Mode.',
    );
    next();
    return;
  }

  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match || !match[1]) {
    req.user = buildDevelopmentUser(
      undefined,
      'Authentication unavailable. Running in Local Career Coach Mode.',
    );
    next();
    return;
  }

  try {
    const decoded = (await verifyFirebaseIdToken(match[1])) as Record<string, unknown>;
    const uid = String(decoded.uid || decoded.sub || '');
    if (!uid) {
      req.user = buildDevelopmentUser(
        authHeader,
        'Authentication unavailable. Running in Local Career Coach Mode.',
      );
      next();
      return;
    }
    const email = typeof decoded.email === 'string' ? decoded.email : '';
    const fallbackName = email ? email.split('@')[0] : 'Candidate';
    const name = typeof decoded.name === 'string' && decoded.name ? decoded.name : fallbackName;

    req.user = {
      uid,
      email,
      name,
      emailVerified: Boolean(decoded.email_verified),
      picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
      authMode: 'firebase',
    };
  } catch {
    req.user = buildDevelopmentUser(
      authHeader,
      'Authentication unavailable. Running in Local Career Coach Mode.',
    );
  }
  next();
}

export const optionalUploadAuth = optionalAuth;
