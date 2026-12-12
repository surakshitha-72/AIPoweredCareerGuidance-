import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.3.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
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

export const LOCAL_DEV_USER = {
  uid: 'dev_local_user',
  displayName: 'Local Developer',
  email: 'dev@local.career-guidance',
  photoURL: '',
  emailVerified: true,
  isLocalMode: true
};

const LOCAL_STORAGE_KEY = 'career_guidance_local_store_v1';

let appInstance = null;
let authInstance = null;
let dbInstance = null;
let configCache = null;
let firebaseInitAttempted = false;
let firebaseUnavailableReason = null;

function readLocalStore() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalStore(store) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('Unable to persist local storage cache:', err);
  }
}

function normalizeLocalRecord(data) {
  const nowSec = Math.floor(Date.now() / 1000);
  const copy = { ...(data || {}) };
  if (!copy.createdAt || typeof copy.createdAt?.seconds !== 'number') {
    copy.createdAt = { seconds: nowSec };
  }
  copy.updatedAt = { seconds: nowSec };
  return copy;
}

export const localStore = {
  list(collectionName, userId) {
    const store = readLocalStore();
    const bucket = store[collectionName] || {};
    return Object.values(bucket)
      .filter((item) => !userId || item?.userId === userId)
      .sort((a, b) => (b?.createdAt?.seconds || 0) - (a?.createdAt?.seconds || 0));
  },
  get(collectionName, docId) {
    const store = readLocalStore();
    return store[collectionName]?.[docId] || null;
  },
  set(collectionName, docId, payload, merge = true) {
    const store = readLocalStore();
    if (!store[collectionName]) store[collectionName] = {};
    const existing = merge ? store[collectionName][docId] || {} : {};
    store[collectionName][docId] = normalizeLocalRecord({
      ...existing,
      ...payload,
      createdAt: existing.createdAt || payload?.createdAt
    });
    writeLocalStore(store);
    return store[collectionName][docId];
  },
  update(collectionName, docId, updates) {
    return this.set(collectionName, docId, updates, true);
  },
  remove(collectionName, docId) {
    const store = readLocalStore();
    if (store[collectionName]) {
      delete store[collectionName][docId];
      writeLocalStore(store);
    }
  }
};

export async function listRecordsSafe(db, collectionName, userId, maxItems = 20) {
  if (!db) {
    return localStore.list(collectionName, userId).slice(0, maxItems);
  }
  try {
    const snap = await getDocs(
      query(collection(db, collectionName), where('userId', '==', userId), limit(maxItems))
    );
    const items = snap.docs
      .map((d) => d.data())
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    return items;
  } catch (err) {
    console.warn(`Firestore list fallback for ${collectionName}:`, err?.message || err);
    return localStore.list(collectionName, userId).slice(0, maxItems);
  }
}

export async function getRecordSafe(db, collectionName, docId) {
  if (!db) {
    return localStore.get(collectionName, docId);
  }
  try {
    const snap = await getDoc(doc(db, collectionName, docId));
    return snap.exists() ? snap.data() : localStore.get(collectionName, docId);
  } catch (err) {
    console.warn(`Firestore get fallback for ${collectionName}/${docId}:`, err?.message || err);
    return localStore.get(collectionName, docId);
  }
}

export async function saveRecordSafe(db, collectionName, docId, payload, merge = true) {
  localStore.set(collectionName, docId, payload, merge);
  if (!db) {
    return { storage: 'local', id: docId };
  }
  try {
    await setDoc(
      doc(db, collectionName, docId),
      {
        ...payload,
        createdAt: payload.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      },
      { merge }
    );
    return { storage: 'firestore', id: docId };
  } catch (err) {
    console.warn(`Firestore write fallback for ${collectionName}/${docId}:`, err?.message || err);
    return { storage: 'local', id: docId, warning: err?.message || 'Saved locally.' };
  }
}

