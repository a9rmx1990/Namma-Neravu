// Public URL of poster art in Cloud Storage (D-034). Posters are public-read in storage.rules, so no token is needed.
const env = import.meta.env;
const host = env.VITE_USE_EMULATORS === 'true' ? `http://${env.VITE_EMULATOR_HOST || '127.0.0.1'}:9199` : 'https://firebasestorage.googleapis.com';

/** @param {string} path e.g. posters/ngoA/abc.jpg */
export const posterUrl = (path) => `${host}/v0/b/${env.VITE_FIREBASE_STORAGE_BUCKET}/o/${encodeURIComponent(path)}?alt=media`;
