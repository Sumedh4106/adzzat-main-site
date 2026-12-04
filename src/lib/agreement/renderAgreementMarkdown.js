import DOMPurify from 'dompurify';
import { marked } from 'marked';

// Markdown → HTML for per-job signed agreements (NDA / contract). This
// is the text an applicant reads and then signs, so the allowlist is
// deliberately tighter than the blog's: legal prose only needs headings,
// emphasis, lists, links and tables. No div/span, no class/id/style —
// raw HTML in the source must not be able to position itself over the
// document (e.g. `<div class="fixed inset-0">`) and show the applicant
// something other than the stored markdown.
const AGREEMENT_CONFIG = {
    ALLOWED_TAGS: [
        'p', 'br', 'hr',
        'strong', 'em', 'u', 's', 'del', 'small', 'sub', 'sup', 'abbr', 'cite', 'q',
        'a', 'code', 'pre', 'blockquote',
        'ul', 'ol', 'li',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    ],
    ALLOWED_ATTR: ['href', 'title', 'rel', 'colspan', 'rowspan', 'start'],
    ADD_ATTR: ['target'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
};

function forceSafeRel(node) {
    if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
        node.setAttribute('rel', 'noopener noreferrer');
    }
}

/**
 * @param {string} html
 * @returns {string}
 */
export function sanitizeAgreementHtml(html) {
    if (!html || typeof html !== 'string') return '';
    DOMPurify.addHook('afterSanitizeAttributes', forceSafeRel);
    try {
        return DOMPurify.sanitize(html, AGREEMENT_CONFIG);
    } finally {
        DOMPurify.removeHook('afterSanitizeAttributes');
    }
}

/**
 * Render agreement markdown to sanitized HTML.
 * @param {string} md
 * @returns {string} empty string for blank input
 */
export function renderAgreementMarkdown(md) {
    if (!md || !String(md).trim()) return '';
    const html = marked.parse(String(md), { async: false, gfm: true, breaks: true });
    return sanitizeAgreementHtml(html);
}
