/**
 * Single source of truth for admin-side utilities. Anything used by 2+
 * admin pages goes here so we never duplicate (and drift on) helpers.
 */

// One key for ALL admin pages. Previously each page had its own
// (`adminKey`, `jobs_admin_key`, `ranker_admin_key`) which forced
// admins to log in 3 times. Migration is handled in
// readAdminKey() — older keys are picked up and rewritten.
export const ADMIN_KEY_STORAGE = 'adzzat_admin_key';

// Legacy keys that we still read on first load so existing sessions
// don't break. Order matters: the first non-empty one wins, then we
// rewrite into the canonical key.
const LEGACY_ADMIN_KEYS = ['adminKey', 'jobs_admin_key', 'ranker_admin_key'];

export function readAdminKey() {
    try {
        const canonical = sessionStorage.getItem(ADMIN_KEY_STORAGE);
        if (canonical) return canonical;
        for (const k of LEGACY_ADMIN_KEYS) {
            const v = sessionStorage.getItem(k);
            if (v) {
                sessionStorage.setItem(ADMIN_KEY_STORAGE, v);
                sessionStorage.removeItem(k);
                return v;
            }
        }
    } catch {
        // sessionStorage may be disabled; fall through.
    }
    return '';
}

export function writeAdminKey(key) {
    try {
        if (key) sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
        else clearAdminKey();
    } catch {
        // ignore
    }
}

export function clearAdminKey() {
    try {
        sessionStorage.removeItem(ADMIN_KEY_STORAGE);
        for (const k of LEGACY_ADMIN_KEYS) sessionStorage.removeItem(k);
    } catch {
        // ignore
    }
}

/**
 * formatAdminDate — every admin table renders dates the same way.
 * Defaults to "Mar 14, 2026"; pass `withTime` for "Mar 14, 2026, 03:42 PM".
 */
export function formatAdminDate(input, { withTime = false } = {}) {
    if (!input) return '—';
    let d;
    try {
        d = input instanceof Date ? input : new Date(input);
    } catch {
        return String(input);
    }
    if (Number.isNaN(d.getTime())) return String(input);
    const opts = { month: 'short', day: 'numeric', year: 'numeric' };
    if (withTime) {
        opts.hour = 'numeric';
        opts.minute = '2-digit';
    }
    return d.toLocaleDateString('en-US', opts);
}

/**
 * formatAdminError — pulls the most useful error string out of an axios
 * error / Error / unknown shape. Used wherever the admin UI renders an
 * error banner.
 */
export function formatAdminError(err, fallback = 'Something went wrong.') {
    if (!err) return fallback;
    return (
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        fallback
    );
}

/**
 * isUnauthorized — admin pages all share this 401-detection logic so
 * each page handles "session expired" the same way.
 */
export function isUnauthorized(err) {
    const status = err?.response?.status;
    return status === 401 || status === 403;
}
