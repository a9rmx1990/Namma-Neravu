import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPhoneNumber, RecaptchaVerifier, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, USE_EMULATORS, EMULATOR_HOST } from '../firebase.js';
import { fromFirestore } from './useFirestore.js';

const AuthContext = createContext(null);

/** Provides the Firebase user and their live users/{uid} profile. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    if (!user) return undefined;
    let unsub = () => {};
    let cancelled = false;
    // Profile docs are created server-side so clients can never set their own role (D-012).
    httpsCallable(functions, 'ensureUser')({})
      .catch((e) => console.warn('ensureUser failed', e))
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
    signOut: () => signOut(auth),
  }), [user, current]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** @returns {{ user: import('firebase/auth').User|null|undefined, profile: object|null, loading: boolean, signOut: () => Promise<void> }} */
export function useAuth() {
  return useContext(AuthContext);
}

/** Send an OTP to an Indian mobile number (+91XXXXXXXXXX). */
export async function sendOtp(phone, containerId) {
  window.nnRecaptcha ??= new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  return signInWithPhoneNumber(auth, phone, window.nnRecaptcha);
}

/**
 * Confirm the OTP.
 * shortcut: in emulator mode the test code 123456 is swapped for the emulator's real code (TESTING §3); never used in production.
 */
export async function confirmOtp(confirmation, phone, code) {
  if (USE_EMULATORS && code === '123456') {
    const res = await fetch(`http://${EMULATOR_HOST}:9099/emulator/v1/projects/${import.meta.env.VITE_FIREBASE_PROJECT_ID}/verificationCodes`);
    const { verificationCodes = [] } = await res.json();
    const latest = verificationCodes.filter((v) => v.phoneNumber === phone).at(-1);
    if (latest) code = latest.code;
  }
  return confirmation.confirm(code);
}
