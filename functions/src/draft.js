import { db, requireUser, snapData } from './db.js';
import { ensure } from './lib/errors.js';
import { istDateKey } from './lib/communityMap.js';
import { cleanDraft, completeDraft, isKannada, mockDraft, DRAFT_DAILY_CAP, DRAFT_MAX_INPUT, DRAFT_SCHEMA, DRAFT_SYSTEM } from './lib/draft.js';
import { askClaude } from './narrate.js';

const CF_TEXT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const hasCloudflare = () => Boolean(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID);

/** One Cloudflare Workers AI chat call returning JSON (D-037); used when there is no Claude key. */
async function askCloudflare(messages, extra = {}) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${CF_TEXT_MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, max_tokens: 1500, ...extra }),
    signal: AbortSignal.timeout(60000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out?.success) throw new Error(`text provider ${res.status} ${out?.errors?.[0]?.code ?? ''}`);
  const r = out.result?.response;
  return typeof r === 'string' ? JSON.parse(r) : r ?? null;
}

const TRANSLATE = 'Translate the English JSON values into natural, simple Kannada in Kannada script. Keep place names readable. Reply with only JSON of the same keys.';

/**
 * Turn an NGO staff member's one-sentence description into New Post form values (D-033). Nothing is saved: the staff
 * member reviews the filled form and createPost/updatePost validate it as usual. At most DRAFT_DAILY_CAP calls per NGO
 * per IST day. Keyword mock when there is no key.
 * @param {{ text: string }} data
 * @returns {Promise<{ fields: object, source: 'claude'|'cloudflare'|'mock' }>} every form field (except an unnamed blood partner and, without
 *   Claude, the Kannada text); `fields.guessed` lists the ones not stated in the text
 */
export async function draftPost(data, ctx) {
  const user = await requireUser(ctx, ['ngo_staff']);
  const text = typeof data.text === 'string' ? data.text.trim() : '';
  ensure(text && text.length <= DRAFT_MAX_INPUT, 'INVALID_INPUT', { fields: ['text'] });

  const day = istDateKey(ctx.now);
  const usageRef = db.doc(`draftUsage/${user.ngoId ?? user.id}_${day}`);
  await db.runTransaction(async (tx) => {
    const count = (await tx.get(usageRef)).data()?.count ?? 0;
    ensure(count < DRAFT_DAILY_CAP, 'RATE_LIMITED', { limit: DRAFT_DAILY_CAP });
    tx.set(usageRef, { count: count + 1, day, updatedAt: ctx.now });
  });

  const ngoDoc = user.ngoId ? snapData(await db.doc(`ngos/${user.ngoId}`).get()) : null;
  const ngo = { name: ngoDoc?.name ?? '', address: ngoDoc?.address ?? '', area: ngoDoc?.area ?? user.homeArea ?? '' }; // default venue: the NGO's own centre
  const weekday = new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const input = { today: `${day} (${weekday})`, ngo, text };
  // Claude when its key is set (functions/.secret.local works in the emulator too), else Cloudflare Llama, else keyword guesses.
  const source = process.env.ANTHROPIC_API_KEY ? 'claude' : hasCloudflare() ? 'cloudflare' : 'mock';
  let raw = null;
  try {
    raw = source === 'mock' ? mockDraft(input)
      : source === 'claude' ? await askClaude(input, DRAFT_SCHEMA, DRAFT_SYSTEM)
        : await askCloudflare([{ role: 'system', content: DRAFT_SYSTEM }, { role: 'user', content: JSON.stringify(input) }], { response_format: { type: 'json_schema', json_schema: DRAFT_SCHEMA } });
  } catch (e) {
    console.warn('draftPost: provider failed', e?.status ?? e?.name ?? e); // the form still works by hand
  }
  // D-036: every field gets a value; a failed provider call falls back to keyword guesses + defaults.
  const fields = completeDraft(cleanDraft(raw ?? mockDraft(input)), { today: day, text, ngo });
  if ((!fields.titleKn || !fields.descriptionKn) && hasCloudflare()) { // Kannada is required to publish (D-035)
    try {
      const kn = await askCloudflare([{ role: 'system', content: TRANSLATE }, { role: 'user', content: JSON.stringify({ title: fields.titleEn, description: fields.description }) }]);
      if (!fields.titleKn && isKannada(kn?.title)) fields.titleKn = String(kn.title).trim().slice(0, 80);
      if (!fields.descriptionKn && isKannada(kn?.description)) fields.descriptionKn = String(kn.description).trim().slice(0, 500);
    } catch (e) {
      console.warn('draftPost: translation failed', e?.message ?? e);
    }
  }
  return { fields, source: raw ? source : 'mock' };
}
