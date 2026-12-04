// Pure (no-JSX) source of truth for the talent-pool CSV column picker.
// Kept separate from ExportColumnsModal.jsx so the component file only
// exports a component (React Fast Refresh requirement) and so the keys
// can be imported by tests without pulling in the component.

/**
 * EXPORT_COLUMNS is the canonical export-column menu. `key` must match
 * the keys the backend handler whitelists (talentPoolColumns in
 * judge_talent_pool_csv_handler.go); `group` only drives visual
 * grouping in the modal. Array order is the export order the BE keeps.
 *
 * @typedef {{ key: string, label: string, group: string }} ExportColumn
 * @type {ReadonlyArray<ExportColumn>}
 */
export const EXPORT_COLUMNS = [
    { key: 'rank', label: 'Rank', group: 'Judgment' },
    { key: 'userId', label: 'User ID', group: 'Identity' },
    { key: 'displayName', label: 'Name', group: 'Identity' },
    { key: 'designation', label: 'Designation', group: 'Identity' },
    { key: 'email', label: 'Email', group: 'Contact' },
    { key: 'phone', label: 'Phone', group: 'Contact' },
    { key: 'linkedinUrl', label: 'LinkedIn', group: 'Contact' },
    { key: 'githubUrl', label: 'GitHub', group: 'Contact' },
    { key: 'city', label: 'City', group: 'Location' },
    { key: 'state', label: 'State', group: 'Location' },
    { key: 'country', label: 'Country', group: 'Location' },
    { key: 'postalCode', label: 'Postal code', group: 'Location' },
    { key: 'timezone', label: 'Timezone', group: 'Location' },
    { key: 'skills', label: 'Skills', group: 'Profile' },
    { key: 'resumeUrl', label: 'Resume URL', group: 'Profile' },
    { key: 'score', label: 'Score', group: 'Judgment' },
    { key: 'verdict', label: 'Verdict', group: 'Judgment' },
    { key: 'judgedAt', label: 'Judged at', group: 'Judgment' },
];

// Display order of the column groups in the modal.
export const GROUP_ORDER = ['Identity', 'Contact', 'Location', 'Profile', 'Judgment'];

export const ALL_KEYS = EXPORT_COLUMNS.map((c) => c.key);
const VALID_KEYS = new Set(ALL_KEYS);

export const EXPORT_COLUMNS_STORAGE_KEY = 'judge.exportColumns.v1';

// Persist in sessionStorage (not localStorage) to mirror the rest of
// the admin area, which keeps its key + state there — the preference
// lives as long as the recruiter's tab does.
const storage = typeof sessionStorage !== 'undefined' ? sessionStorage : null;

/**
 * Read the persisted column selection, defaulting to "everything" the
 * first time (and whenever storage is empty or corrupt). Unknown keys
 * are dropped so a stale stored value from an older column set can't
 * smuggle a bogus column into the request.
 *
 * @returns {string[]}
 */
export function loadStoredSelection() {
    try {
        const raw = storage?.getItem(EXPORT_COLUMNS_STORAGE_KEY);
        if (!raw) return ALL_KEYS;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return ALL_KEYS;
        const filtered = parsed.filter((k) => VALID_KEYS.has(k));
        return filtered.length > 0 ? filtered : ALL_KEYS;
    } catch {
        return ALL_KEYS;
    }
}

/**
 * Persist the recruiter's column selection. Best-effort — a storage
 * failure (private mode, quota) must never block the export.
 *
 * @param {string[]} keys
 */
export function persistSelection(keys) {
    try {
        storage?.setItem(EXPORT_COLUMNS_STORAGE_KEY, JSON.stringify(keys));
    } catch {
        // ignore — persistence is a convenience, not a requirement
    }
}
