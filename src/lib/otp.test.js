import { describe, it, expect } from 'vitest';
import { indianMobile, toE164, otpErrorKey, needsNewRecaptcha } from './otp.js';

describe('indianMobile', () => {
  it('accepts 10 digits starting 6–9, also pasted with +91, 91, 0, spaces or dashes', () => {
    for (const s of ['9876543210', '+91 98765 43210', '91-98765-43210', '098765 43210', ' 98765-43210 ']) expect(indianMobile(s)).toBe('9876543210');
    expect(indianMobile('6000000000')).toBe('6000000000');
  });
  it('rejects landlines, short, long and other countries', () => {
    for (const s of ['', '5876543210', '987654321', '98765432101', '+1 415 555 0100', '+44 7911 123456', 'abc']) expect(indianMobile(s)).toBe('');
  });
  it('toE164', () => expect(toE164('9876543210')).toBe('+919876543210'));
});

describe('otpErrorKey', () => {
  it('maps send errors', () => {
    expect(otpErrorKey({ code: 'auth/invalid-phone-number' }, 'send')).toBe('login.badPhone');
    expect(otpErrorKey({ code: 'auth/quota-exceeded' }, 'send')).toBe('login.err.quota');
    expect(otpErrorKey({ code: 'auth/too-many-requests' }, 'send')).toBe('login.err.tooMany');
    expect(otpErrorKey({ code: 'auth/captcha-check-failed' }, 'send')).toBe('login.err.captcha');
    expect(otpErrorKey({ code: 'auth/operation-not-allowed' }, 'send')).toBe('login.err.notEnabled');
    expect(otpErrorKey({ code: 'auth/internal-error', message: 'Firebase: Error (auth/billing-not-enabled) BILLING_NOT_ENABLED' }, 'send')).toBe('login.err.billing');
    expect(otpErrorKey({ code: 'auth/internal-error', message: 'SMS_REGION_POLICY_DISALLOWED' }, 'send')).toBe('login.err.notEnabled');
    expect(otpErrorKey({ code: 'auth/whatever' }, 'send')).toBe('login.sendFailed');
  });
  it('maps confirm errors: wrong code vs expired code', () => {
    expect(otpErrorKey({ code: 'auth/invalid-verification-code' }, 'confirm')).toBe('login.badCode');
    expect(otpErrorKey({ code: 'auth/code-expired' }, 'confirm')).toBe('login.err.expired');
    expect(otpErrorKey({ code: 'auth/invalid-verification-id' }, 'confirm')).toBe('login.err.expired');
    expect(otpErrorKey({}, 'confirm')).toBe('login.err.unknown');
  });
  it('reCAPTCHA is reset after anything but a bad number', () => {
    expect(needsNewRecaptcha({ code: 'auth/invalid-phone-number' })).toBe(false);
    expect(needsNewRecaptcha({ code: 'auth/captcha-check-failed' })).toBe(true);
    expect(needsNewRecaptcha({ code: 'auth/quota-exceeded' })).toBe(true);
  });
});
