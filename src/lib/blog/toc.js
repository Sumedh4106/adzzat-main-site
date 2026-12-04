/**
 * Extract a table of contents from rendered blog HTML. The backend renders
 * markdown with goldmark's AutoHeadingID, so h2/h3 elements carry stable `id`
 * attributes we can anchor-link to. Only h2 and h3 are surfaced — deeper levels
 * make the rail noisy, h1 is the post title (rendered separately).
 *
 * @param {string} html - sanitized blog body HTML
 * @returns {Array<{ id: string, text: string, level: number }>}
 */
export function extractToc(html) {
  if (!html || typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  doc.querySelectorAll('h2[id], h3[id]').forEach((h) => {
    const text = (h.textContent || '').trim();
    if (h.id && text) {
      out.push({ id: h.id, text, level: Number(h.tagName[1]) });
    }
  });
  return out;
}
