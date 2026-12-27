import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { getAnalytics, isSupported as isAnalyticsSupported, logEvent } from 'firebase/analytics';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDPF91mnOnrr7o62Kq6ysLe-yb30XTZMvs',
  authDomain: 'sidequest-11d80.firebaseapp.com',
  projectId: 'sidequest-11d80',
  storageBucket: 'sidequest-11d80.firebasestorage.app',
  messagingSenderId: '240728541932',
  appId: '1:240728541932:web:96720b5d628c28f7a273c9',
  measurementId: 'G-TM6MBKBGS2',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);
export const firebaseDb = getFirestore(app);

export async function ensureAnonymousFirebaseUser(): Promise<User> {
  if (firebaseAuth.currentUser) return firebaseAuth.currentUser;
  const credential = await signInAnonymously(firebaseAuth);
  trackFirebaseEvent('sign_up', { method: 'anonymous' });
  return credential.user;
}

let analyticsPromise: Promise<ReturnType<typeof getAnalytics> | null> | null = null;

function getSafeAnalytics() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!analyticsPromise) {
    analyticsPromise = isAnalyticsSupported()
      .then((ok) => (ok ? getAnalytics(app) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}

export function trackFirebaseEvent(name: string, params?: Record<string, unknown>): void {
  void getSafeAnalytics().then((an) => {
    if (an) {
      try {
        logEvent(an, name, params);
      } catch {
        // ignore analytics errors
      }
    }
  });
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore
  }
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(firebaseAuth, cb);
}