export async function updateRecordSafe(db, collectionName, docId, updates) {
  localStore.update(collectionName, docId, updates);
  if (!db) {
    return { storage: 'local', id: docId };
  }
  try {
    await updateDoc(doc(db, collectionName, docId), {
      ...updates,
      updatedAt: serverTimestamp()
    });
    return { storage: 'firestore', id: docId };
  } catch (err) {
    console.warn(`Firestore update fallback for ${collectionName}/${docId}:`, err?.message || err);
    return { storage: 'local', id: docId, warning: err?.message || 'Updated locally.' };
  }
}

export async function deleteRecordSafe(db, collectionName, docId) {
  localStore.remove(collectionName, docId);
  if (!db) {
    return { storage: 'local', id: docId };
  }
  try {
    await deleteDoc(doc(db, collectionName, docId));
    return { storage: 'firestore', id: docId };
  } catch (err) {
    console.warn(`Firestore delete fallback for ${collectionName}/${docId}:`, err?.message || err);
    return { storage: 'local', id: docId };
  }
}

export async function getFirebaseConfig() {
  if (configCache) return configCache;
  try {
    const response = await fetch('/firebase-applet-config.json', {
      cache: 'no-store',
      credentials: 'include'
    });
    if (!response.ok) {
      return null;
    }
    configCache = await response.json();
    return configCache;
  } catch {
    return null;
  }
}

export async function initFirebase() {
  if (appInstance && authInstance && dbInstance) {
    return {
      app: appInstance,
      auth: authInstance,
      db: dbInstance,
      config: configCache,
      unavailable: false
    };
  }
  if (firebaseInitAttempted && firebaseUnavailableReason) {
    return {
      app: null,
      auth: null,
      db: null,
      config: configCache,
      unavailable: true,
      error: firebaseUnavailableReason
    };
  }

  firebaseInitAttempted = true;
  try {
    const config = await getFirebaseConfig();
    if (!config?.apiKey || !config?.authDomain || !config?.projectId) {
      firebaseUnavailableReason = 'Firebase configuration unavailable; running in local mode.';
      return {
        app: null,
        auth: null,
        db: null,
        config: null,
        unavailable: true,
        error: firebaseUnavailableReason
      };
    }
    appInstance = initializeApp(config);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance, config.firestoreDatabaseId);
    void testConnection(dbInstance);
    firebaseUnavailableReason = null;
    return {
      app: appInstance,
      auth: authInstance,
      db: dbInstance,
      config,
      unavailable: false
    };
  } catch (err) {
    firebaseUnavailableReason = err instanceof Error ? err.message : 'Firebase initialization failed.';
    console.warn('Firebase unavailable, continuing in local mode:', firebaseUnavailableReason);
    return {
      app: null,
      auth: null,
      db: null,
      config: configCache,
      unavailable: true,
      error: firebaseUnavailableReason
    };
  }
}

async function testConnection(db) {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // Offline or restricted Firestore should not crash the UI
  }
}

export function handleFirestoreError(error, operationType, path) {
  const user = authInstance?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: user?.uid || LOCAL_DEV_USER.uid,
      email: user?.email || LOCAL_DEV_USER.email
    }
  };
  console.warn('Firestore Error (handled):', JSON.stringify(errInfo));
  return errInfo;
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
  }, 4500);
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

export async function checkBackendHealth() {
  const base = getApiBaseUrl();
  const tryCheck = async (targetBase) => {
    const res = await fetch(`${targetBase}/api/health`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    if (!res.ok) return { available: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { available: false };
    const data = await res.json();
    const isBackendReady = data?.backend === 'node-express' || data?.backend === 'fastapi-python';
    return { available: isBackendReady, data };
  };

  try {
    const primary = await tryCheck(base);
    if (primary.available) return primary;
  } catch {
    // Fall back to same-origin below if a stale base URL failed
  }

  if (base) {
    try {
      const sameOrigin = await tryCheck('');
      if (sameOrigin.available) {
        localStorage.removeItem('career_api_base_url');
        return sameOrigin;
      }
    } catch {
      // ignore
    }
  }
  return { available: false };
}

export const checkPythonBackendHealth = checkBackendHealth;

async function refreshPreviewCookieSession(cookieCheckUrl = '/___cookie_check.html') {
  if (typeof document === 'undefined') return false;
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.setAttribute('aria-hidden', 'true');
    const timer = setTimeout(() => {
      iframe.remove();
      resolve(false);
    }, 4000);
    iframe.onload = () => {
      clearTimeout(timer);
      setTimeout(() => {
        iframe.remove();
        resolve(true);
      }, 250);
    };
    iframe.onerror = () => {
      clearTimeout(timer);
      iframe.remove();
      resolve(false);
    };
    iframe.src = cookieCheckUrl;
    document.body.appendChild(iframe);
  });
}

