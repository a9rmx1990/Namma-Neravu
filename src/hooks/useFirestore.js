import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where, orderBy, getDoc } from 'firebase/firestore';
import { db } from '../firebase.js';

/** Snapshot → plain object with Timestamps converted to Dates. */
export function fromFirestore(snap) {
  const out = { id: snap.id };
  for (const [k, v] of Object.entries(snap.data())) out[k] = v?.toDate ? v.toDate() : v;
  return out;
}

/** Live listener for a query/doc built by `make()`; re-subscribes when `key` changes. `make` returning null skips. */
function useLive(make, key, isDoc) {
  const empty = isDoc ? null : [];
  const enabled = Boolean(make());
  const [state, setState] = useState({ key: null, data: empty, error: null });
  useEffect(() => {
    const target = make();
    if (!target) return undefined;
    return onSnapshot(
      target,
      (snap) => setState({ key, data: isDoc ? (snap.exists() ? fromFirestore(snap) : null) : snap.docs.map(fromFirestore), error: null }),
      (error) => {
        console.warn('listener failed', key, error.code);
        setState({ key, data: empty, error: { code: 'LOAD_FAILED' } });
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!enabled) return { data: empty, loading: false, error: null };
  if (state.key !== key) return { data: empty, loading: true, error: null };
  return { data: state.data, loading: false, error: state.error };
}

export const usePublishedPosts = () =>
  useLive(() => query(collection(db, 'posts'), where('status', 'in', ['published', 'full'])), 'posts:published');
export const usePost = (id) => useLive(() => (id ? doc(db, 'posts', id) : null), `post:${id}`, true);
export const useNgo = (id) => useLive(() => (id ? doc(db, 'ngos', id) : null), `ngo:${id}`, true);
export const useMyClaims = (uid) =>
  useLive(() => (uid ? query(collection(db, 'claims'), where('uid', '==', uid)) : null), `claims:${uid}`);
export const useNgoPosts = (ngoId) =>
  useLive(() => (ngoId ? query(collection(db, 'posts'), where('ngoId', '==', ngoId), orderBy('startAt', 'desc')) : null), `ngoPosts:${ngoId}`);
export const useNgoRequests = (ngoId) =>
  useLive(() => (ngoId ? query(collection(db, 'requests'), where('ngoId', '==', ngoId)) : null), `requests:${ngoId}`);
export const useNgoClaims = (ngoId, postId) =>
  useLive(() => {
    if (!ngoId) return null;
    const base = [collection(db, 'claims'), where('ngoId', '==', ngoId)];
    return query(...base, ...(postId ? [where('postId', '==', postId)] : []));
  }, `ngoClaims:${ngoId}:${postId}`);
/** The user's unread in-app notifications, newest first. */
export const useNotifications = (uid) =>
  useLive(() => (uid ? query(collection(db, 'users', uid, 'notifications'), where('read', '==', false), orderBy('createdAt', 'desc')) : null), `notifications:${uid}`);
export const usePendingNgos = () =>
  useLive(() => query(collection(db, 'ngos'), where('status', '==', 'pending')), 'ngos:pending');

/** One-shot read of an NGO's private details (admin/staff only). */
export async function getNgoPrivate(ngoId) {
  const snap = await getDoc(doc(db, 'ngos', ngoId, 'private', 'details'));
  return snap.exists() ? snap.data() : null;
}
