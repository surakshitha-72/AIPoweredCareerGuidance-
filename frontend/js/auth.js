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

const LOCAL_BANNER_MESSAGE =
  'Authentication unavailable. Running in Local Career Coach Mode.';

let signInInFlight = false;
let landingBound = false;

// ============================================================
// LOCAL COACH MODE
// ============================================================

export function enableLocalCoachMode(reason = 'guest') {
  const payload = {
    active: true,
    reason,
    updatedAt: Date.now()
  };

  try {
    sessionStorage.setItem(LOCAL_MODE_KEY, JSON.stringify(payload));
    localStorage.removeItem(LOCAL_MODE_KEY);
  } catch (error) {
    console.warn('Unable to save Local Mode state:', error);
  }

  return payload;
}

export function clearLocalCoachMode() {
  try {
    sessionStorage.removeItem(LOCAL_MODE_KEY);
    localStorage.removeItem(LOCAL_MODE_KEY);
  } catch (error) {
    console.warn('Unable to clear Local Mode state:', error);
  }
}

export function getLocalCoachMode() {
  try {
    localStorage.removeItem(LOCAL_MODE_KEY);
  } catch {
    // Ignore cleanup errors
  }

  try {
    const raw = sessionStorage.getItem(LOCAL_MODE_KEY);

    if (!raw) {
      return {
        active: false,
        reason: null
      };
    }

    const parsed = JSON.parse(raw);

    if (parsed && parsed.active) {
      return parsed;
    }
  } catch {
    // Ignore malformed storage entries
  }

  return {
    active: false,
    reason: null
  };
}

// ============================================================
// AUTHENTICATION ERROR HANDLING
// ============================================================

function isAuthBlockedOrUnavailableError(error) {
  const code = String(error?.code || '').toLowerCase();
  const message = String(error?.message || '').toLowerCase();

  const blockedCodes = [
    'auth/unauthorized-domain',
    'auth/operation-not-allowed',
    'auth/invalid-api-key',
    'auth/app-not-authorized',
    'auth/network-request-failed',
    'auth/internal-error',
    'auth/configuration-not-found',
    'auth/web-storage-unsupported',
    'auth/invalid-app-credential'
  ];

  if (blockedCodes.includes(code)) {
    return true;
  }

  return (
    message.includes('unauthorized-domain') ||
    message.includes('authorized domain') ||
    message.includes('firebase:') ||
    message.includes('(auth/')
  );
}

function formatAuthErrorMessage(error) {
  const code = String(error?.code || '').toLowerCase();

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google Sign-in was cancelled. Please try again.';

    case 'auth/cancelled-popup-request':
      return 'Another Google Sign-in request was cancelled. Please try again.';

    case 'auth/popup-blocked':
      return 'Google Sign-in popup was blocked. Please allow popups for this website.';

    case 'auth/unauthorized-domain':
      return 'Firebase Error: This website domain is not authorized for Google Sign-in.';

    case 'auth/operation-not-allowed':
      return 'Google Sign-in is not enabled in Firebase Authentication.';

    case 'auth/invalid-api-key':
      return 'Firebase API key is invalid. Check Firebase configuration.';

    case 'auth/app-not-authorized':
      return 'This application is not authorized to use Firebase Authentication.';

    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';

    case 'auth/internal-error':
      return 'Firebase encountered an internal authentication error.';

    case 'auth/configuration-not-found':
      return 'Firebase Authentication configuration was not found.';

    case 'auth/web-storage-unsupported':
      return 'Browser storage is unavailable. Enable cookies and site storage.';

    case 'auth/invalid-app-credential':
      return 'Firebase rejected the application credential.';

    default:
      return (
        error?.message ||
        error?.code ||
        'Google Sign-in failed. Please try again.'
      );
  }
}

function reportAuthError(error, context = 'Authentication') {
  console.error(`${context} failed:`, error);

  const message = formatAuthErrorMessage(error);

  showToast(message, 'error');

  return message;
}

// ============================================================
// LOCAL MODE BANNER
// ============================================================

