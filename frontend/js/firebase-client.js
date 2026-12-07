import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.3.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.3.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.3.1/firebase-firestore.js';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

let appInstance = null;
let authInstance = null;
let dbInstance = null;
let configCache = null;

export async function getFirebaseConfig() {
  if (configCache) return configCache;
  const response = await fetch('/firebase-applet-config.json', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('Unable to load firebase-applet-config.json');
  }
  configCache = await response.json();
  return configCache;
}

export async function initFirebase() {
  if (appInstance && authInstance && dbInstance) {
    return { app: appInstance, auth: authInstance, db: dbInstance, config: configCache };
  }
  const config = await getFirebaseConfig();
  appInstance = initializeApp(config);
  authInstance = getAuth(appInstance);
  dbInstance = getFirestore(appInstance, config.firestoreDatabaseId);
  await testConnection(dbInstance);
  return { app: appInstance, auth: authInstance, db: dbInstance, config };
}

async function testConnection(db) {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function handleFirestoreError(error, operationType, path) {
  const user = authInstance?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: user?.uid || null,
      email: user?.email || null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId || null,
      providerInfo: (user?.providerData || []).map((p) => ({
        providerId: p.providerId,
        email: p.email
      }))
    }
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function showToast(message, type = 'info') {
  let stack = document.getElementById('toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const item = document.createElement('div');
  item.className = `toast-item ${type}`;
  item.textContent = message;
  stack.appendChild(item);
  setTimeout(() => {
    item.remove();
  }, 4200);
}

export function sanitizeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function generateId(prefix = 'doc') {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getApiBaseUrl() {
  if (window.__CAREER_API_URL__) return window.__CAREER_API_URL__.replace(/\/$/, '');
  const saved = localStorage.getItem('career_api_base_url');
  if (saved) return saved.replace(/\/$/, '');
  return '';
}

export async function checkPythonBackendHealth() {
  const base = getApiBaseUrl();
  try {
    const res = await fetch(`${base}/api/health`, { method: 'GET' });
    if (!res.ok) return { available: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { available: false };
    const data = await res.json();
    return { available: data?.backend === 'fastapi-python', data };
  } catch {
    return { available: false };
  }
}

export async function authorizedApiFetch(path, options = {}) {
  const { auth } = await initFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  const token = await user.getIdToken();
  const base = getApiBaseUrl();
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(`${base}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.detail) detail = errJson.detail;
    } catch {
      // ignore non-json error
    }
    throw new Error(detail);
  }
  return res.json();
}

export {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
};
