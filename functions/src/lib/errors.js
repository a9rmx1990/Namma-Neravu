/** Error carrying an app code from docs/API.md §4; mapped to HttpsError at the callable boundary. */
export class AppError extends Error {
  /** @param {string} code @param {object} [details] */
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

/** @param {boolean} cond @param {string} code @param {object} [details] */
export function ensure(cond, code, details) {
  if (!cond) throw new AppError(code, details);
}
