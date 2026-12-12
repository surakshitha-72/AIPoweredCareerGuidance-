import {
  initFirebase,
  LOCAL_DEV_USER,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  checkBackendHealth,
  localStore,
  showToast
} from './firebase-client.js';

const PENDING_REDIRECT_KEY = 'career_guidance_auth_redirect';
const LOCAL_MODE_KEY = 'career_guidance_local_mode_v1';
const LOCAL_BANNER_MESSAGE = 'Authentication unavailable. Running in Local Career Coach Mode.';

let signInInFlight = false;
let landingBound = false;

export function enableLocalCoachMode(reason = 'auth_unavailable') {
  const payload = {
    active: true,
    reason,
    host: window.location?.host || '',
    updatedAt: Date.now()
  };
  try {
    sessionStorage.setItem(LOCAL_MODE_KEY, JSON.stringify(payload));
    localStorage.setItem(LOCAL_MODE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / restricted storage errors
  }
  return payload;
}

export function clearLocalCoachMode() {
  try {
    sessionStorage.removeItem(LOCAL_MODE_KEY);
    localStorage.removeItem(LOCAL_MODE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getLocalCoachMode() {
  for (const storage of [sessionStorage, localStorage]) {
    try {
      const raw = storage.getItem(LOCAL_MODE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.active) return parsed;
    } catch {
      // Ignore malformed storage entries
    }
  }
  return { active: false, reason: null };
}

function isAuthBlockedOrUnavailableError(error) {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || '').toLowerCase();
  if (
    [
      'auth/unauthorized-domain',
      'auth/operation-not-allowed',
      'auth/invalid-api-key',
      'auth/app-not-authorized',
      'auth/network-request-failed',
      'auth/internal-error',
      'auth/configuration-not-found',
      'auth/web-storage-unsupported',
      'auth/invalid-app-credential'
    ].includes(code)
  ) {
    return true;
  }
  return (
    msg.includes('unauthorized-domain') ||
    msg.includes('authorized domain') ||
    msg.includes('firebase:') ||
    msg.includes('(auth/')
  );
}

function formatAuthErrorMessage(error) {
  const code = String(error?.code || '').toLowerCase();

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was canceled. You can continue anytime in Local Career Coach Mode.';
    case 'auth/popup-blocked':
      return 'Browser popup was blocked — switching to redirect or Local Career Coach Mode.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
    case 'auth/network-request-failed':
    case 'auth/internal-error':
    case 'auth/configuration-not-found':
      return LOCAL_BANNER_MESSAGE;
    default:
      if (isAuthBlockedOrUnavailableError(error)) {
        return LOCAL_BANNER_MESSAGE;
      }
      return LOCAL_BANNER_MESSAGE;
  }
}

export function renderLocalCoachBanner(show = true) {
  const existing = document.getElementById('local-coach-mode-banner');
  if (!show) {
    if (existing) existing.remove();
    return;
  }
  if (existing) return;

  const banner = document.createElement('div');
  banner.id = 'local-coach-mode-banner';
  banner.className = 'local-coach-banner mb-4';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML = `
    <div class="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2">
      <div class="d-flex align-items-center gap-2">
        <i class="bi bi-shield-check text-info fs-5 flex-shrink-0" aria-hidden="true"></i>
        <div>
          <strong class="text-bright">${LOCAL_BANNER_MESSAGE}</strong>
          <div class="small text-secondary">
            Resumes, skill analysis, roadmaps, and job recommendations run seamlessly and save in browser local storage.
          </div>
        </div>
      </div>
      <span class="local-coach-badge font-mono">LOCAL COACH MODE</span>
    </div>
  `;

  const appContent = document.querySelector('main.app-content');
  if (appContent) {
    appContent.prepend(banner);
    return;
  }

  const landingHeroContainer = document.querySelector('#home .container');
  if (landingHeroContainer) {
    landingHeroContainer.prepend(banner);
    return;
  }

  const mainEl = document.querySelector('main');
  if (mainEl) {
    mainEl.prepend(banner);
  }
}

function enterLocalModeAndRedirect(redirectUrl, reason = 'auth_unavailable') {
  enableLocalCoachMode(reason);
  renderLocalCoachBanner(true);
  showToast(LOCAL_BANNER_MESSAGE, 'info');
  if (redirectUrl) {
    window.location.href = redirectUrl;
  }
  return LOCAL_DEV_USER;
}

export async function signInWithGoogle(redirectUrl = 'dashboard.html') {
  if (signInInFlight) return null;
  signInInFlight = true;

  try {
    const localState = getLocalCoachMode();
    if (localState.active && localState.reason === 'auth_unavailable') {
      return enterLocalModeAndRedirect(redirectUrl, 'auth_unavailable');
    }

    const fb = await initFirebase();
    const health = await checkBackendHealth().catch(() => ({ available: false, data: null }));
    const devModeEnabled = Boolean(health?.data?.development_mode);

    if (fb.unavailable || !fb.auth) {
      return enterLocalModeAndRedirect(redirectUrl, 'auth_unavailable');
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const result = await signInWithPopup(fb.auth, provider);
      const user = result.user;
      clearLocalCoachMode();
      renderLocalCoachBanner(false);
      if (!devModeEnabled && fb.db) {
        try {
          await ensureUserProfile(fb.db, user);
        } catch (profileErr) {
          console.warn('User profile sync deferred:', profileErr);
        }
      }
      showToast(`Signed in as ${user.displayName || user.email}`, 'success');
      if (redirectUrl) {
        window.location.href = redirectUrl;
      }
      return user;
    } catch (error) {
      const code = String(error?.code || '').toLowerCase();

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast(formatAuthErrorMessage(error), 'info');
        return null;
      }

      if (code === 'auth/popup-blocked') {
        showToast(formatAuthErrorMessage(error), 'info');
        if (redirectUrl) {
          sessionStorage.setItem(PENDING_REDIRECT_KEY, redirectUrl);
        }
        try {
          await signInWithRedirect(fb.auth, provider);
          return null;
        } catch {
          return enterLocalModeAndRedirect(redirectUrl, 'auth_unavailable');
        }
      }

      // Domain unauthorized or Firebase Auth blocked/unavailable -> auto-switch cleanly to Local Mode
      console.warn('Google Sign-In fallback to Local Career Coach Mode:', code || 'auth_unavailable');
      return enterLocalModeAndRedirect(redirectUrl, 'auth_unavailable');
    }
  } catch {
    return enterLocalModeAndRedirect(redirectUrl, 'auth_unavailable');
  } finally {
    signInInFlight = false;
  }
}

export async function ensureUserProfile(db, user) {
  if (!user) return;
  localStore.set('users', user.uid, {
    uid: user.uid,
    name: (user.displayName || user.email?.split('@')[0] || 'Candidate').slice(0, 120),
    email: (user.email || '').slice(0, 254),
    photoUrl: (user.photoURL || '').slice(0, 512),
    consentAccepted: false
  });

  if (!db || user.isLocalMode) return;

  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        name: (user.displayName || user.email?.split('@')[0] || 'Candidate').slice(0, 120),
        email: (user.email || '').slice(0, 254),
        photoUrl: (user.photoURL || '').slice(0, 512),
        consentAccepted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.warn('Skipping Firestore user profile sync (continuing locally):', error?.message || error);
  }
}

