// Loads fictional seed data into the Firestore emulator: `npm run seed` (Auth emulator test accounts too) or
// `npm run seed:sms` (SEED_PROJECT=<real project id>: Firestore emulator only, D-025).
const PROJECT = process.env.SEED_PROJECT || 'demo-namma-neravu';
const AUTH_EMULATED = PROJECT.startsWith('demo-'); // with a real project id, Auth is the real one: never write to it from here
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080'; // always the emulator, never a real database
if (AUTH_EMULATED) process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';

const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
const { getAuth } = await import('firebase-admin/auth');
const { writeSeed, TEST_PHONES } = await import('./seed-data.mjs');

const app = initializeApp({ projectId: PROJECT });
const seed = await writeSeed(getFirestore(app), new Date());

if (AUTH_EMULATED) {
  const auth = getAuth(app);
  for (const [uid, phoneNumber] of Object.entries(TEST_PHONES)) {
    await auth.deleteUser(uid).catch(() => {});
    await auth.createUser({ uid, phoneNumber, displayName: seed[`users/${uid}`].displayName });
  }
  console.warn(`Seeded ${Object.keys(seed).length} documents and ${Object.keys(TEST_PHONES).length} test accounts.`);
} else {
  console.warn(`Seeded ${Object.keys(seed).length} documents into the Firestore emulator for ${PROJECT}. No Auth accounts: sign in with real Firebase Auth.`);
}
