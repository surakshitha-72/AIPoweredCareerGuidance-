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
let signInInFlight = false;
let landingBound = false;

function formatAuthErrorMessage(error) {
  const code = error?.code || '';
  const originHost = window.location?.host || 'current domain';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing login.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup request is already open.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Switching to redirect sign-in...';
    case 'auth/unauthorized-domain':
      return `Domain "${originHost}" is unavailable in Firebase Authentication authorized domains — continuing in local mode.`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In provider is disabled — continuing in local mode.';
    case 'auth/network-request-failed':
      return 'Network error communicating with Google Authentication — continuing in local mode.';
    case 'auth/invalid-api-key':
      return 'Firebase configuration unavailable — continuing in local mode.';
    default:
      return error instanceof Error ? error.message : 'Authentication unavailable — continuing in local mode.';
  }
}

export async function signInWithGoogle(redirectUrl = 'dashboard.html') {
  if (signInInFlight) return null;
  signInInFlight = true;

  try {
    const fb = await initFirebase();
    const health = await checkBackendHealth().catch(() => ({ available: false, data: null }));
    const devModeEnabled = Boolean(health?.data?.development_mode);

    if (fb.unavailable || !fb.auth) {
      showToast('Firebase authentication unavailable — entering local development workspace.', 'info');
      if (redirectUrl) window.location.href = redirectUrl;
      return LOCAL_DEV_USER;
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const result = await signInWithPopup(fb.auth, provider);
      const user = result.user;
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
      if (error?.code === 'auth/popup-blocked') {
        showToast(formatAuthErrorMessage(error), 'info');
        if (redirectUrl) {
          sessionStorage.setItem(PENDING_REDIRECT_KEY, redirectUrl);
        }
        await signInWithRedirect(fb.auth, provider);
        return null;
      }

      if (devModeEnabled && error?.code !== 'auth/popup-closed-by-user') {
        showToast(formatAuthErrorMessage(error), 'info');
        if (redirectUrl) window.location.href = redirectUrl;
        return LOCAL_DEV_USER;
      }

      const friendly = formatAuthErrorMessage(error);
      console.warn('Google Sign-In notice:', error?.code || error, error);
      showToast(friendly, 'error');
      throw error;
    }
  } catch (outerErr) {
    const health = await checkBackendHealth().catch(() => ({ available: false, data: null }));
    if (health?.data?.development_mode) {
      showToast('Continuing in local development mode.', 'info');
      if (redirectUrl) window.location.href = redirectUrl;
      return LOCAL_DEV_USER;
    }
    if (!outerErr?.code) {
      showToast(formatAuthErrorMessage(outerErr), 'error');
    }
    throw outerErr;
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

  const activateLocalFallback = async (reason) => {
    if (reason) {
      console.warn(reason);
      showToast(reason, 'info');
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
    return activateLocalFallback('Firebase authentication unavailable — running in local mode.');
  }

  try {
    await getRedirectResult(fb.auth);
  } catch (err) {
    console.warn('Redirect sign-in check warning:', err);
  }

  return new Promise((resolve) => {
    let settled = false;
    const timeoutId = setTimeout(async () => {
      if (settled) return;
      settled = true;
      const ctx = await activateLocalFallback(
        'Firebase session check timed out — continuing in local mode.'
      );
      resolve(ctx);
    }, 3500);

    const unsub = onAuthStateChanged(fb.auth, async (user) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      unsub();

      if (!user) {
        if (devModeEnabled) {
          const ctx = await activateLocalFallback(null);
          resolve(ctx);
          return;
        }
        window.location.href = 'index.html#auth-required';
        return;
      }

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
    const email = user.email || '';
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
    btn.addEventListener('click', () => signOutUser('index.html'));
  });
}

async function bindLandingAuth() {
  if (landingBound) return;
  const landingGoogleBtns = document.querySelectorAll('[data-google-signin]');
  const navAuthBtn = document.getElementById('nav-auth-btn');
  if (landingGoogleBtns.length === 0 && !navAuthBtn) return;
  landingBound = true;

  let currentAuthUser = null;
  let devModeEnabled = false;

  const health = await checkBackendHealth().catch(() => ({ available: false, data: null }));
  devModeEnabled = Boolean(health?.data?.development_mode);

  if (navAuthBtn) {
    navAuthBtn.addEventListener('click', () => {
      if (currentAuthUser) {
        window.location.href = 'dashboard.html';
      } else if (devModeEnabled && currentAuthUser === null) {
        void signInWithGoogle('dashboard.html').catch(() => {
          window.location.href = 'dashboard.html';
        });
      } else {
        void signInWithGoogle('dashboard.html').catch(() => {});
      }
    });
  }

  landingGoogleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-redirect') || 'dashboard.html';
      if (currentAuthUser) {
        window.location.href = target;
      } else if (devModeEnabled) {
        void signInWithGoogle(target).catch(() => {
          window.location.href = target;
        });
      } else {
        void signInWithGoogle(target).catch(() => {});
      }
    });
  });

  if (window.location.hash === '#auth-required') {
    showToast('Please sign in with Google to access your career dashboard.');
  }

  try {
    const fb = await initFirebase();
    if (fb.unavailable || !fb.auth) {
      if (navAuthBtn) navAuthBtn.textContent = 'Open Dashboard';
      return;
    }

    try {
      const redirectResult = await getRedirectResult(fb.auth);
      if (redirectResult?.user) {
        await ensureUserProfile(devModeEnabled ? null : fb.db, redirectResult.user);
        const pendingTarget = sessionStorage.getItem(PENDING_REDIRECT_KEY) || 'dashboard.html';
        sessionStorage.removeItem(PENDING_REDIRECT_KEY);
        showToast(`Signed in as ${redirectResult.user.displayName || redirectResult.user.email}`, 'success');
        window.location.href = pendingTarget;
        return;
      }
    } catch (redirectErr) {
      sessionStorage.removeItem(PENDING_REDIRECT_KEY);
      console.warn('Google redirect result warning:', redirectErr);
    }

    onAuthStateChanged(fb.auth, (user) => {
      currentAuthUser = user;
      if (navAuthBtn) {
        navAuthBtn.textContent = user || devModeEnabled ? 'Open Dashboard' : 'Sign in with Google';
      }
    });
  } catch (err) {
    console.warn('Auth landing fallback:', err);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bindLandingAuth();
  });
} else {
  void bindLandingAuth();
}
