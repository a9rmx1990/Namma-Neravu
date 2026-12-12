import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

const env = import.meta.env;
// Read import.meta.env.* directly: Vite inlines them, so a deploy build drops the emulator and test-number code entirely.
export const USE_EMULATORS = import.meta.env.VITE_USE_EMULATORS === 'true';
/**
 * `emulator`: the Auth emulator (fake SMS, test numbers listed on the login page). `firebase`: the real Firebase Auth of the
 * configured project (real SMS, visible reCAPTCHA) while Firestore and Functions may still run on the emulators (D-025).
 */
export const AUTH_MODE = USE_EMULATORS && import.meta.env.VITE_AUTH_MODE !== 'firebase' ? 'emulator' : 'firebase';
export const EMULATOR_HOST = env.VITE_EMULATOR_HOST || '127.0.0.1';

// One app per page, also across Vite hot reloads (initializeApp twice throws "duplicate-app").
const fresh = getApps().length === 0;
export const app = fresh
  ? initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
  })
  : getApp();
export const auth = getAuth(app);
auth.languageCode = 'en'; // language of the reCAPTCHA widget and the SMS text
export const db = getFirestore(app);
export const functions = getFunctions(app);

// Emulator wiring may run only once per app instance: connecting twice throws.
if (fresh) {
  setPersistence(auth, browserLocalPersistence); // OTP once: session survives reloads (D-002)
  if (AUTH_MODE === 'emulator') {
    connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
    auth.settings.appVerificationDisabledForTesting = true; // emulator only: the real project always verifies the app (reCAPTCHA)
  }
  if (USE_EMULATORS) {
    connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
    connectFunctionsEmulator(functions, EMULATOR_HOST, 5001);
  }
}
