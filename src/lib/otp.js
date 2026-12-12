// Phone OTP helpers: Indian mobile numbers and Firebase Auth error codes → i18n keys (D-025). Pure: no Firebase imports.

export const RESEND_AFTER_S = 30;

/**
 * Normalise what a person typed or pasted into the 10-digit national number: drops spaces, dashes, a leading +91 / 91
 * or a trunk 0. Returns '' when the result is not a valid Indian mobile number (10 digits starting 6–9).
 * @param {string} input
 */
export function indianMobile(input) {
  let d = String(input ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}

/** E.164 form Firebase expects: +91XXXXXXXXXX. */
export const toE164 = (tenDigits) => `+91${tenDigits}`;

const SEND = {
  'auth/invalid-phone-number': 'login.badPhone',
  'auth/missing-phone-number': 'login.badPhone',
  'auth/too-many-requests': 'login.err.tooMany',
  'auth/quota-exceeded': 'login.err.quota',
  'auth/captcha-check-failed': 'login.err.captcha',
  'auth/invalid-app-credential': 'login.err.captcha',
  'auth/missing-app-credential': 'login.err.captcha',
  'auth/operation-not-allowed': 'login.err.notEnabled',
  'auth/unauthorized-domain': 'login.err.notEnabled',
  'auth/user-disabled': 'login.err.userDisabled',
  'auth/network-request-failed': 'login.err.network',
};
const CONFIRM = {
  'auth/invalid-verification-code': 'login.badCode',
  'auth/missing-verification-code': 'login.badCode',
  'auth/code-expired': 'login.err.expired',
  'auth/invalid-verification-id': 'login.err.expired',
  'auth/too-many-requests': 'login.err.tooMany',
  'auth/user-disabled': 'login.err.userDisabled',
  'auth/network-request-failed': 'login.err.network',
};

/**
 * i18n key for a failed SMS request (`send`) or code check (`confirm`).
 * Billing (`login.err.billing`) and SMS-region refusals have no client code of their own (they arrive as internal errors), so the server message decides.
 * @param {{ code?: string, message?: string }} err @param {'send'|'confirm'} stage
 */
export function otpErrorKey(err, stage) {
  const msg = String(err?.message ?? '');
  if (/BILLING_NOT_ENABLED|billing-not-enabled/i.test(msg)) return 'login.err.billing';
  if (/SMS_REGION|region.*(not|isn't) (enabled|allowed)/i.test(msg)) return 'login.err.notEnabled';
  return (stage === 'send' ? SEND : CONFIRM)[err?.code] ?? (stage === 'send' ? 'login.sendFailed' : 'login.err.unknown');
}

/** After these the reCAPTCHA token is spent or rejected: the widget must be reset before the next attempt. */
export const needsNewRecaptcha = (err) => !['auth/invalid-phone-number', 'auth/missing-phone-number'].includes(err?.code);
