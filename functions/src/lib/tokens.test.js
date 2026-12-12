import { describe, it, expect } from 'vitest';
import { signCheckinToken, verifyCheckinToken, manualCode, inCheckinWindow } from './tokens.js';

const secret = 'test-secret';
const post = { postId: 'p1', startAt: new Date('2026-12-12T07:00:00+05:30'), endAt: new Date('2026-12-12T10:00:00+05:30') };
const at = (s) => new Date(`2026-12-12T${s}:00+05:30`);

describe('check-in tokens', () => {
  const token = signCheckinToken(post, secret);
  it('accepts a valid token inside the window (start −30 min … end)', () => {
    expect(verifyCheckinToken(token, secret, at('06:31'))).toEqual({ postId: 'p1' });
    expect(verifyCheckinToken(token, secret, at('10:00'))).toEqual({ postId: 'p1' });
  });
  it('rejects expired or too-early tokens', () => {
    expect(() => verifyCheckinToken(token, secret, at('06:29'))).toThrow('TOKEN_EXPIRED');
    expect(() => verifyCheckinToken(token, secret, at('10:01'))).toThrow('TOKEN_EXPIRED');
  });
  it('rejects tampered tokens and other secrets', () => {
    const [p, s] = token.split('.');
    const forged = Buffer.from(Buffer.from(p, 'base64url').toString().replace('p1', 'p2')).toString('base64url');
    expect(() => verifyCheckinToken(`${forged}.${s}`, secret, at('08:00'))).toThrow('TOKEN_INVALID');
    expect(() => verifyCheckinToken(token, 'other', at('08:00'))).toThrow('TOKEN_INVALID');
    expect(() => verifyCheckinToken('garbage', secret, at('08:00'))).toThrow('TOKEN_INVALID');
  });
  it('manual code is 6 stable characters per post', () => {
    expect(manualCode('p1', secret)).toMatch(/^[A-Z2-9]{6}$/);
    expect(manualCode('p1', secret)).toBe(manualCode('p1', secret));
    expect(manualCode('p1', secret)).not.toBe(manualCode('p2', secret));
  });
  it('inCheckinWindow matches the token window', () => {
    expect(inCheckinWindow(post, at('06:30'))).toBe(true);
    expect(inCheckinWindow(post, at('06:00'))).toBe(false);
  });
  it('demo switch (D-018) skips only the opening time, never the end', () => {
    const token = signCheckinToken({ postId: 'p1', ...post }, secret);
    expect(verifyCheckinToken(token, secret, at('06:00'), { anyTimeBeforeEnd: true })).toEqual({ postId: 'p1' });
    expect(() => verifyCheckinToken(token, secret, at('10:01'), { anyTimeBeforeEnd: true })).toThrow('TOKEN_EXPIRED');
    expect(inCheckinWindow(post, at('06:00'), { anyTimeBeforeEnd: true })).toBe(true);
    expect(inCheckinWindow(post, at('10:01'), { anyTimeBeforeEnd: true })).toBe(false);
  });
});
