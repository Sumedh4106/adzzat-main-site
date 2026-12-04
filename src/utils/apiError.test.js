import { describe, it, expect } from 'vitest';
import { getApiErrorMessage, MAX_SURFACED_ERROR_LENGTH } from './apiError';

// Mirrors the real axios rejection shape produced by src/api/client.js:
// 4xx responses reject with `err.response.data = { error: "..." }`; network
// failures reject with no `err.response` and a `code` of ERR_NETWORK /
// ECONNABORTED. See the backend `writeJSONError` helper, which always emits
// `{"error": "<message>"}`.
const NETWORK_MSG = 'Could not reach the server. Please check your connection and try again.';
const DEFAULT_FALLBACK = 'Something went wrong. Please try again.';

function axiosError({ status, data, code }) {
  const err = new Error(`Request failed with status code ${status ?? ''}`.trim());
  if (status !== undefined || data !== undefined) {
    err.response = { status, data };
  }
  if (code) err.code = code;
  return err;
}

describe('getApiErrorMessage', () => {
  // --- surfaces backend messages ONLY for actionable client statuses ---

  it('returns the backend {error} message for a 400 (the real bug: skills save blocked by phone validation)', () => {
    const err = axiosError({
      status: 400,
      data: { error: 'phoneNumber is required and must contain at least 10 digits' },
    });
    expect(getApiErrorMessage(err)).toBe(
      'phoneNumber is required and must contain at least 10 digits'
    );
  });

  it('prefers data.error over data.message when both exist', () => {
    const err = axiosError({ status: 400, data: { error: 'real reason', message: 'other' } });
    expect(getApiErrorMessage(err)).toBe('real reason');
  });

  it('falls back to data.message when data.error is absent (409)', () => {
    const err = axiosError({ status: 409, data: { message: 'already registered' } });
    expect(getApiErrorMessage(err)).toBe('already registered');
  });

  it('surfaces messages for 422 and 429 (actionable client statuses)', () => {
    expect(getApiErrorMessage(axiosError({ status: 422, data: { error: 'invalid field' } }))).toBe('invalid field');
    expect(getApiErrorMessage(axiosError({ status: 429, data: { error: 'Too many requests, slow down.' } }))).toBe('Too many requests, slow down.');
  });

  it('trims surrounding whitespace from the backend message', () => {
    const err = axiosError({ status: 400, data: { error: '  linkedinUrl is required  ' } });
    expect(getApiErrorMessage(err)).toBe('linkedinUrl is required');
  });

  it('ignores a blank/whitespace-only backend error and uses the fallback', () => {
    const err = axiosError({ status: 400, data: { error: '   ' } });
    expect(getApiErrorMessage(err, 'Could not save skills.')).toBe('Could not save skills.');
  });

  // --- SECURITY: never leak internals for 5xx / non-actionable / unexpected bodies ---

  it('does NOT surface a 5xx body — could be a stack trace / SQL / storage detail (uses fallback)', () => {
    const err = axiosError({
      status: 500,
      data: { error: 'pq: duplicate key value violates unique constraint "users_pkey"\n\tat db.go:142' },
    });
    const msg = getApiErrorMessage(err, 'Could not save.');
    expect(msg).toBe('Could not save.');
    expect(msg).not.toContain('pq:');
    expect(msg).not.toContain('db.go');
  });

  it('does NOT surface a plain-string response body (likely an HTML/proxy error page) — uses fallback', () => {
    const err = axiosError({ status: 503, data: '<html><body>502 Bad Gateway</body></html>' });
    expect(getApiErrorMessage(err, 'Could not save.')).toBe('Could not save.');
  });

  it('does NOT surface messages for non-actionable statuses like 403', () => {
    const err = axiosError({ status: 403, data: { error: 'forbidden: internal policy X denied' } });
    expect(getApiErrorMessage(err, 'Could not save.')).toBe('Could not save.');
  });

  it('never leaks axios\'s own "Request failed with status code N" message', () => {
    const err = axiosError({ status: 500, data: {} });
    const msg = getApiErrorMessage(err, 'Could not save.');
    expect(msg).toBe('Could not save.');
    expect(msg).not.toContain('status code');
  });

  it('caps an over-long backend message to MAX_SURFACED_ERROR_LENGTH', () => {
    const long = 'x'.repeat(MAX_SURFACED_ERROR_LENGTH + 200);
    const err = axiosError({ status: 400, data: { error: long } });
    const msg = getApiErrorMessage(err);
    expect(msg.length).toBeLessThanOrEqual(MAX_SURFACED_ERROR_LENGTH + 1); // +1 for the ellipsis
    expect(msg.endsWith('…')).toBe(true);
  });

  // --- network / timeout ---

  it('shows a friendly connectivity message for a network error (no response)', () => {
    const err = axiosError({ code: 'ERR_NETWORK' });
    expect(getApiErrorMessage(err)).toBe(NETWORK_MSG);
  });

  it('shows the connectivity message for a timeout (ECONNABORTED, no response)', () => {
    const err = axiosError({ code: 'ECONNABORTED' });
    expect(getApiErrorMessage(err)).toBe(NETWORK_MSG);
  });

  // --- fallbacks ---

  it('respects a custom fallback', () => {
    const err = axiosError({ status: 500, data: {} });
    expect(getApiErrorMessage(err, 'Could not save skills.')).toBe('Could not save skills.');
  });

  it('returns the default fallback for null/undefined', () => {
    expect(getApiErrorMessage(null)).toBe(DEFAULT_FALLBACK);
    expect(getApiErrorMessage(undefined)).toBe(DEFAULT_FALLBACK);
  });

  it('returns the fallback for a non-numeric/garbage value', () => {
    expect(getApiErrorMessage('boom', 'Could not save.')).toBe('Could not save.');
    expect(getApiErrorMessage({}, 'Could not save.')).toBe('Could not save.');
  });
});
