/**
 * HTTP statuses whose response body is a safe, actionable message to show the
 * user verbatim. These are the client-error statuses our backend uses to report
 * things the user can fix (validation, conflicts, rate limits).
 *
 * Anything else — especially 5xx — may carry raw exception text, stack traces,
 * SQL/storage details, or HTML error pages from an upstream proxy, so we NEVER
 * surface those bodies; the caller's generic fallback is shown instead.
 */
const SURFACEABLE_STATUSES = new Set([400, 409, 422, 429]);

/**
 * Upper bound on the length of a backend message we'll render, as defense in
 * depth against an unexpectedly large body slipping through the status gate.
 */
export const MAX_SURFACED_ERROR_LENGTH = 300;

/**
 * getApiErrorMessage — extract a user-facing message from a rejected axios
 * error (or any thrown value) so UI banners can show something meaningful
 * instead of a generic "Failed to save."
 *
 * Behavior:
 *   1. Server responded with an actionable client status (400/409/422/429) and
 *      a structured `{ error }` / `{ message }` body → return it (trimmed,
 *      length-capped).
 *   2. Any other server response (5xx, 401/403, plain-string/HTML body, empty
 *      body, ...) → the caller's `fallback`. We do NOT surface these, to avoid
 *      leaking backend internals into the UI.
 *   3. No response at all (network failure / timeout) → a friendly connectivity
 *      message.
 *   4. Otherwise → `fallback`.
 *
 * It never surfaces axios's own `err.message`
 * (e.g. "Request failed with status code 400"), which is noise to users.
 *
 * @param {unknown} err - The rejected error (axios error, Error, or anything).
 * @param {string} [fallback] - Message to show when nothing better is available.
 * @returns {string}
 */
export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err || typeof err !== 'object') return fallback;

  const response = err.response;

  if (response) {
    // Only trust structured JSON bodies from known actionable client statuses.
    // Plain-string bodies (often HTML/proxy pages) and non-listed statuses fall
    // through to the generic fallback.
    const data = response.data;
    if (SURFACEABLE_STATUSES.has(response.status) && data && typeof data === 'object') {
      const candidate = data.error || data.message;
      if (typeof candidate === 'string' && candidate.trim()) {
        return capLength(candidate.trim());
      }
    }
    // Server responded but the body isn't safe to surface — never leak internals
    // or axios's "Request failed with status code N".
    return fallback;
  }

  // No response at all → network failure or timeout.
  if (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED') {
    return 'Could not reach the server. Please check your connection and try again.';
  }

  return fallback;
}

function capLength(msg) {
  if (msg.length <= MAX_SURFACED_ERROR_LENGTH) return msg;
  return msg.slice(0, MAX_SURFACED_ERROR_LENGTH).trimEnd() + '…';
}
