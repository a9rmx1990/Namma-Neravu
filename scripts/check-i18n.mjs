// Checks en.json ⇄ kn.json key + placeholder parity and that every static t('key') in src exists: `npm run check:i18n`.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (k === '_meta' ? [] : v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
const vars = (s) => [...String(s).matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort().join(',');
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : /\.jsx?$/.test(f) && !f.includes('.test.') ? [join(dir, f)] : []));

/** @returns {string[]} problems */
export function checkI18n(en, kn, sources) {
  const problems = [];
  const E = new Map(flat(en));
  const K = new Map(flat(kn));
  for (const [k, v] of E) {
    if (!K.has(k)) problems.push(`kn.json missing ${k}`);
    else if (vars(v) !== vars(K.get(k))) problems.push(`placeholder mismatch in ${k}`);
  }
  for (const k of K.keys()) if (!E.has(k)) problems.push(`en.json missing ${k}`);
  for (const k of kn._meta?.needsReview ?? []) if (!K.has(k)) problems.push(`needsReview lists unknown key ${k}`);
  const has = (k) => E.has(k) || E.has(`${k}_one`) || [...E.keys()].some((x) => x.startsWith(`${k}.`));
  for (const [file, src] of sources) {
    for (const m of src.matchAll(/\bt\(\s*'([\w.]+)'/g)) if (!has(m[1])) problems.push(`${file}: unknown key ${m[1]}`);
    for (const m of src.matchAll(/\bt\(\s*`([\w.]+)\.\$\{/g)) if (![...E.keys()].some((x) => x.startsWith(`${m[1]}.`))) problems.push(`${file}: unknown key group ${m[1]}`);
    for (const m of src.matchAll(/'((?:nav|login\.test|landing)\.[\w.]+)'/g)) if (!has(m[1])) problems.push(`${file}: unknown key ${m[1]}`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const sources = files('src').map((f) => [f, readFileSync(f, 'utf8')]);
  const problems = checkI18n(read('src/i18n/en.json'), read('src/i18n/kn.json'), sources);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.warn('check:i18n ✓ keys and placeholders match');
}
