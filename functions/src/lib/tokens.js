import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from './errors.js';

const EARLY_MS = 30 * 60 * 1000; // check-in opens 30 min before start (TRUST_AND_SAFETY §5)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sign = (secret, payload) => createHmac('sha256', secret).update(payload).digest();

/**
 * Sign a check-in token for a post window.
 * @param {{ postId: string, startAt: Date, endAt: Date }} post @param {string} secret
 */
export function signCheckinToken({ postId, startAt, endAt }, secret) {
  const payload = `${postId}.${startAt.getTime() - EARLY_MS}.${endAt.getTime()}`;
  return `${b64u(payload)}.${b64u(sign(secret, payload))}`;
}

/**
 * Verify signature and window. `anyTimeBeforeEnd` (demo switch, D-018) skips only the opening time.
 * @returns {{ postId: string }}
 * @throws {AppError} TOKEN_INVALID | TOKEN_EXPIRED
 */
export function verifyCheckinToken(token, secret, now, { anyTimeBeforeEnd = false } = {}) {
  const [p, s] = String(token ?? '').split('.');
  if (!p || !s) throw new AppError('TOKEN_INVALID');
  const payload = Buffer.from(p, 'base64url').toString();
  const expected = sign(secret, payload);
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new AppError('TOKEN_INVALID');
  const [postId, from, to] = payload.split('.');
  const t = now.getTime();
  if ((!anyTimeBeforeEnd && t < Number(from)) || t > Number(to)) throw new AppError('TOKEN_EXPIRED');
  return { postId };
}

/** 6-character manual fallback code for a post, derived from the same secret. */
export function manualCode(postId, secret) {
  const bytes = sign(secret, `code:${postId}`);
  return Array.from(bytes.subarray(0, 6), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** True when `now` is inside the check-in window for a post (`anyTimeBeforeEnd`: demo switch, D-018). */
export function inCheckinWindow({ startAt, endAt }, now, { anyTimeBeforeEnd = false } = {}) {
  return (anyTimeBeforeEnd || now.getTime() >= startAt.getTime() - EARLY_MS) && now.getTime() <= endAt.getTime();
}