export function renderLocalCoachBanner(show = true) {
  const existing = document.getElementById('local-coach-mode-banner');

  if (!show) {
    if (existing) {
      existing.remove();
    }
    return;
  }

  if (existing) {
    return;
  }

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
            Resumes, skill analysis, roadmaps, and job recommendations
            can run using browser local storage.
          </div>
        </div>
      </div>
      <span class="local-coach-badge font-mono">
        LOCAL COACH MODE
      </span>
    </div>
  `;

  const appContent = document.querySelector('main.app-content');

  if (appContent) {
    appContent.prepend(banner);
    return;
  }

  const landingHeroContainer =
    document.querySelector('#home .container');

  if (landingHeroContainer) {
    landingHeroContainer.prepend(banner);
    return;
  }

  const mainEl = document.querySelector('main');

  if (mainEl) {
    mainEl.prepend(banner);
  }
}

// ============================================================
// EXPLICIT GUEST MODE
// ============================================================

function enterLocalModeAndRedirect(
  redirectUrl,
  reason = 'guest'
) {
  enableLocalCoachMode(reason);

  renderLocalCoachBanner(true);

  showToast(
    'Continuing in Local Career Coach Mode.',
    'info'
  );

  if (redirectUrl) {
    window.location.href = redirectUrl;
  }

  return LOCAL_DEV_USER;
}

// ============================================================
// GOOGLE SIGN-IN
// ============================================================

export async function signInWithGoogle(
  redirectUrl = 'dashboard.html'
) {
  if (signInInFlight) {
    console.warn('Google Sign-in is already in progress.');
    return null;
  }

  signInInFlight = true;

  try {
    console.log('Starting Google Sign-in...');

    const fb = await initFirebase();

    if (fb.unavailable || !fb.auth) {
      console.error(
        'Firebase initialization failed:',
        fb.error || 'Firebase Auth unavailable'
      );

      showToast(
        `Firebase unavailable: ${
          fb.error || 'Initialization failed'
        }`,
        'error'
      );

      return null;
    }

    console.log('Firebase initialized successfully.');

    console.log('Firebase project:', fb.config?.projectId);
    console.log('Firebase auth domain:', fb.config?.authDomain);
    console.log('Current website:', window.location.hostname);

    const health = await checkBackendHealth()
      .catch(() => ({
        available: false,
        data: null
      }));

    const devModeEnabled =
      Boolean(health?.data?.development_mode);

    const provider = new GoogleAuthProvider();

    provider.setCustomParameters({
      prompt: 'select_account'
    });

    try {
      console.log('Opening Google Sign-in popup...');

      const result = await signInWithPopup(
        fb.auth,
        provider
      );

      const user = result.user;

      console.log(
        'Google Sign-in successful:',
        user.uid
      );

      clearLocalCoachMode();
      renderLocalCoachBanner(false);

      if (!devModeEnabled && fb.db) {
        try {
          await ensureUserProfile(fb.db, user);
        } catch (profileError) {
          console.warn(
            'User profile sync deferred:',
            profileError
          );
        }
      }

      showToast(
        `Signed in as ${
          user.displayName || user.email
        }`,
        'success'
      );

      if (redirectUrl) {
        window.location.href = redirectUrl;
      }

      return user;

    } catch (error) {
      const code =
        String(error?.code || '').toLowerCase();

      console.error(
        'Google popup authentication error:',
        error
      );

      // Popup blocked: attempt redirect authentication.
      if (code === 'auth/popup-blocked') {
        showToast(
          'Popup blocked. Trying Google redirect authentication.',
          'info'
        );

        try {
          if (redirectUrl) {
            sessionStorage.setItem(
              PENDING_REDIRECT_KEY,
              redirectUrl
            );
          }

          await signInWithRedirect(
            fb.auth,
            provider
          );

          return null;

        } catch (redirectError) {
          sessionStorage.removeItem(PENDING_REDIRECT_KEY);

          reportAuthError(
            redirectError,
            'Google redirect authentication'
          );

          return null;
        }
      }

      // Do not automatically enter Guest Mode.
      reportAuthError(error, 'Google Sign-in');

      return null;
    }

  } catch (error) {
    console.error(
      'Unexpected authentication error:',
      error
    );

    showToast(
      `Authentication error: ${
        error?.message || 'Unknown error'
      }`,
      'error'
    );

    return null;

  } finally {
    signInInFlight = false;
  }
}

// ============================================================
// USER PROFILE
// ============================================================

export async function ensureUserProfile(db, user) {
  if (!user) {
    return;
  }

  const profile = {
    uid: user.uid,

    name: (
      user.displayName ||
      user.email?.split('@')[0] ||
      'Candidate'
    ).slice(0, 120),

    email: (
      user.email || ''
    ).slice(0, 254),

    photoUrl: (
      user.photoURL || ''
    ).slice(0, 512),

    consentAccepted: false
  };

  localStore.set(
    'users',
    user.uid,
    profile
  );

  if (!db || user.isLocalMode) {
    return;
  }

  try {
    const ref = doc(
      db,
      'users',
      user.uid
    );

    const snap = await getDoc(ref);

    if (!snap.exists()) {
      await setDoc(ref, {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

  } catch (error) {
    console.warn(
      'Skipping Firestore user profile sync:',
      error?.message || error
    );
  }
}

// ============================================================
// SIGN OUT
// ============================================================

export async function signOutUser(
  redirectUrl = 'index.html'
) {
  clearLocalCoachMode();

  try {
    const fb = await initFirebase();

    if (fb.auth?.currentUser) {
      await signOut(fb.auth);
    }

  } catch (error) {
    console.warn(
      'Sign-out warning:',
      error
    );
  }

  if (redirectUrl) {
    window.location.href = redirectUrl;
  }
}

// ============================================================
// REQUIRE AUTHENTICATION
// ============================================================

export async function requireAuth(onAuthenticated) {
  const [health, fb] = await Promise.all([
    checkBackendHealth().catch(() => ({
      available: false,
      data: null
    })),
    initFirebase()
  ]);

  const devModeEnabled =
    Boolean(health?.data?.development_mode);

  const activateLocalFallback = async (
    reasonKey = 'guest',
    toastMessage = null
  ) => {
    const current = getLocalCoachMode();

    if (
      !current.active ||
      reasonKey === 'auth_unavailable'
    ) {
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
    console.error(
      'Firebase unavailable in requireAuth:',
      fb.error
    );

    return activateLocalFallback(
      'auth_unavailable'
    );
  }

  try {
    const redirectResult =
      await getRedirectResult(fb.auth);

    if (redirectResult?.user) {
      clearLocalCoachMode();
      renderLocalCoachBanner(false);
    }

  } catch (error) {
    console.error(
      'Redirect authentication error:',
      error
    );

    if (isAuthBlockedOrUnavailableError(error)) {
      reportAuthError(
        error,
        'Redirect authentication'
      );
    }
  }

  return new Promise((resolve) => {
    let settled = false;

    let unsub = () => {};

    const timeoutId = setTimeout(async () => {
      if (settled) {
        return;
      }

      settled = true;
      unsub();

      console.warn(
        'Authentication state check timed out.'
      );

      const ctx = await activateLocalFallback(
        'auth_unavailable'
      );

      resolve(ctx);
    }, 3000);

    unsub = onAuthStateChanged(
      fb.auth,

      async (user) => {
        if (settled) {
          return;
        }

        settled = true;

        clearTimeout(timeoutId);
        unsub();

        if (!user) {
          const localState =
            getLocalCoachMode();

          const reason = localState.active
            ? localState.reason
            : (
                devModeEnabled
                  ? 'guest'
                  : 'auth_unavailable'
              );

          const ctx =
            await activateLocalFallback(reason);

          resolve(ctx);
          return;
        }

        clearLocalCoachMode();
        renderLocalCoachBanner(false);

        const activeDb =
          devModeEnabled ? null : fb.db;

        if (activeDb) {
          await ensureUserProfile(
            activeDb,
            user
          );
        } else {
          await ensureUserProfile(
            null,
            user
          );
        }

        hydrateUserChrome(user);

        const ctx = {
          user,
          auth: fb.auth,
          db: activeDb,
          isLocalMode:
            devModeEnabled || !activeDb,
          health
        };

        if (onAuthenticated) {
          await onAuthenticated(ctx);
        }

        resolve(ctx);
      },

      async (error) => {
        if (settled) {
          return;
        }

        settled = true;
        clearTimeout(timeoutId);
        unsub();

        reportAuthError(
          error,
          'Authentication state listener'
        );

        const ctx = await activateLocalFallback(
          'auth_unavailable'
        );

        resolve(ctx);
      }
    );
  });
}

// ============================================================
// USER INTERFACE
// ============================================================

export function hydrateUserChrome(user) {
  const nameEls =
    document.querySelectorAll('[data-user-name]');

  const emailEls =
    document.querySelectorAll('[data-user-email]');

  const avatarEls =
    document.querySelectorAll('[data-user-avatar]');

  nameEls.forEach((el) => {
    el.textContent =
      user.displayName ||
      user.email?.split('@')[0] ||
      'Candidate';
  });

  emailEls.forEach((el) => {
    const email = user.isLocalMode
      ? 'Browser Local Storage'
      : (user.email || '');

    el.textContent = email;
    el.title = email;
  });

  avatarEls.forEach((el) => {
    if (user.photoURL) {
      el.src = user.photoURL;

      el.alt =
        user.displayName || 'User profile';

      el.style.display = '';
    } else {
      el.style.display = 'none';
    }
  });

  document
    .querySelectorAll('[data-logout-btn]')
    .forEach((btn) => {
      if (user.isLocalMode) {
        btn.textContent = 'Back to Home';
      }

      if (!btn.dataset.boundLogout) {
        btn.dataset.boundLogout = 'true';

        btn.addEventListener(
          'click',
          () => signOutUser('index.html')
        );
      }
    });
}

// ============================================================
// LANDING PAGE AUTHENTICATION
// ============================================================

async function bindLandingAuth() {
  if (landingBound) {
    return;
  }

  const landingGoogleBtns =
    document.querySelectorAll(
      '[data-google-signin]'
    );

  const guestContinueBtns =
    document.querySelectorAll(
      '[data-guest-continue]'
    );

  const navAuthBtn =
    document.getElementById(
      'nav-auth-btn'
    );

  if (
    landingGoogleBtns.length === 0 &&
    guestContinueBtns.length === 0 &&
    !navAuthBtn
  ) {
    return;
  }

  landingBound = true;

  let currentAuthUser = null;

  const localState =
    getLocalCoachMode();

  if (localState.active) {
    renderLocalCoachBanner(true);
  }

  // Explicit Guest Mode button.
  guestContinueBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target =
        btn.getAttribute('data-redirect') ||
        'dashboard.html';

      enterLocalModeAndRedirect(
        target,
        'guest'
      );
    });
  });

  // Navigation Google Sign-in button.
  if (navAuthBtn) {
    navAuthBtn.addEventListener(
      'click',
      () => {
        if (currentAuthUser) {
          window.location.href =
            'dashboard.html';
        } else {
          void signInWithGoogle(
            'dashboard.html'
          );
        }
      }
    );
  }

  // Landing page Google Sign-in buttons.
  landingGoogleBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const target =
          btn.getAttribute('data-redirect') ||
          'dashboard.html';

        if (currentAuthUser) {
          window.location.href = target;
        } else {
          void signInWithGoogle(target);
        }
      }
    );
  });

  try {
    const [health, fb] =
      await Promise.all([
        checkBackendHealth().catch(() => ({
          available: false,
          data: null
        })),
        initFirebase()
      ]);

    const devModeEnabled =
      Boolean(
        health?.data?.development_mode
      );

    if (fb.unavailable || !fb.auth) {
      console.error(
        'Firebase unavailable on landing page:',
        fb.error
      );

      showToast(
        `Firebase unavailable: ${
          fb.error || 'Initialization failed'
        }`,
        'error'
      );

      // Keep Google Sign-in visible.
      if (navAuthBtn) {
        navAuthBtn.textContent =
          'Sign in with Google';
      }

      return;
    }

    try {
      const redirectResult =
        await getRedirectResult(fb.auth);

      if (redirectResult?.user) {
        clearLocalCoachMode();
        renderLocalCoachBanner(false);

        await ensureUserProfile(
          devModeEnabled ? null : fb.db,
          redirectResult.user
        );

        const pendingTarget =
          sessionStorage.getItem(
            PENDING_REDIRECT_KEY
          ) || 'dashboard.html';

        sessionStorage.removeItem(
          PENDING_REDIRECT_KEY
        );

        showToast(
          `Signed in as ${
            redirectResult.user.displayName ||
            redirectResult.user.email
          }`,
          'success'
        );

        window.location.href =
          pendingTarget;

        return;
      }

    } catch (redirectError) {
      console.error(
        'Google redirect result error:',
        redirectError
      );

      sessionStorage.removeItem(
        PENDING_REDIRECT_KEY
      );

      reportAuthError(
        redirectError,
        'Google redirect'
      );

      // Do not automatically enter Guest Mode.
    }

    onAuthStateChanged(
      fb.auth,
      (user) => {
        currentAuthUser = user;

        if (user) {
          clearLocalCoachMode();
          renderLocalCoachBanner(false);
        }

        if (navAuthBtn) {
          navAuthBtn.textContent = user
            ? 'Open Dashboard'
            : 'Sign in with Google';
        }
      },
      (error) => {
        reportAuthError(
          error,
          'Landing authentication listener'
        );
      }
    );

  } catch (error) {
    console.error(
      'Landing authentication initialization error:',
      error
    );

    showToast(
      `Authentication initialization failed: ${
        error?.message || 'Unknown error'
      }`,
      'error'
    );

    if (navAuthBtn) {
      navAuthBtn.textContent =
        'Sign in with Google';
    }
  }
}

// ============================================================
// INITIALIZE LANDING AUTHENTICATION
// ============================================================

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    () => {
      void bindLandingAuth();
    }
  );
} else {
  void bindLandingAuth();
}