export async function signOutUser(redirectUrl = 'index.html') {
  try {
    const fb = await initFirebase();
    if (fb.auth?.currentUser) {
      await signOut(fb.auth);
    }
  } catch {
    // Ignore sign-out errors when Firebase is unavailable
  }
  if (redirectUrl) {
    window.location.href = redirectUrl;
  }
}

export async function requireAuth(onAuthenticated) {
  const [health, fb] = await Promise.all([
    checkBackendHealth().catch(() => ({ available: false, data: null })),
    initFirebase()
  ]);

  const devModeEnabled = Boolean(health?.data?.development_mode);

  const activateLocalFallback = async (reasonKey = 'guest', toastMessage = null) => {
    const current = getLocalCoachMode();
    if (!current.active || reasonKey === 'auth_unavailable') {
      enableLocalCoachMode(reasonKey);
    }
    renderLocalCoachBanner(true);
    if (toastMessage) {
      showToast(toastMessage, 'info');
    }
    hydrateUserChrome(LOCAL_DEV_USER);
    const ctx = {
      user: LOCAL_DEV_USER,
      auth: fb.auth || null,
      db: null,
      isLocalMode: true,
      health
    };
    if (onAuthenticated) {
      await onAuthenticated(ctx);
    }
    return ctx;
  };

  if (fb.unavailable || !fb.auth) {
    return activateLocalFallback('auth_unavailable');
  }

  try {
    const redirectRes = await getRedirectResult(fb.auth);
    if (redirectRes?.user) {
      clearLocalCoachMode();
    }
  } catch (err) {
    if (isAuthBlockedOrUnavailableError(err)) {
      enableLocalCoachMode('auth_unavailable');
    }
    console.warn('Redirect sign-in unavailable; continuing in Local Career Coach Mode.');
  }

  return new Promise((resolve) => {
    let settled = false;
    const timeoutId = setTimeout(async () => {
      if (settled) return;
      settled = true;
      const ctx = await activateLocalFallback('auth_unavailable');
      resolve(ctx);
    }, 3000);

    const unsub = onAuthStateChanged(fb.auth, async (user) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      unsub();

      if (!user) {
        const localState = getLocalCoachMode();
        const reason = localState.active ? localState.reason : (devModeEnabled ? 'guest' : 'auth_unavailable');
        const ctx = await activateLocalFallback(reason);
        resolve(ctx);
        return;
      }

      clearLocalCoachMode();
      renderLocalCoachBanner(false);

      // When DEVELOPMENT_MODE=true, skip Firestore writes and use local persistence cleanly
      const activeDb = devModeEnabled ? null : fb.db;
      if (activeDb) {
        await ensureUserProfile(activeDb, user);
      } else {
        await ensureUserProfile(null, user);
      }

      hydrateUserChrome(user);
      const ctx = {
        user,
        auth: fb.auth,
        db: activeDb,
        isLocalMode: devModeEnabled || !activeDb,
        health
      };
      if (onAuthenticated) {
        await onAuthenticated(ctx);
      }
      resolve(ctx);
    });
  });
}

