// Validates seed data against schemas and invariants: `npm run check:data`.
import { buildSeed } from './seed-data.mjs';
import { validatePost, containsContact } from '../functions/src/lib/validation.js';

/** @returns {string[]} problems found in a seed */
export function checkSeed(seed) {
  const problems = [];
  const docs = (col) => Object.entries(seed).filter(([p]) => p.split('/').length === 2 && p.startsWith(`${col}/`));
  for (const col of ['ngos', 'users', 'requests', 'posts']) {
    for (const [path, d] of docs(col)) if (d.sample !== true) problems.push(`${path}: sample must be true (S9)`);
  }
  for (const [path, d] of [...docs('ngos'), ...docs('users')]) {
    const name = d.name ?? d.displayName;
    if (!/\(Sample\)$/.test(name)) problems.push(`${path}: name must end with "(Sample)"`);
  }
  for (const [path, p] of docs('posts')) {
    const { fieldErrors, invariantErrors } = validatePost(p, seed[`ngos/${p.ngoId}`]);
    if (fieldErrors.length || invariantErrors.length) problems.push(`${path}: ${[...fieldErrors, ...invariantErrors].join(', ')}`);
    if (p.slotsTaken > p.slots) problems.push(`${path}: slotsTaken > slots`);
  }
  for (const [path, r] of docs('requests')) if (containsContact(r.description)) problems.push(`${path}: contact details (S13)`);
  for (const [path, u] of docs('users')) {
    if (u.homeGeohash && u.homeGeohash.length > 5) problems.push(`${path}: geohash precision > 5 (S11)`);
    if ('phone' in u || 'phoneNumber' in u || 'email' in u) problems.push(`${path}: contact field in Firestore (S6)`);
  }
  const statuses = new Set(docs('requests').map(([, r]) => r.status));
  for (const s of ['received', 'posted', 'volunteers_found', 'done', 'closed']) if (!statuses.has(s)) problems.push(`requests: no ${s} example`);
  const types = new Set(docs('posts').map(([, p]) => p.type));
  if (types.size < 4) problems.push('posts: all four post types required');
  if (new Set(docs('posts').map(([, p]) => p.area)).size < 6) problems.push('posts: at least 6 areas required');
  for (const id of ['ngos/ngo_demo_green', 'ngos/ngo_demo_pending', 'requests/req_demo_river', 'posts/post_demo_cleanup_seed', 'users/user_vol_new', 'users/user_ngo_staff', 'users/user_admin']) {
    if (!seed[id]) problems.push(`missing demo record ${id}`);
  }
  if (seed['requests/req_demo_river']?.trackingToken !== 'demo-river-track-0001') problems.push('req_demo_river: wrong tracking token');
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = checkSeed(buildSeed(new Date()));
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.warn('check:data ✓ seed data valid');
}
