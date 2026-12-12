import { describe, it, expect } from 'vitest';
import { cleanDraft, completeDraft, comingSaturday, isKannada, mockDraft, DRAFT_SCHEMA, DRAFT_FIELDS } from './draft.js';

describe('cleanDraft', () => {
  it('keeps valid fields and drops empty or invalid ones', () => {
    const out = cleanDraft({
      type: 'cleanup_drive', titleEn: '  Lake cleanup  ', description: '', audience: 'kids', venueType: 'home', venueName: 'Lalbagh west gate',
      address: '', area: 'jayanagar', date: '2026-12-19', start: '07:00', end: '25:00', slots: 30, skills: ['cleanup', 'cleanup', 'juggling'],
    });
    expect(out).toEqual({ type: 'cleanup_drive', titleEn: 'Lake cleanup', venueName: 'Lalbagh west gate', area: 'jayanagar', date: '2026-12-19', start: '07:00', slots: 30, skills: ['cleanup'] });
  });

  it('rejects out-of-range slots, bad dates and non-objects', () => {
    expect(cleanDraft({ slots: 1, date: '2026-13-45' })).toEqual({});
    expect(cleanDraft({ slots: 500, area: 'constructor' })).toEqual({});
    expect(cleanDraft(null)).toEqual({});
  });

  it('keeps Kannada text, yes/no fields and the lists; perSlot only with shifts', () => {
    const out = cleanDraft({ titleKn: 'ಕೆರೆ ಸ್ವಚ್ಛತೆ', descriptionKn: ' ಪ್ಲಾಸ್ಟಿಕ್ ತೆಗೆಯಿರಿ ', staffPresent: true, shifts: true, perSlot: 5,
      partnerBloodCentre: 'City blood centre (Sample)', safetyChecklist: ['gloves', 'helmet'], languages: ['kn', 'xx'] });
    expect(out).toEqual({ titleKn: 'ಕೆರೆ ಸ್ವಚ್ಛತೆ', descriptionKn: 'ಪ್ಲಾಸ್ಟಿಕ್ ತೆಗೆಯಿರಿ', staffPresent: true, shifts: true, perSlot: 5,
      partnerBloodCentre: 'City blood centre (Sample)', safetyChecklist: ['gloves'], languages: ['kn'] });
    expect(cleanDraft({ shifts: false, perSlot: 5, staffPresent: false, guessed: ['date', 'bogus'] })).toEqual({ shifts: false, staffPresent: false, guessed: ['date'] });
  });

  it('truncates long text to the form limits', () => {
    expect(cleanDraft({ titleEn: 'x'.repeat(200) }).titleEn).toHaveLength(80);
  });
});

describe('mockDraft', () => {
  it('returns every schema field, and cleans to a usable draft', () => {
    const raw = mockDraft({ today: '2026-12-12 (Saturday)', text: 'Plastic cleanup in jayanagar, need 25 volunteers' });
    expect(Object.keys(raw).sort()).toEqual([...DRAFT_SCHEMA.required].sort());
    expect(cleanDraft(raw)).toMatchObject({ type: 'cleanup_drive', area: 'jayanagar', slots: 25 });
  });
});

describe('completeDraft (D-036)', () => {
  const ngo = { name: 'Hasiru Haadi Trust (Sample)', address: '12 Park Road (Sample)', area: 'jayanagar' };
  const ctx = { today: '2026-12-12', text: 'Lake clean-up with 25 volunteers. Bring friends.', ngo };
  it('fills every field but the Kannada text and blood partner, and lists what it picked', () => {
    const out = completeDraft(cleanDraft(mockDraft(ctx)), ctx);
    for (const k of DRAFT_FIELDS.filter((f) => !['titleKn', 'descriptionKn', 'partnerBloodCentre', 'perSlot'].includes(f))) expect(out[k], k).not.toBeUndefined();
    expect(out).toMatchObject({ type: 'cleanup_drive', slots: 25, venueType: 'ngo_premises', venueName: ngo.name, address: ngo.address, area: 'jayanagar',
      date: '2026-12-19', start: '07:00', end: '10:00', titleEn: 'Lake clean-up with 25 volunteers', languages: ['en', 'kn'] });
    expect(out.guessed).toContain('venueName');
    expect(out.guessed).not.toContain('slots');
  });
  it('keeps what the model said and never adds a blood partner', () => {
    const out = completeDraft({ type: 'blood_camp', venueName: 'Ward hall (Sample)', area: 'koramangala', audience: 'children' }, ctx);
    expect(out).toMatchObject({ venueType: 'public_place', address: 'Ward hall (Sample), Koramangala', staffPresent: true });
    expect(out.safetyChecklist).toContain('guardian_for_minors');
    expect(out.partnerBloodCentre).toBeUndefined();
  });
  it('comingSaturday is always after today', () => {
    expect(comingSaturday('2026-12-11')).toBe('2026-12-12');
    expect(comingSaturday('2026-12-12')).toBe('2026-12-19');
  });
});

describe('Kannada and named areas (D-037)', () => {
  it('accepts Kannada script only', () => {
    expect(isKannada('ಕೆರೆ ಸ್ವಚ್ಛತೆ')).toBe(true);
    expect(isKannada('ಕೆತ್ತ ಕರ್ನ ಕ౬ೆನಲ ಅೆತ భ్ర్ರೆ')).toBe(false); // mixed with Telugu
    expect(isKannada('Lake clean-up')).toBe(false);
    expect(cleanDraft({ titleKn: 'Lake clean-up' })).toEqual({});
  });
  it('an area named in the text beats the model', () => {
    const out = completeDraft({ area: 'jayanagar', venueName: 'HSR Layout', address: 'HSR Layout, Jayanagar' }, { today: '2026-12-12', text: 'Group session in hsr layout', ngo: {} });
    expect(out).toMatchObject({ area: 'hsr_layout', address: 'HSR Layout' });
    expect(out.guessed).toContain('address');
  });
});
