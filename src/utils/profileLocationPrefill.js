/**
 * Prefill helpers for the rich profile fields populated by the BE resume
 * parser (Phase 1). When a user uploads a resume, the backend writes
 * canonical location data to user.location — we use that to prefill the
 * Work Authorization step on the user's first job application.
 *
 * This complements workAuthReuse.js (Phase 3) which reuses from the user's
 * most recent *application*. If the user has no prior applications yet,
 * profile.location is the next-best source.
 */

const WORK_AUTH_FIELDS = ['country', 'state', 'city', 'postalCode'];

function cleanString(v) {
    if (typeof v !== 'string') return null;
    const t = v.trim();
    return t.length > 0 ? t : null;
}

/**
 * Project a `profile.location` object onto the WorkAuth-shaped subset of
 * fields (country, state, city, postalCode). Returns null if no field
 * contributes a non-empty string, or if types are invalid.
 *
 * @param {object|null|undefined} location
 * @returns {{country?:string, state?:string, city?:string, postalCode?:string}|null}
 */
export function mapProfileLocationToWorkAuth(location) {
    if (!location || typeof location !== 'object') return null;

    const out = {};
    let hasAny = false;
    let sawBadType = false;

    for (const field of WORK_AUTH_FIELDS) {
        const raw = location[field];
        if (raw === undefined || raw === null || raw === '') continue;
        if (typeof raw !== 'string') {
            sawBadType = true;
            continue;
        }
        const cleaned = cleanString(raw);
        if (cleaned) {
            out[field] = cleaned;
            hasAny = true;
        }
    }

    // If we saw any non-string type and no usable field, reject the whole
    // object — we don't trust a partially-corrupt payload.
    if (sawBadType && !hasAny) return null;
    if (!hasAny) return null;
    return out;
}
