import { marked } from 'marked';
import { sanitizeBlogHtml } from '../sanitizeBlogHtml';

// Client-side markdown → sanitized HTML, used only for the blog editor's live
// preview. The canonical rendering happens on the backend (goldmark +
// bluemonday); this is a best-effort representation so authors see roughly what
// they'll get. GFM + hard line breaks mirror the BE's WithHardWraps() so a
// single newline becomes <br>. Signed agreements use the stricter
// lib/agreement/renderAgreementMarkdown instead — do not widen this for them.
marked.setOptions({ gfm: true, breaks: true });

/**
 * Render a markdown string to sanitized HTML for preview.
 * @param {string} md
 * @returns {string} XSS-safe HTML (empty string for empty/blank input)
 */
export function renderMarkdown(md) {
  if (!md || !String(md).trim()) return '';
  const html = marked.parse(String(md), { async: false });
  return sanitizeBlogHtml(html);
}
