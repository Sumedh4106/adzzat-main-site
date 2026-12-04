/**
 * Parses errors from the auth flow into a UX-friendly shape so the
 * AuthCallback page can render the right action — not the generic
 * "Authentication failed" screen we used to ship.
 *
 * Categories:
 *   - 'provider_conflict' (HTTP 409 from /api/v1/user/check) →
 *     the email already has an account on a DIFFERENT provider.
 *     The BE message is actionable on its own; we mainly need to
 *     branch the UI so the user gets a "use the right method" CTA.
 *
 *   - 'rate_limited' (HTTP 429) → too many auth attempts. UI offers
 *     a "try again" with a sensible cooldown.
 *
 *   - 'network' (no response, ECONNABORTED, ERR_NETWORK) → BE
 *     unreachable. UI offers retry.
 *
 *   - 'cors' (axios "Network Error" without a response, no
 *     ECONNABORTED) → either CORS or a CSP issue. Distinct because
 *     the user-facing copy is different ("we couldn't reach the
 *     server" vs "your network may be blocking us").
 *
 *   - 'generic' (everything else) → fallback. Surfaces the BE
 *     error string when present, otherwise the axios message.
 *
 * Always returns a non-null object — never throws — so the caller
 * doesn't need to defensively branch.
 */

/**
 * @typedef {Object} ParsedAuthError
 * @property {('provider_conflict'|'rate_limited'|'network'|'cors'|'generic')} kind
 * @property {string} message - safe to render to users
 * @property {number} [status] - HTTP status when present
 * @property {boolean} [recoverable] - true when retry might work
 */

/**
 * @param {unknown} err - axios-style error (preferred), Error, or anything
 * @returns {ParsedAuthError}
 */
export function parseAuthError(err) {
    if (err == null) {
        return {
            kind: 'generic',
            message: 'An unexpected error occurred during sign-in.',
            recoverable: true,
        };
    }

    // Axios error shape: err.response.data.error / err.response.status
    // present on HTTP-level failures (server replied 4xx/5xx).
    const response = err && typeof err === 'object' ? err.response : null;
    if (response && typeof response === 'object') {
        const status = Number(response.status) || 0;
        const beMessage = readBackendError(response.data);

        if (status === 409) {
            return {
                kind: 'provider_conflict',
                status,
                message: beMessage ||
                    'An account already exists with this email under a different sign-in method. Please use the original method to sign in.',
                recoverable: true,
            };
        }
        if (status === 429) {
            return {
                kind: 'rate_limited',
                status,
                message: beMessage ||
                    'Too many sign-in attempts. Please wait a moment and try again.',
                recoverable: true,
            };
        }
        // Other 4xx/5xx — surface the BE message verbatim if it's
        // something useful, otherwise a generic explanation. Servers
        // sometimes echo internal stack traces; we trim/cap to keep
        // the dialog UX coherent.
        return {
            kind: 'generic',
            status,
            message: beMessage || (status >= 500
                ? 'Our servers are having trouble. Please try again in a moment.'
                : 'We couldn\'t complete sign-in. Please try again.'),
            recoverable: status >= 500 || status === 408,
        };
    }

    // No `response` — this is a transport-level failure. Distinguish
    // CORS (the browser blocked the response so axios sees no
    // headers) from connection failure.
    const code = err && typeof err === 'object' ? err.code : null;
    if (code === 'ECONNABORTED') {
        return {
            kind: 'network',
            message: 'The request timed out. Check your connection and try again.',
            recoverable: true,
        };
    }
    if (code === 'ERR_NETWORK' || (typeof err.message === 'string' && /network error/i.test(err.message))) {
        return {
            kind: 'cors',
            message: 'We couldn\'t reach the sign-in service. Please try again, or contact support if the problem persists.',
            recoverable: true,
        };
    }

    const fallback = (err && typeof err.message === 'string' && err.message)
        ? err.message
        : 'An unexpected error occurred during sign-in.';
    return { kind: 'generic', message: fallback, recoverable: true };
}

/**
 * Drill into a JSON error payload and pull a usable string. Tolerates
 * the half-dozen shapes the BE has historically produced:
 *   { error: "..." }       — current canonical shape
 *   { message: "..." }     — older endpoints
 *   { errors: [{...}] }    — validators
 *   "string"               — text/plain accidentally
 *
 * @param {unknown} data
 * @returns {string|null}
 */
function readBackendError(data) {
    if (data == null) return null;
    if (typeof data === 'string') return safeTrim(data);
    if (typeof data !== 'object') return null;
    if (typeof data.error === 'string') return safeTrim(data.error);
    if (typeof data.message === 'string') return safeTrim(data.message);
    if (Array.isArray(data.errors) && data.errors.length > 0) {
        const first = data.errors[0];
        if (typeof first === 'string') return safeTrim(first);
        if (first && typeof first.message === 'string') return safeTrim(first.message);
    }
    return null;
}

/**
 * Trim and cap to 500 chars. Auth errors that long are nearly always
 * a leaked stack trace from a misconfigured backend — we'd rather
 * truncate than render a wall of text in the dialog.
 *
 * @param {string} s
 * @returns {string|null}
 */
function safeTrim(s) {
    const t = (s || '').trim();
    if (!t) return null;
    return t.length > 500 ? `${t.slice(0, 497).trimEnd()}…` : t;
}
