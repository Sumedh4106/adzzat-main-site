import DOMPurify from 'dompurify';

/**
 * Sanitize blog post HTML (BE goldmark → bluemonday output) before injecting
 * via dangerouslySetInnerHTML. Same defense-in-depth rationale as
 * sanitizeForumHtml, but with a slightly richer allowlist for long-form
 * articles: figures/captions for images, and code blocks that carry
 * syntax-highlighter classes.
 *
 * Blog bodies are admin-authored (X-Admin-Key), so the trust level is higher
 * than the forum's user content — but we still sanitize, because a stored XSS
 * on a public marketing page is exactly the kind of thing that must never ship.
 */
const BLOG_CONFIG = {
  ALLOWED_TAGS: [
    'p', 'br', 'hr',
    'strong', 'em', 'u', 's', 'del', 'mark', 'small', 'sub', 'sup', 'abbr', 'cite', 'q',
    'a', 'code', 'pre', 'kbd', 'samp', 'blockquote',
    'ul', 'ol', 'li',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
    'img', 'figure', 'figcaption',
    'div', 'span',
  ],
  ALLOWED_ATTR: [
    'href', 'title', 'rel',
    'src', 'alt', 'width', 'height', 'loading',
    'class', 'id',
    'colspan', 'rowspan',
  ],
  // target=_blank for external links (BE adds rel=nofollow noopener).
  ADD_ATTR: ['target'],
  ALLOW_UNKNOWN_PROTOCOLS: false,
  USE_PROFILES: { html: true },
};

// Force rel="noopener noreferrer" on any target=_blank anchor. The BE already
// adds it (bluemonday), but if a link ever reaches us with target and no rel,
// this closes the reverse-tabnabbing window regardless of source.
function forceSafeRel(node) {
  if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
    node.setAttribute('rel', 'noopener noreferrer');
  }
}

/**
 * @param {string} html
 * @returns {string}
 */
export function sanitizeBlogHtml(html) {
  if (!html || typeof html !== 'string') return '';
  DOMPurify.addHook('afterSanitizeAttributes', forceSafeRel);
  try {
    return DOMPurify.sanitize(html, BLOG_CONFIG);
  } finally {
    // removeHook pops only the hook we just added (synchronous scope).
    DOMPurify.removeHook('afterSanitizeAttributes');
  }
}
