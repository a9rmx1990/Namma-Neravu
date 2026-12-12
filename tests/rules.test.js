// Integration: Firestore security rules against the emulator.
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, addDoc } from 'firebase/firestore';
import { ref, uploadString, getMetadata } from 'firebase/storage';

let env;
const docs = {
  'users/vol': { role: 'volunteer', displayName: 'V', reliability: { events: [] } },
  'users/other': { role: 'volunteer', displayName: 'O' },
  'users/staff': { role: 'ngo_staff', ngoId: 'ngoA' },
  'users/staffB': { role: 'ngo_staff', ngoId: 'ngoB' },
  'users/applicant': { role: 'volunteer', ngoId: 'ngoP' },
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
    storage: (([h, p]) => ({ rules: readFileSync('storage.rules', 'utf8'), host: h, port: Number(p) }))((process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? '127.0.0.1:9199').split(':')),
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(ctx.firestore(), path), data);
  });
});

const PHONE = { firebase: { sign_in_provider: 'phone' }, phone_number: '+919000000001' }; // what a real OTP sign-in carries
const db = (uid, token = PHONE) => (uid ? env.authenticatedContext(uid, token) : env.unauthenticatedContext()).firestore();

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

describe('rules: only +91 phone sign-ins count as signed in (D-025, D-027)', () => {
  it('a Google sign-in cannot read even its own profile, verified email or not', async () => {
    await assertFails(getDoc(doc(db('vol', { firebase: { sign_in_provider: 'google.com' }, email_verified: true }), 'users/vol')));
  });
  it('a custom-token or non-Indian session cannot read even its own profile or claims', async () => {
    await assertSucceeds(getDoc(doc(db('vol'), 'users/vol')));
    await assertFails(getDoc(doc(db('vol', { firebase: { sign_in_provider: 'custom' }, phoneVerified: true }), 'users/vol')));
    await assertFails(getDoc(doc(db('vol', { firebase: { sign_in_provider: 'phone' }, phone_number: '+14155550100' }), 'users/vol')));
    await assertFails(getDoc(doc(db('admin', { firebase: { sign_in_provider: 'custom' } }), 'auditLog/a1')));
  });
});

describe('rules: community map aggregates (D-030)', () => {
  it('needMap is public; volunteerMap and snapshots are NGO staff + admin only; nobody writes', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'needMap/jayanagar')));
    for (const path of ['volunteerMap/jayanagar', 'communityMapSnapshots/2026-12-11']) {
      await assertFails(getDoc(doc(db(null), path)));
      await assertFails(getDoc(doc(db('vol'), path)));
      await assertFails(getDoc(doc(db('applicant'), path)));
      await assertSucceeds(getDoc(doc(db('staff'), path)));
      await assertSucceeds(getDoc(doc(db('admin'), path)));
      await assertFails(setDoc(doc(db('admin'), path), { availableVolunteers: 1 }));
    }
    await assertFails(setDoc(doc(db('admin'), 'needMap/jayanagar'), { openRequests: 1 }));
  });
  it('AI insight cache and usage counters are functions-only (D-031)', async () => {
    for (const path of ['communityInsights/v1', 'insightUsage/ngo_1_2026-12-11']) {
      await assertFails(getDoc(doc(db('staff'), path)));
      await assertFails(getDoc(doc(db('admin'), path)));
      await assertFails(setDoc(doc(db('staff'), path), { count: 0 }));
    }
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
  it('NGO private details only for staff, the NGO\'s own applicant and admin (D-028)', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'ngos/ngoA')));
    await assertFails(getDoc(doc(db('vol'), 'ngos/ngoA/private/details')));
    await assertSucceeds(getDoc(doc(db('staff'), 'ngos/ngoA/private/details')));
    await assertSucceeds(getDoc(doc(db('applicant'), 'ngos/ngoP/private/details')));
    await assertFails(getDoc(doc(db('applicant'), 'ngos/ngoA/private/details')));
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

describe('storage: poster art (D-034)', () => {
  const store = (uid) => (uid ? env.authenticatedContext(uid, PHONE) : env.unauthenticatedContext()).storage();
  it('anyone can read poster art; no client can write it, not even the NGO', async () => {
    await env.withSecurityRulesDisabled((ctx) => uploadString(ref(ctx.storage(), 'posters/ngoA/a.svg'), '<svg/>', 'raw', { contentType: 'image/svg+xml' }));
    await assertSucceeds(getMetadata(ref(store(null), 'posters/ngoA/a.svg')));
    await assertFails(uploadString(ref(store('staff'), 'posters/ngoA/b.svg'), '<svg/>', 'raw', { contentType: 'image/svg+xml' }));
  });
  it('NGO documents stay private', async () => {
    await env.withSecurityRulesDisabled((ctx) => uploadString(ref(ctx.storage(), 'ngo-docs/staff/pan.pdf'), 'x', 'raw', { contentType: 'application/pdf' }));
    await assertFails(getMetadata(ref(store(null), 'ngo-docs/staff/pan.pdf')));
  });
});
