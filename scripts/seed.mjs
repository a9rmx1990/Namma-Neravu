// Loads fictional seed data into the Firebase emulators: `npm run seed`.
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';

const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
const { getAuth } = await import('firebase-admin/auth');
const { writeSeed, TEST_PHONES } = await import('./seed-data.mjs');

const app = initializeApp({ projectId: 'demo-namma-neravu' });
const seed = await writeSeed(getFirestore(app), new Date());

const auth = getAuth(app);
for (const [uid, phoneNumber] of Object.entries(TEST_PHONES)) {
  await auth.deleteUser(uid).catch(() => {});
  await auth.createUser({ uid, phoneNumber, displayName: seed[`users/${uid}`].displayName });
}
console.warn(`Seeded ${Object.keys(seed).length} documents and ${Object.keys(TEST_PHONES).length} test accounts.`);
