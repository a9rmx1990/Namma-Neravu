import { describe, it, expect } from 'vitest';
import { checkI18n } from './check-i18n.mjs';

describe('checkI18n', () => {
  it('passes matching files', () => {
    expect(checkI18n({ a: { b: 'Hi {{name}}' } }, { _meta: { needsReview: ['a.b'] }, a: { b: 'ನಮಸ್ಕಾರ {{name}}' } }, [['x.jsx', "t('a.b')"]])).toEqual([]);
  });
  it('reports missing keys, placeholder drift and unknown source keys', () => {
    const p = checkI18n({ a: 'x {{n}}', b: 'y' }, { a: 'x {{m}}' }, [['x.jsx', "t('nope.key')"]]);
    expect(p).toEqual(['placeholder mismatch in a', 'kn.json missing b', 'x.jsx: unknown key nope.key']);
  });
  it('accepts plural keys', () => {
    expect(checkI18n({ s_one: '{{count}}', s_other: '{{count}}' }, { s_one: '{{count}}', s_other: '{{count}}' }, [['x.jsx', "t('s', { count })"]])).toEqual([]);
  });
});
