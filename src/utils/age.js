/**
 * Age helpers for the Work Authorization step.
 *
 * DOB is stored as a YYYY-MM-DD string (the DatePicker component's
 * canonical format). We compute age against the local date so that a
 * user who turns 18 today is accepted.
 */

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseDOB(input) {
    if (typeof input !== 'string' || !YMD_RE.test(input)) return null;
    const [y, m, d] = input.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    // Reject impossible dates (e.g. 2024-02-31 rolls over to March).
    if (
        date.getFullYear() !== y ||
        date.getMonth() !== m - 1 ||
        date.getDate() !== d
    ) {
        return null;
    }
    // Reject future dates.
    if (date.getTime() > Date.now()) return null;
    return date;
}

/**
 * Whole years between the given DOB and today, or null if DOB is
 * missing / malformed / in the future.
 *
 * @param {string|null|undefined} dob YYYY-MM-DD
 * @returns {number|null}
 */
export function yearsOld(dob) {
    const date = parseDOB(dob);
    if (!date) return null;
    const today = new Date();
    let age = today.getFullYear() - date.getFullYear();
    const hasHadBirthday =
        today.getMonth() > date.getMonth() ||
        (today.getMonth() === date.getMonth() && today.getDate() >= date.getDate());
    if (!hasHadBirthday) age -= 1;
    return age;
}

/**
 * Convenience predicate: user must be at least 18 on today's date.
 * @param {string|null|undefined} dob
 * @returns {boolean}
 */
export function isAtLeast18(dob) {
    const age = yearsOld(dob);
    return age !== null && age >= 18;
}