export function hydrateUserChrome(user) {
  const nameEls = document.querySelectorAll('[data-user-name]');
  const emailEls = document.querySelectorAll('[data-user-email]');
  const avatarEls = document.querySelectorAll('[data-user-avatar]');

  nameEls.forEach((el) => {
    el.textContent = user.displayName || user.email?.split('@')[0] || 'Candidate';
  });
  emailEls.forEach((el) => {
    const email = user.isLocalMode ? 'Browser Local Storage' : (user.email || '');
    el.textContent = email;
    el.title = email;
  });
  avatarEls.forEach((el) => {
    if (user.photoURL) {
      el.src = user.photoURL;
      el.alt = user.displayName || 'User profile';
      el.style.display = '';
    } else {
      el.style.display = 'none';
    }
  });

  document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
    if (user.isLocalMode) {
      btn.textContent = 'Back to Home';
    }
    if (!btn.dataset.boundLogout) {
      btn.dataset.boundLogout = 'true';
      btn.addEventListener('click', () => signOutUser('index.html'));
    }
  });
}

async function bindLandingAuth() {
  if (landingBound) return;
  const landingGoogleBtns = document.querySelectorAll('[data-google-signin]');
  const guestContinueBtns = document.querySelectorAll('[data-guest-continue]');
  const navAuthBtn = document.getElementById('nav-auth-btn');
  if (landingGoogleBtns.length === 0 && guestContinueBtns.length === 0 && !navAuthBtn) return;
  landingBound = true;

  let currentAuthUser = null;
  const localState = getLocalCoachMode();
  if (localState.active) {
    renderLocalCoachBanner(true);
  }

  guestContinueBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-redirect') || 'dashboard.html';
      enableLocalCoachMode('guest');
      window.location.href = target;
    });
  });

  if (navAuthBtn) {
    navAuthBtn.addEventListener('click', () => {
      if (currentAuthUser || getLocalCoachMode().active) {
        window.location.href = 'dashboard.html';
      } else {
        void signInWithGoogle('dashboard.html');
      }
    });
  }

  landingGoogleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-redirect') || 'dashboard.html';
      if (currentAuthUser || getLocalCoachMode().active) {
        window.location.href = target;
      } else {
        void signInWithGoogle(target);
      }
    });
  });

  try {
    const [health, fb] = await Promise.all([
      checkBackendHealth().catch(() => ({ available: false, data: null })),
      initFirebase()
    ]);
    const devModeEnabled = Boolean(health?.data?.development_mode);

    if (fb.unavailable || !fb.auth) {
      enableLocalCoachMode('auth_unavailable');
      renderLocalCoachBanner(true);
      if (navAuthBtn) navAuthBtn.textContent = 'Open Dashboard';
      return;
    }

    try {
      const redirectResult = await getRedirectResult(fb.auth);
      if (redirectResult?.user) {
        clearLocalCoachMode();
        renderLocalCoachBanner(false);
        await ensureUserProfile(devModeEnabled ? null : fb.db, redirectResult.user);
        const pendingTarget = sessionStorage.getItem(PENDING_REDIRECT_KEY) || 'dashboard.html';
        sessionStorage.removeItem(PENDING_REDIRECT_KEY);
        showToast(`Signed in as ${redirectResult.user.displayName || redirectResult.user.email}`, 'success');
        window.location.href = pendingTarget;
        return;
      }
    } catch (redirectErr) {
      const pendingTarget = sessionStorage.getItem(PENDING_REDIRECT_KEY);
      sessionStorage.removeItem(PENDING_REDIRECT_KEY);
      if (isAuthBlockedOrUnavailableError(redirectErr)) {
        enableLocalCoachMode('auth_unavailable');
        renderLocalCoachBanner(true);
        showToast(LOCAL_BANNER_MESSAGE, 'info');
        if (pendingTarget) {
          window.location.href = pendingTarget;
          return;
        }
      }
    }

    onAuthStateChanged(fb.auth, (user) => {
      currentAuthUser = user;
      if (user) {
        clearLocalCoachMode();
        renderLocalCoachBanner(false);
      }
      if (navAuthBtn) {
        navAuthBtn.textContent = user || devModeEnabled || getLocalCoachMode().active
          ? 'Open Dashboard'
          : 'Sign in with Google';
      }
    });
  } catch {
    enableLocalCoachMode('auth_unavailable');
    renderLocalCoachBanner(true);
    if (navAuthBtn) navAuthBtn.textContent = 'Open Dashboard';
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bindLandingAuth();
  });
} else {
  void bindLandingAuth();
}
