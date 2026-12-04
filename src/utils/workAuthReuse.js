/**
 * Reusable work-authorization helpers.
 *
 * Rationale: asking the same work-authorization questions on every job
 * application is friction. We reuse the most recent application's work
 * authorization to prefill the form, while always forcing the user to
 * re-sign and re-confirm legal acknowledgments for the current application
 * (compliance requirement).
 */

const SIGNATURE_FIELDS = ['signatureName', 'signatureDate'];
const LEGAL_ACK_FIELDS = ['legalAuthConfirmed', 'agreeToRemain'];

function parseWorkAuth(raw) {
    if (raw == null) return null;
    if (typeof raw === 'object') return raw;
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch {
            return null;
        }
    }
    return null;
}

function appTimestamp(app) {
    const raw = app?.created_at ?? app?.createdAt ?? 0;
    const t = new Date(raw).getTime();
    return Number.isFinite(t) ? t : 0;
}

/**
 * Extract the most recent application's work authorization, with signature
 * and legal acknowledgment fields stripped.
 *
 * @param {Array<object>|null|undefined} applications
 * @returns {object|null}
 */
export function extractLatestWorkAuth(applications) {
    if (!Array.isArray(applications) || applications.length === 0) return null;

    const withAuth = applications.filter((a) => a && a.work_auth != null);
    if (withAuth.length === 0) return null;

    const sorted = [...withAuth].sort((a, b) => appTimestamp(b) - appTimestamp(a));
    const latest = sorted[0];
    const parsed = parseWorkAuth(latest.work_auth);
    if (!parsed) return null;

    const stripped = { ...parsed };
    for (const f of SIGNATURE_FIELDS) delete stripped[f];
    for (const f of LEGAL_ACK_FIELDS) stripped[f] = false;
    return stripped;
}

/**
 * Merge reused work authorization over the initial form state. Signature
 * fields always come from `initial` (fresh for every application).
 *
 * Legal acknowledgments behavior depends on `preserveLegalAcks`:
 *   - false (default, legacy): forced to false. Used when reusing data
 *     from a previous application — the user must re-tick on every
 *     application under the old per-application legal model.
 *   - true: preserved from `reused`. Used when rehydrating from the
 *     persistent work-auth profile, where the user has already given
 *     one-time consent (legalAuthConfirmed + agreeToRemain are required
 *     fields on the profile — see BE work_auth_validation.go).
 *
 * @param {object} initial
 * @param {object|null} reused
 * @param {{preserveLegalAcks?: boolean}} [options]
 * @returns {object}
 */
export function mergeReusedWorkAuth(initial, reused, options = {}) {
    if (!reused || typeof reused !== 'object') return { ...initial };

    const merged = { ...initial, ...reused };
    for (const f of SIGNATURE_FIELDS) merged[f] = initial[f];
    if (!options.preserveLegalAcks) {
        for (const f of LEGAL_ACK_FIELDS) merged[f] = false;
    }
    return merged;
}
