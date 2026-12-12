import { randomUUID } from 'node:crypto';
import { getStorage } from 'firebase-admin/storage';
import { db, requireUser } from './db.js';
import { ensure } from './lib/errors.js';
import { istDateKey } from './lib/communityMap.js';
import { containsContact } from './lib/validation.js';
import {
  posterPrompt, posterInputOk, posterCheckPasses, mockPosterSvg,
  POSTER_DAILY_CAP, POSTER_ATTEMPTS, POSTER_MIME, POSTER_CHECK_SCHEMA, POSTER_CHECK_SYSTEM,
} from './lib/poster.js';
import { askClaude } from './narrate.js';

const IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const BUCKET = JSON.parse(process.env.FIREBASE_CONFIG ?? '{}').storageBucket
  ?? `${process.env.GCLOUD_PROJECT || 'demo-namma-neravu'}.appspot.com`;
/** The bucket poster art lives in. */
export const posterBucket = () => getStorage().bucket(BUCKET);

/**
 * One text-to-image call: Cloudflare Workers AI, FLUX.1 schnell (REST; no SDK needed for one POST). Returns a 1024×1024
 * JPEG; the poster frame crops it to portrait. The model rejects unknown fields (e.g. `seed`).
 * @returns {Promise<{ data: string, mimeType: string }|null>} base64 image
 */
async function generateImage(prompt) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${IMAGE_MODEL}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, steps: 4 }),
    signal: AbortSignal.timeout(60000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out?.success) throw new Error(`image provider ${res.status} ${out?.errors?.[0]?.code ?? ''}`);
  return out.result?.image ? { data: out.result.image, mimeType: 'image/jpeg' } : null;
}

/** Claude looks at the image against the post's own fields; null when it can't answer. */
const checkImage = (post, img) => askClaude([
  { type: 'text', text: JSON.stringify({ type: post.type, title: post.title.en, description: post.description?.en ?? '', audience: post.audience }) },
  { type: 'image', source: { type: 'base64', media_type: img.mimeType, data: img.data } },
], POSTER_CHECK_SCHEMA, POSTER_CHECK_SYSTEM);

/**
 * Make poster art for a post being written (D-034). NGO staff only. Built only from the post's type, title, description and
 * audience; every real image must pass Claude's check (matches the activity, no text, no recognisable faces, safe, no
 * people for children/seniors), up to POSTER_ATTEMPTS tries, else `posterPath: null`. Saved under `posters/{ngoId}/`;
 * the post links it only when staff publish with it. At most POSTER_DAILY_CAP calls per NGO per IST day. Mock art in the
 * emulators without Cloudflare credentials, or outside the emulator without a Claude key.
 * @param {{ type: string, title: { en: string }, description?: { en?: string }, audience: string }} data
 * @returns {Promise<{ posterPath: string|null, source: 'ai'|'mock' }>}
 */
export async function generatePoster(data, ctx) {
  const user = await requireUser(ctx, ['ngo_staff']);
  ensure(user.ngoId, 'FORBIDDEN_ROLE');
  ensure(posterInputOk(data), 'INVALID_INPUT', { fields: ['title'] });
  ensure(!containsContact(`${data.title.en} ${data.description?.en ?? ''}`), 'CONTACT_DETAILS_NOT_ALLOWED');

  const day = istDateKey(ctx.now);
  const usageRef = db.doc(`posterUsage/${user.ngoId}_${day}`);
  await db.runTransaction(async (tx) => {
    const count = (await tx.get(usageRef)).data()?.count ?? 0;
    ensure(count < POSTER_DAILY_CAP, 'RATE_LIMITED', { limit: POSTER_DAILY_CAP });
    tx.set(usageRef, { count: count + 1, day, updatedAt: ctx.now });
  });

  const emulator = process.env.FUNCTIONS_EMULATOR === 'true';
  // Deployed: both secrets are bound, so every image is checked. Local emulator without a Claude key: show the art unchecked
  // so the team can see real images; outside the emulator an unchecked image is never saved (mock art instead).
  const canCheck = Boolean(process.env.ANTHROPIC_API_KEY);
  const mock = !process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID || (!canCheck && !emulator);
  let file = mock ? { bytes: Buffer.from(mockPosterSvg(data)), mimeType: 'image/svg+xml', ext: 'svg' } : null;
  for (let i = 0; !file && i < POSTER_ATTEMPTS; i += 1) {
    try {
      const img = await generateImage(posterPrompt(data));
      if (!img || !POSTER_MIME.includes(img.mimeType)) continue;
      const check = canCheck ? await checkImage(data, img) : null;
      if (!canCheck) console.warn('generatePoster: emulator without ANTHROPIC_API_KEY, image not checked');
      if (!canCheck || posterCheckPasses(check, data.audience)) file = { bytes: Buffer.from(img.data, 'base64'), mimeType: img.mimeType, ext: img.mimeType === 'image/png' ? 'png' : 'jpg' };
      else console.warn('generatePoster: image rejected', check?.reason ?? 'no check answer');
    } catch (e) {
      console.warn('generatePoster: provider failed', e?.status ?? e?.message ?? e); // the post can still be published without art
    }
  }
  if (!file) return { posterPath: null, source: 'ai' };

  const posterPath = `posters/${user.ngoId}/${randomUUID().replaceAll('-', '')}.${file.ext}`;
  await posterBucket().file(posterPath).save(file.bytes, { contentType: file.mimeType, resumable: false, metadata: { cacheControl: 'public, max-age=31536000' } });
  return { posterPath, source: mock ? 'mock' : 'ai' };
}
