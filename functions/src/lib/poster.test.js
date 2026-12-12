import { describe, it, expect } from 'vitest';
import { posterPrompt, posterInputOk, posterCheckPasses, isPosterPath, mockPosterSvg } from './poster.js';

const post = { type: 'cleanup_drive', audience: 'public', title: { en: 'Lake clean-up' }, description: { en: 'Pick plastic along the shore.' } };
const ok = { matchesActivity: true, hasText: false, showsPeople: true, identifiableFaces: false, unsafe: false, reason: 'ok' };

describe('posterPrompt', () => {
  it('is built from the post type and its own title and description, and forbids text', () => {
    const p = posterPrompt(post);
    expect(p).toMatch(/clean-up drive/);
    expect(p).toContain('Lake clean-up. Pick plastic along the shore.');
    expect(p).toMatch(/no text/);
    expect(p).toMatch(/distant, stylised figures/);
  });
  it('shows no people for children and seniors', () => {
    expect(posterPrompt({ ...post, audience: 'children' })).toMatch(/no people at all/);
  });
});

describe('posterInputOk', () => {
  it('needs a known type and audience and a title', () => {
    expect(posterInputOk(post)).toBe(true);
    expect(posterInputOk({ ...post, type: 'party' })).toBe(false);
    expect(posterInputOk({ ...post, title: { en: ' ' } })).toBe(false);
    expect(posterInputOk(null)).toBe(false);
  });
});

describe('posterCheckPasses', () => {
  it('passes only a matching, text-free, face-free, safe image', () => {
    expect(posterCheckPasses(ok, 'public')).toBe(true);
    for (const bad of [{ matchesActivity: false }, { hasText: true }, { identifiableFaces: true }, { unsafe: true }]) expect(posterCheckPasses({ ...ok, ...bad }, 'public')).toBe(false);
    expect(posterCheckPasses(null, 'public')).toBe(false);
  });
  it('rejects any people on children and seniors posters', () => {
    expect(posterCheckPasses(ok, 'seniors')).toBe(false);
    expect(posterCheckPasses({ ...ok, showsPeople: false }, 'seniors')).toBe(true);
  });
});

describe('isPosterPath', () => {
  it("accepts only the NGO's own poster folder", () => {
    expect(isPosterPath('posters/ngoA/abc_1.jpg', 'ngoA')).toBe(true);
    expect(isPosterPath('posters/ngoB/abc.jpg', 'ngoA')).toBe(false);
    expect(isPosterPath('posters/ngoA/../ngo-docs/x.pdf', 'ngoA')).toBe(false);
    expect(isPosterPath('ngo-docs/ngoA/x.png', 'ngoA')).toBe(false);
  });
});

it('mock art has no text', () => {
  expect(mockPosterSvg(post)).not.toMatch(/<text/);
});
