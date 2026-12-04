import DOMPurify from 'dompurify';

/**
 * Sanitize HTML produced by the BE forum pipeline (goldmark →
 * bluemonday) before injecting via dangerouslySetInnerHTML.
 *
 * Defense-in-depth rationale:
 *   The BE already runs bluemonday's UGC policy on every body_html.
 *   This function is the second layer — if a future bluemonday CVE,
 *   a goldmark extension change, or a misconfigured deploy ever
 *   lets unsafe HTML through, DOMPurify still strips it before the
 *   browser parses it. Cost: ~20 KB gzipped for the entire bundle,
 *   one-time at module init. Risk avoided: stored XSS across every
 *   forum thread and reply, which would be the worst-case
 *   self-inflicted brand wound on a community feature.
 *
 * Allowed tags/attrs match what goldmark + bluemonday's UGCPolicy
 * are expected to emit — basic block/inline markup, code blocks
 * with syntax-highlighter classes, links with rel/target, images
 * (footnotes inline tiny references). target=_blank is preserved
 * so external links still open new tabs; bluemonday already added
 * rel=nofollow noopener.
 */
const DEFAULT_CONFIG = {
    ALLOWED_TAGS: [
        'p', 'br', 'hr',
        'strong', 'em', 'u', 's', 'del', 'mark', 'small', 'sub', 'sup',
        'a', 'code', 'pre', 'kbd', 'samp', 'blockquote',
        'ul', 'ol', 'li',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'table', 'thead', 'tbody', 'tr', 'th', 'td',
        'img',
        'div', 'span',
    ],
    ALLOWED_ATTR: [
        'href', 'title', 'rel',
        'src', 'alt', 'width', 'height',
        'class', 'id',
        'colspan', 'rowspan',
    ],
    // ADD_ATTR allows attributes that DOMPurify blocks by default.
    // `target` is stripped from <a> by default because target=_blank
    // without rel=noopener enables tabnabbing — the BE bluemonday
    // policy already attaches rel=nofollow noopener to every external
    // link, so re-allowing target here is safe.
    ADD_ATTR: ['target'],
    // Strip data:, javascript:, vbscript:, etc. Default safe list
    // covers http(s) and mailto.
    ALLOW_UNKNOWN_PROTOCOLS: false,
    USE_PROFILES: { html: true },
};

/**
 * @param {string} html - body_html from the BE
 * @returns {string} XSS-safe HTML ready for dangerouslySetInnerHTML
 */
export function sanitizeForumHtml(html) {
    if (!html || typeof html !== 'string') return '';
    return DOMPurify.sanitize(html, DEFAULT_CONFIG);
}
