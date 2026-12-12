import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPhoneNumber, RecaptchaVerifier, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, AUTH_MODE, EMULATOR_HOST } from '../firebase.js';
import { fromFirestore } from './useFirestore.js';

const AuthContext = createContext(null);

/** Provides the Firebase user and their live users/{uid} profile. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [authError, setAuthError] = useState(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    if (!user) return undefined;
    let unsub = () => {};
    let cancelled = false;
    // Profile docs are created server-side so clients can never set their own role (D-012). The callable carries the
    // Firebase ID token; the backend verifies it with the Admin SDK and refuses anything but a +91 phone sign-in (D-025, D-027).
    httpsCallable(functions, 'ensureUser')({})
      .then(() => !cancelled && setAuthError(null))
      .catch((e) => {
        console.warn('ensureUser failed', e.code);
        if (cancelled) return;
        if (e.code === 'functions/unauthenticated') {
          setAuthError('login.err.rejected');
          signOut(auth); // the backend refused this token: don't keep a session the app can't use
        } else setAuthError('login.err.backend');
      })
      .finally(() => {
        if (cancelled) return;
        unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => setProfile(snap.exists() ? fromFirestore(snap) : null));
      });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [user]);

  // Ignore a stale profile from a previous user (doc id === uid).
  const current = user && profile?.id === user.uid ? profile : null;
  const value = useMemo(() => ({
    user,
    profile: current,
    loading: user === undefined || (user && !current),
    authError,
    clearAuthError: () => setAuthError(null),
    signOut: () => signOut(auth),
  }), [user, current, authError]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** @returns {{ user: import('firebase/auth').User|null|undefined, profile: object|null, loading: boolean, authError: string|null, signOut: () => Promise<void> }} */
export function useAuth() {
  return useContext(AuthContext);
}

/** True when sign-in uses the real Firebase Auth (real SMS, visible reCAPTCHA); false with the Auth emulator. */
export const REAL_SMS = AUTH_MODE === 'firebase';

/**
 * Firebase's own RecaptchaVerifier (no separate reCAPTCHA key), rendered inside `containerRef` (D-025).
 * Visible checkbox with the real Firebase Auth; invisible with the Auth emulator, where app verification is disabled.
 * `state`: loading → ready → solved, or expired (token timed out: tick again) / error (widget failed to load).
 * `reset()` clears the widget and renders a fresh one: needed after every SMS request, because a token works only once.
 */
export function useRecaptcha(containerRef) {
  const initial = REAL_SMS ? 'loading' : 'solved';
  const [state, setState] = useState(initial);
  const [generation, setGeneration] = useState(0);
  const verifierRef = useRef(null);
  useEffect(() => {
    // A fresh child each time: clear() removes the widget, and a new verifier needs an empty element.
    const host = document.createElement('div');
    containerRef.current.appendChild(host);
    const verifier = new RecaptchaVerifier(auth, host, {
      size: REAL_SMS ? 'normal' : 'invisible',
      callback: () => setState('solved'),
      'expired-callback': () => setState('expired'),
      'error-callback': () => setState('error'),
    });
    verifierRef.current = verifier;
    let live = true;
    if (REAL_SMS) verifier.render().then(() => live && setState((s) => (s === 'loading' ? 'ready' : s)), () => live && setState('error'));
    return () => {
      live = false;
      verifierRef.current = null;
      try { verifier.clear(); } catch { /* already cleared */ }
      host.remove();
    };
  }, [containerRef, generation]);
  const reset = useCallback(() => {
    setState(initial);
    setGeneration((g) => g + 1);
  }, [initial]);
  const getVerifier = useCallback(() => verifierRef.current, []);
  return { state, reset, getVerifier };
}

/**
 * Ask Firebase to text a code to `phone` (E.164, +91…). Resolves once Firebase has accepted the request; the
 * ConfirmationResult then checks the code. Errors keep their Firebase `code` (mapped by src/lib/otp.js).
 */
export async function sendOtp(phone, verifier) {
  if (!verifier) throw Object.assign(new Error('reCAPTCHA not ready'), { code: 'auth/captcha-check-failed' });
  return signInWithPhoneNumber(auth, phone, verifier);
}

/**
 * Confirm the OTP with confirmationResult.confirm().
 * shortcut: with the Auth emulator the test code 123456 is swapped for the emulator's real code (TESTING §3); never with real Firebase Auth.
 */
export async function confirmOtp(confirmation, phone, code) {
  if (AUTH_MODE === 'emulator' && code === '123456') {
    const res = await fetch(`http://${EMULATOR_HOST}:9099/emulator/v1/projects/${import.meta.env.VITE_FIREBASE_PROJECT_ID}/verificationCodes`);
    const { verificationCodes = [] } = await res.json();
    const latest = verificationCodes.filter((v) => v.phoneNumber === phone).at(-1);
    if (latest) code = latest.code;
  }
  return confirmation.confirm(code);
}
