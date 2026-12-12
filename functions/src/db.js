import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { AppError, ensure } from './lib/errors.js';

if (!getApps().length) initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-namma-neravu' });
export const db = getFirestore();
export { FieldValue };

/** Convert Firestore Timestamps on a doc to Dates; returns null for missing docs. */
export function snapData(snap) {
  if (!snap.exists) return null;
  const out = { id: snap.id };
  for (const [k, v] of Object.entries(snap.data())) out[k] = v?.toDate ? v.toDate() : v;
  return out;
}

/**
 * Load the caller's user doc and check their role.
 * @param {{ uid?: string }} ctx @param {string[]} [roles]
 * @param {FirebaseFirestore.Transaction} [tx]
 */
export async function requireUser(ctx, roles, tx) {
  ensure(ctx.uid, 'UNAUTHENTICATED');
  const ref = db.doc(`users/${ctx.uid}`);
  const user = snapData(await (tx ? tx.get(ref) : ref.get()));
  ensure(user, 'FORBIDDEN_ROLE');
  ensure(!roles || roles.includes(user.role), 'FORBIDDEN_ROLE');
  return user;
}

/** Read a doc or throw `code`. */
export async function getOrThrow(path, code, tx) {
  const ref = db.doc(path);
  const data = snapData(await (tx ? tx.get(ref) : ref.get()));
  if (!data) throw new AppError(code);
  return data;
}

/** Append an audit entry (S10: only functions write auditLog). */
export function audit(writer, event, { actorUid, subjectId, ngoId = null, meta = {} }, now) {
  writer.set(db.collection('auditLog').doc(), { event, actorUid, subjectId, ngoId, meta, at: now });
}

/** Staff of a rejected or suspended NGO may not log or link requests (D-024). Pending NGOs still may (they can save drafts too). */
export async function requireActiveNgo(user, tx) {
  const ref = db.doc(`ngos/${user.ngoId}`);
  const ngo = snapData(await (tx ? tx.get(ref) : ref.get()));
  ensure(ngo && ['pending', 'verified'].includes(ngo.status), 'NGO_NOT_VERIFIED');
  return ngo;
}