async function resolveOptionalBearerToken() {
  try {
    const { auth, unavailable } = await initFirebase();
    if (unavailable || !auth?.currentUser) {
      return {
        token: null,
        warning: null
      };
    }
    try {
      const token = await auth.currentUser.getIdToken();
      if (!token) {
        return {
          token: null,
          warning: 'Firebase ID token unavailable — continuing in anonymous local mode.'
        };
      }
      return { token, warning: null };
    } catch {
      return {
        token: null,
        warning: 'Could not refresh Firebase token — continuing upload/request in local mode.'
      };
    }
  } catch {
    return {
      token: null,
      warning: 'Authentication unavailable — continuing in anonymous local mode.'
    };
  }
}

export async function authorizedApiFetch(path, options = {}) {
  const { token, warning } = await resolveOptionalBearerToken();
  if (warning) {
    console.warn(warning);
    showToast(warning, 'info');
  }

  const executeRequest = async (targetBase, bearerToken) => {
    const headers = new Headers(options.headers || {});
    if (bearerToken) {
      headers.set('Authorization', `Bearer ${bearerToken}`);
    } else {
      headers.set('X-Dev-Mode', 'true');
    }
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (!headers.has('X-Requested-With')) {
      headers.set('X-Requested-With', 'XMLHttpRequest');
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      return await fetch(`${targetBase}${path}`, {
        ...options,
        credentials: options.credentials ?? 'include',
        redirect: 'manual',
        headers,
        signal: options.signal || controller.signal
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const base = getApiBaseUrl();
  let activeBase = base;
  let res;
  try {
    res = await executeRequest(activeBase, token);
  } catch (err) {
    if (base) {
      activeBase = '';
      res = await executeRequest('', token);
      localStorage.removeItem('career_api_base_url');
    } else if (err?.name === 'AbortError') {
      throw new Error('Server request timed out. Please try again.');
    } else {
      throw new Error(err?.message || 'Network error reaching the backend server.');
    }
  }

  let contentType = res.headers.get('content-type') || '';
  if (
    res.type === 'opaqueredirect' ||
    (res.redirected && res.url.includes('___cookie_check')) ||
    (contentType.includes('text/html') && !contentType.includes('application/json'))
  ) {
    const cookieUrl = res.redirected && res.url.includes('___cookie_check')
      ? res.url
      : '/___cookie_check.html';
    const refreshed = await refreshPreviewCookieSession(cookieUrl);
    if (refreshed) {
      const fresh = await resolveOptionalBearerToken();
      res = await executeRequest(activeBase, fresh.token);
      contentType = res.headers.get('content-type') || '';
    }
  }

  if (res.type === 'opaqueredirect' || (res.redirected && res.url.includes('___cookie_check'))) {
    throw new Error(
      'Preview session verification redirected this request. Please reload the page or open the app preview in a new browser tab, then try again.'
    );
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const errJson = await res.json();
        if (errJson?.detail) detail = errJson.detail;
        else if (errJson?.message) detail = errJson.message;
      } catch {
        // ignore json parse error
      }
    } else {
      try {
        const text = (await res.text()).trim();
        if (text && !text.startsWith('<')) detail = text.slice(0, 220);
      } catch {
        // ignore text read error
      }
    }
    throw new Error(detail);
  }
  if (!contentType.includes('application/json')) {
    throw new Error('Server returned a non-JSON response. Please refresh the page and try again.');
  }
  return res.json();
}

export {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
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
