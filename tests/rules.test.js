// Integration: Firestore security rules against the emulator.
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, addDoc } from 'firebase/firestore';

let env;
const docs = {
  'users/vol': { role: 'volunteer', displayName: 'V', reliability: { events: [] } },
  'users/other': { role: 'volunteer', displayName: 'O' },
  'users/staff': { role: 'ngo_staff', ngoId: 'ngoA' },
  'users/staffB': { role: 'ngo_staff', ngoId: 'ngoB' },
  'users/admin': { role: 'admin' },
  'ngos/ngoA': { name: 'A (Sample)', status: 'verified' },
  'ngos/ngoA/private/details': { pan: 'ABCDE1234F' },
  'posts/pub': { ngoId: 'ngoA', status: 'published', slots: 5, slotsTaken: 0 },
  'posts/draft': { ngoId: 'ngoA', status: 'draft', slots: 5, slotsTaken: 0 },
  'requests/r1': { ngoId: 'ngoA', status: 'received' },
  'claims/c1': { ngoId: 'ngoA', uid: 'vol', postId: 'pub', status: 'booked' },
  'auditLog/a1': { event: 'claim_booked' },
};

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-namma-neravu-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(ctx.firestore(), path), data);
  });
});

const db = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

describe('rules: client writes to protected data are denied', () => {
  it.each([
    ['posts/pub', { status: 'closed' }], ['posts/pub', { slotsTaken: 4 }], ['claims/c1', { status: 'confirmed' }],
    ['ngos/ngoA', { status: 'verified' }], ['requests/r1', { status: 'done' }], ['users/vol', { role: 'admin' }],
    ['users/vol', { passport: { confirmedHours: 99 } }],
  ])('update %s %o denied even for staff/self', async (path, change) => {
    for (const uid of ['vol', 'staff', 'admin']) await assertFails(updateDoc(doc(db(uid), path), change));
  });
  it('nobody can create posts, claims or audit entries directly', async () => {
    await assertFails(addDoc(collection(db('staff'), 'posts'), { ngoId: 'ngoA', status: 'published' }));
    await assertFails(addDoc(collection(db('vol'), 'claims'), { uid: 'vol', postId: 'pub', status: 'booked' }));
    await assertFails(addDoc(collection(db('admin'), 'auditLog'), { event: 'x' }));
    await assertFails(updateDoc(doc(db('admin'), 'auditLog/a1'), { event: 'y' }));
  });
});

describe('rules: reads', () => {
  it('users read only their own profile (S6, S12); admin reads all', async () => {
    await assertSucceeds(getDoc(doc(db('vol'), 'users/vol')));
    await assertFails(getDoc(doc(db('vol'), 'users/other')));
    await assertFails(getDoc(doc(db('staff'), 'users/vol')));
    await assertSucceeds(getDoc(doc(db('admin'), 'users/vol')));
  });
  it('published posts are public; drafts only for their NGO staff', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'posts/pub')));
    await assertFails(getDoc(doc(db('vol'), 'posts/draft')));
    await assertSucceeds(getDoc(doc(db('staff'), 'posts/draft')));
    await assertFails(getDoc(doc(db('staffB'), 'posts/draft')));
  });
  it('NGO private details only for staff and admin', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'ngos/ngoA')));
    await assertFails(getDoc(doc(db('vol'), 'ngos/ngoA/private/details')));
    await assertSucceeds(getDoc(doc(db('staff'), 'ngos/ngoA/private/details')));
  });
  it('requests: staff of that NGO and admin only', async () => {
    await assertSucceeds(getDoc(doc(db('staff'), 'requests/r1')));
    await assertFails(getDoc(doc(db('staffB'), 'requests/r1')));
    await assertFails(getDoc(doc(db('vol'), 'requests/r1')));
  });
  it('claims: owner, NGO staff and admin; queries scoped by uid/ngoId', async () => {
    await assertSucceeds(getDocs(query(collection(db('vol'), 'claims'), where('uid', '==', 'vol'))));
    await assertFails(getDocs(query(collection(db('other'), 'claims'), where('uid', '==', 'vol'))));
    await assertSucceeds(getDocs(query(collection(db('staff'), 'claims'), where('ngoId', '==', 'ngoA'), where('postId', '==', 'pub'))));
    await assertFails(getDocs(query(collection(db('staffB'), 'claims'), where('ngoId', '==', 'ngoA'))));
  });
  it('audit log: admin only', async () => {
    await assertSucceeds(getDoc(doc(db('admin'), 'auditLog/a1')));
    await assertFails(getDoc(doc(db('staff'), 'auditLog/a1')));
  });
});
