/**
 * URL slug helpers for blog posts. The backend is the source of truth for
 * uniqueness, but the editor mirrors this logic so the admin sees the live
 * slug as they type the title.
 */

const MAX_SLUG_LEN = 80;

/**
 * Convert a title to a lowercase, hyphenated, URL-safe slug.
 * @param {string} title
 * @returns {string} e.g. "Fine-tuning LLMs (2026)" -> "fine-tuning-llms-2026"
 */
export function slugify(title) {
  const base = String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-') // non-alphanumerics -> hyphen
    .replace(/^-+|-+$/g, '');    // trim leading/trailing hyphens
  if (!base) return 'post';
  if (base.length <= MAX_SLUG_LEN) return base;
  return base.slice(0, MAX_SLUG_LEN).replace(/-+$/g, '');
}

/**
 * Return `base` if unused, else the first free `base-N` (N starting at 2).
 * @param {string} base - an already-slugified value
 * @param {string[]|Set<string>} existing
 * @returns {string}
 */
export function uniqueSlug(base, existing) {
  const taken = existing instanceof Set ? existing : new Set(existing || []);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/**
 * Normalize a comma-separated tag input into backend-valid slug tags. Mirrors
 * the backend's normalizeTags rules — lowercase slugs matching
 * ^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$ (2–32 chars), de-duped, capped at `max` —
 * so the editor never sends a tag the API would 400 on. A forgiving
 * "Data Quality" input becomes "data-quality".
 * @param {string} input - raw comma-separated text
 * @param {number} [max=5]
 * @returns {string[]}
 */
export function normalizeTagList(input, max = 5) {
  const seen = new Set();
  const out = [];
  for (const raw of String(input || '').split(',')) {
    const slug = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (slug.length < 2 || slug.length > 32) continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
    if (out.length >= max) break;
  }
  return out;
}
