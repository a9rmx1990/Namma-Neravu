import { getAuth } from 'firebase-admin/auth';
import './db.js'; // initializes the Admin app
import { AppError } from './lib/errors.js';
import { isIndianPhoneSignIn } from './lib/validation.js';

/**
 * Verify the caller's Firebase ID token with the Admin SDK and return their uid + verified phone (D-025).
 * The Functions emulator decodes callable tokens without checking them (skipTokenVerification), so every callable checks
 * here instead: in production this repeats the framework's check; locally it is the only one. With the Auth emulator
 * running, the Admin SDK accepts its unsigned tokens; against the real project it checks Google's signature, expiry,
 * audience (project) and issuer. Only a +91 phone sign-in counts (D-027: no Google): nothing the client claims is trusted.
 * @param {string|undefined} rawToken the `Authorization: Bearer` ID token the callable SDK sent
 * @returns {Promise<{ uid: string, phone: string }|undefined>} uid and the token's verified +91 `phone_number` (for
 *   checks only, never stored or shown: S6), or undefined for an anonymous call (public functions such as trackRequest)
 */
export async function verifyCaller(rawToken) {
  if (!rawToken) return undefined;
  let token;
  try {
    token = await getAuth().verifyIdToken(rawToken);
  } catch (e) {
    console.warn('verifyIdToken failed', e.code);
    throw new AppError('UNAUTHENTICATED');
  }
  if (!isIndianPhoneSignIn(token)) throw new AppError('UNAUTHENTICATED');
  return { uid: token.uid, phone: token.phone_number };
}
