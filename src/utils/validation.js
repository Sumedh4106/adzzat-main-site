/**
 * Validates an email address with a simplified RFC 5322 pattern.
 * Matches the backend validateEmail logic (requires @ with text before and . after @).
 * @param {string} email
 * @returns {boolean}
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    return EMAIL_RE.test(email.trim());
}

/**
 * Maximum resume file size in bytes (10 MB — matches backend ParseMultipartForm limit).
 */
export const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_RESUME_SIZE_MB = 10;

/**
 * Validates a resume file for type and size.
 * @param {File|null|undefined} file
 * @returns {{ valid: boolean, error: string|null }}
 */
export function validateResumeFile(file) {
    if (!file) {
        return { valid: false, error: 'Please select a file.' };
    }
    if (file.type !== 'application/pdf') {
        return { valid: false, error: 'Only PDF files are allowed.' };
    }
    if (file.size > MAX_RESUME_SIZE_BYTES) {
        return { valid: false, error: `File size must be under ${MAX_RESUME_SIZE_MB} MB.` };
    }
    return { valid: true, error: null };
}
