import Anthropic from '@anthropic-ai/sdk';
import { db, requireUser, snapData } from './db.js';
import { ensure } from './lib/errors.js';
import { REQUEST_CATEGORIES } from './lib/validation.js';
import { istDateKey } from './lib/communityMap.js';
import { insightInput, checkInsight, mockInsight, INSIGHT_VIEWS, INSIGHT_DAILY_CAP, INSIGHT_SCHEMA, INSIGHT_SYSTEM } from './lib/insights.js';

const MODEL = 'claude-opus-5-5';
let client;

/** One Claude call with structured output; null on a refusal or any other non-final stop. Shared with draft.js. */
export async function askClaude(input, schema = INSIGHT_SCHEMA, system = INSIGHT_SYSTEM) {
  client ??= new Anthropic({ timeout: 30000 }); // reads ANTHROPIC_API_KEY; the SDK retries 429/5xx twice
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // a safety decline is re-run on a fallback model inside the same call
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content: Array.isArray(input) ? input : JSON.stringify(input) }], // an array is content blocks (poster check sends an image)
  });
  if (res.stop_reason !== 'end_turn') return null;
  const text = res.content.find((b) => b.type === 'text')?.text;
  return text ? JSON.parse(text) : null;
}

const newest = (docs) => new Date(Math.max(...docs.map((d) => d.updatedAt?.getTime?.() ?? 0)));

/**
 * AI summary of one Community Map view (MAPS_PLAN §5, D-031). NGO staff + admin. Built only from the stored aggregates;
 * cached per data version; at most INSIGHT_DAILY_CAP uncached calls per NGO per IST day. Mock in the emulators or with no key.
 * @param {{ view: string, category?: string }} data
 * @returns {Promise<{ insight: object|null, dataAsOf: string|null, source?: string, cached?: boolean }>}
 */
export async function narrateCommunityMap(data, ctx) {
  const user = await requireUser(ctx, ['ngo_staff', 'admin']);
  const view = data.view;
  const category = view === 'needs' ? data.category ?? 'all' : 'all'; // only the needs view filters by category
  ensure(INSIGHT_VIEWS.includes(view) && (category === 'all' || REQUEST_CATEGORIES.includes(category)), 'INVALID_INPUT', { fields: ['view', 'category'] });

  const weekAgoDay = istDateKey(ctx.now, -7); // same snapshot the page compares against
  const [needSnap, volSnap, weekSnap] = await Promise.all([
    db.collection('needMap').get(), db.collection('volunteerMap').get(), db.doc(`communityMapSnapshots/${weekAgoDay}`).get()]);
  if (needSnap.empty || volSnap.empty) return { insight: null, dataAsOf: null };
  const needs = needSnap.docs.map(snapData);
  const vols = volSnap.docs.map(snapData);
  const needsAt = newest(needs);
  const volsAt = newest(vols);
  const dataAsOf = new Date(Math.min(needsAt, volsAt)).toISOString();

  const version = `${view}_${category}_${needsAt.getTime()}_${volsAt.getTime()}_${weekSnap.exists ? weekAgoDay : 'none'}`;
  const cacheRef = db.doc(`communityInsights/${version}`);
  const cached = (await cacheRef.get()).data();
  if (cached) return { insight: cached.insight, dataAsOf: cached.dataAsOf, source: cached.source, cached: true };

  const usageRef = db.doc(`insightUsage/${user.ngoId ?? user.id}_${istDateKey(ctx.now)}`); // admins count per person
  await db.runTransaction(async (tx) => {
    const count = (await tx.get(usageRef)).data()?.count ?? 0;
    ensure(count < INSIGHT_DAILY_CAP, 'RATE_LIMITED', { limit: INSIGHT_DAILY_CAP });
    tx.set(usageRef, { count: count + 1, day: istDateKey(ctx.now), updatedAt: ctx.now });
  });

  const byId = (docs) => Object.fromEntries(docs.map((d) => [d.id, d]));
  const input = insightInput(byId(needs), byId(vols), weekSnap.exists ? weekSnap.data() : null, view, category);
  const source = process.env.FUNCTIONS_EMULATOR === 'true' || !process.env.ANTHROPIC_API_KEY ? 'mock' : 'claude';
  let insight = null;
  try {
    insight = source === 'mock' ? mockInsight(input) : await askClaude(input);
  } catch (e) {
    console.warn('narrateCommunityMap: provider failed', e?.status ?? e?.name ?? e); // the map keeps working
  }
  const problem = insight ? checkInsight(insight, input) : 'no answer';
  if (problem) {
    console.warn('narrateCommunityMap: answer rejected', problem);
    return { insight: null, dataAsOf };
  }
  await cacheRef.set({ insight, source, view, category, dataAsOf, createdAt: ctx.now });
  return { insight, dataAsOf, source, cached: false };
}
