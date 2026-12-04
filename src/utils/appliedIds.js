// Session-scoped cache of jobIds the current user has already applied to.
// Written by:
//   - Explore page after it hydrates via GET /api/v1/user/applications
//   - Apply page immediately after a successful submit
// Read by:
//   - JobDetails page (falls back to this when no authed fetch is in flight)

export const APPLIED_IDS_KEY = 'adzzat_applied_ids';

function coerceId(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim();
    return s === '' ? null : s;
}

export function loadAppliedIds() {
    try {
        const raw = sessionStorage.getItem(APPLIED_IDS_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return new Set();
        const set = new Set();
        for (const v of parsed) {
            const id = coerceId(v);
            if (id) set.add(id);
        }
        return set;
    } catch {
        return new Set();
    }
}

export function saveAppliedIds(ids) {
    const normalized = new Set();
    for (const v of ids ?? []) {
        const id = coerceId(v);
        if (id) normalized.add(id);
    }
    try {
        sessionStorage.setItem(APPLIED_IDS_KEY, JSON.stringify([...normalized]));
    } catch {
        // sessionStorage can throw in private/locked-down contexts — silently
        // degrade to in-memory-only behavior.
    }
}

export function addAppliedId(jobId) {
    const id = coerceId(jobId);
    if (!id) return loadAppliedIds();
    const current = loadAppliedIds();
    current.add(id);
    saveAppliedIds(current);
    return current;
}
