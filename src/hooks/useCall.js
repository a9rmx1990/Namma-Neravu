import { useCallback, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Turn a callable failure into `{ code, fields }` using the app code from docs/API.md §4. */
export function toAppError(e) {
  return { code: e?.details?.appCode ?? (e?.code === 'functions/unavailable' ? 'NETWORK' : 'UNKNOWN'), fields: e?.details?.fields ?? [] };
}

/**
 * Call a Cloud Function by name. Returns [run, { pending, error, reset }]; run resolves to the `data` payload or null on error.
 * @param {string} name
 */
export function useCall(name) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(async (data) => {
    setPending(true);
    setError(null);
    try {
      const res = await httpsCallable(functions, name)(data);
      return res.data.data;
    } catch (e) {
      setError(toAppError(e));
      return null;
    } finally {
      setPending(false);
    }
  }, [name]);
  return [run, { pending, error, reset: () => setError(null) }];
}
