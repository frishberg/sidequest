import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  updateProfile,
  signOut,
  onAuthStateChanged,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import { getAnalytics, isSupported as isAnalyticsSupported, logEvent } from 'firebase/analytics';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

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

let activeVerifier: RecaptchaVerifier | null = null;

export function clearRecaptchaVerifier(): void {
  if (activeVerifier) {
    try {
      activeVerifier.clear();
    } catch {
      // ignore
    }
    activeVerifier = null;
  }
}

export interface SendSmsResult {
  ok: boolean;
  confirmation?: ConfirmationResult;
  fallbackAllowed?: boolean;
  errorCode?: string;
}

const FALLBACK_ERROR_CODES = new Set([
  'auth/operation-not-allowed',
  'auth/billing-not-enabled',
  'auth/unauthorized-domain',
  'auth/captcha-check-failed',
  'auth/invalid-app-credential',
  'auth/missing-app-credential',
]);

export async function sendPhoneSmsCode(
  phoneE164: string,
  containerId = 'sq-recaptcha-container'
): Promise<SendSmsResult> {
  try {
    clearRecaptchaVerifier();
    activeVerifier = new RecaptchaVerifier(firebaseAuth, containerId, {
      size: 'invisible',
    });
    const confirmation = await signInWithPhoneNumber(firebaseAuth, phoneE164, activeVerifier);
    return { ok: true, confirmation };
  } catch (err) {
    clearRecaptchaVerifier();
    const code = (err as { code?: string })?.code || 'unknown';
    console.warn('[Sidequest Firebase Phone Auth] sendPhoneSmsCode:', code, err);
    return {
      ok: false,
      errorCode: code,
      fallbackAllowed: FALLBACK_ERROR_CODES.has(code),
    };
  }
}

export async function confirmPhoneSmsCode(
  confirmation: ConfirmationResult,
  code: string,
  firstName: string,
  phoneDisplay: string
): Promise<{ ok: boolean; uid?: string; errorCode?: string }> {
  try {
    const cred = await confirmation.confirm(code);
    const fbUser = cred.user;
    try {
      await updateProfile(fbUser, { displayName: firstName });
    } catch {
      // non-fatal
    }
    // Best-effort Firestore profile sync
    void setDoc(
      doc(firebaseDb, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        firstName,
        phoneE164: fbUser.phoneNumber || '',
        phoneDisplay,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {
      // Firestore may not be enabled yet
    });
    trackFirebaseEvent('sign_up', { method: 'phone' });
    return { ok: true, uid: fbUser.uid };
  } catch (err) {
    const errorCode = (err as { code?: string })?.code || 'unknown';
    return { ok: false, errorCode };
  }
}

export async function signOutFirebase(): Promise<void> {
  clearRecaptchaVerifier();
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore
  }
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(firebaseAuth, cb);
}
