import { describe, it, expect } from 'vitest';
import { validatePost, validateRequest, validateNgo, containsContact } from './validation.js';

const verified = { status: 'verified' };
const base = {
  type: 'cleanup_drive', audience: 'public', title: { en: 'River clean-up' }, venueName: 'River bank',
  address: '4th Cross (Sample)', area: 'jayanagar', venueType: 'public_place', slots: 20,
  startAt: '2026-12-12T07:00:00+05:30', endAt: '2026-12-12T10:00:00+05:30',
};

describe('validatePost', () => {
  it('accepts a valid post', () => {
    expect(validatePost(base, verified)).toEqual({ fieldErrors: [], invariantErrors: [] });
  });
  it('S1: rejects unverified NGO', () => {
    expect(validatePost(base, { status: 'pending' }).invariantErrors).toContain('NGO_NOT_VERIFIED');
  });
  it('S2: rejects slots < 2 and home venues', () => {
    expect(validatePost({ ...base, slots: 1 }, verified).invariantErrors).toContain('GROUP_ONLY');
    expect(validatePost({ ...base, venueType: 'home' }, verified).invariantErrors).toContain('GROUP_ONLY');
  });
  it('S3: children/seniors need staff present', () => {
    expect(validatePost({ ...base, audience: 'children' }, verified).invariantErrors).toContain('STAFF_REQUIRED');
    expect(validatePost({ ...base, audience: 'seniors', staffPresent: true }, verified).invariantErrors).toEqual([]);
  });
  it('S4: blood camp needs a partner', () => {
    expect(validatePost({ ...base, type: 'blood_camp' }, verified).invariantErrors).toContain('BLOOD_PARTNER_REQUIRED');
    expect(validatePost({ ...base, type: 'blood_camp', partnerBloodCentre: 'City Blood Centre (Sample)' }, verified).invariantErrors).toEqual([]);
  });
  it('flags bad fields and end before start', () => {
    const r = validatePost({ ...base, type: 'party', endAt: base.startAt, area: 'mars' }, verified);
    expect(r.fieldErrors).toEqual(expect.arrayContaining(['type', 'time', 'area']));
  });
  it('S6: rejects contact details in free text', () => {
    expect(validatePost({ ...base, description: { en: 'Call 98765 43210' } }, verified).invariantErrors).toContain('CONTACT_DETAILS_NOT_ALLOWED');
  });
});

describe('containsContact', () => {
  it.each([['+91 98765 43210', true], ['mail a@b.in', true], ['Saturday 7 to 10, 20 spots', false]])('%s → %s', (s, want) => {
    expect(containsContact(s)).toBe(want);
  });
});

describe('validateRequest / validateNgo', () => {
  it('S13: request descriptions cannot hold phone numbers', () => {
    expect(validateRequest({ category: 'cleanup', area: 'jayanagar', description: 'Waste near river' })).toBeNull();
    expect(validateRequest({ category: 'cleanup', area: 'jayanagar', description: 'ring 9876543210' })).toBe('CONTACT_DETAILS_NOT_ALLOWED');
    expect(validateRequest({ category: 'x', area: 'jayanagar', description: 'a' })).toBe('INVALID_INPUT');
  });
  it('checks PAN pattern', () => {
    const ngo = { name: 'A (Sample)', pan: 'ABCDE1234F', darpanId: 'KA/2026/0000001', address: 'x', area: 'jayanagar' };
    expect(validateNgo(ngo)).toEqual([]);
    expect(validateNgo({ ...ngo, pan: 'abcde1234f' })).toEqual(['pan']);
  });
});
