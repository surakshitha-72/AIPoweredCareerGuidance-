import {
  initFirebase,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  OperationType,
  handleFirestoreError,
  showToast
} from './firebase-client.js';

export async function signInWithGoogle(redirectUrl = 'dashboard.html') {
  const { auth, db } = await initFirebase();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    await ensureUserProfile(db, user);
    showToast(`Signed in as ${user.displayName || user.email}`, 'success');
    if (redirectUrl) {
      window.location.href = redirectUrl;
    }
    return user;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Google sign-in failed';
    showToast(msg, 'error');
    throw error;
  }
}

export async function ensureUserProfile(db, user) {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        name: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 120),
        email: (user.email || '').slice(0, 254),
        photoUrl: (user.photoURL || '').slice(0, 512),
        consentAccepted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function signOutUser(redirectUrl = 'index.html') {
  const { auth } = await initFirebase();
  await signOut(auth);
  if (redirectUrl) {
    window.location.href = redirectUrl;
  }
}

export async function requireAuth(onAuthenticated) {
  const { auth, db } = await initFirebase();
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.href = 'index.html#auth-required';
        return;
      }
      await ensureUserProfile(db, user);
      hydrateUserChrome(user);
      unsub();
      if (onAuthenticated) {
        await onAuthenticated({ user, auth, db });
      }
      resolve({ user, auth, db });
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
    el.textContent = user.email || '';
  });
  avatarEls.forEach((el) => {
    if (user.photoURL) {
      el.src = user.photoURL;
      el.alt = user.displayName || 'User profile';
    } else {
      el.style.display = 'none';
    }
  });

  document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
    btn.addEventListener('click', () => signOutUser('index.html'));
  });
}

// Landing page bindings when loaded directly on index.html
document.addEventListener('DOMContentLoaded', async () => {
  const landingGoogleBtns = document.querySelectorAll('[data-google-signin]');
  const navAuthBtn = document.getElementById('nav-auth-btn');
  if (landingGoogleBtns.length === 0 && !navAuthBtn) return;

  try {
    const { auth } = await initFirebase();
    onAuthStateChanged(auth, (user) => {
      if (navAuthBtn) {
        if (user) {
          navAuthBtn.textContent = 'Open Dashboard';
          navAuthBtn.onclick = () => {
            window.location.href = 'dashboard.html';
          };
        } else {
          navAuthBtn.textContent = 'Sign in with Google';
          navAuthBtn.onclick = () => signInWithGoogle('dashboard.html');
        }
      }
    });

    landingGoogleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-redirect') || 'dashboard.html';
        if (auth.currentUser) {
          window.location.href = target;
        } else {
          signInWithGoogle(target);
        }
      });
    });

    if (window.location.hash === '#auth-required') {
      showToast('Please sign in with Google to access your career dashboard.');
    }
  } catch (err) {
    console.error('Auth initialization warning:', err);
  }
});
