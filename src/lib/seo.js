/**
 * Single source of truth for SEO defaults across the app.
 *
 * Why this file:
 * - Per-route SEO components (`<SEO />`) compose their props on top of these
 *   defaults so we don't duplicate brand strings or fall out of sync.
 * - The BE crawler-renderer (Phase 3) reads the same constants when it
 *   substitutes meta tags into index.html so client + server SEO match.
 *
 * Production origin comes from VITE_APP_URL at build time. We fall back to
 * window.location.origin only at runtime (canonicals built before mount may
 * be empty server-side, which is fine — the BE renderer overrides them).
 */

export const SITE = {
  name: 'Adzzat',
  legalName: 'Adzzat Inc.',
  // Tagline doubles as default meta description seed
  tagline: 'The premier platform for top-tier remote AI talent.',
  description:
    'Adzzat is the premier marketplace connecting world-class AI engineers, ML researchers, and data scientists with top remote roles at high-impact companies. Browse curated AI jobs and apply in minutes.',
  twitterHandle: '@adzzat',
  contactEmail: 'contact@adzzat.com',
  // Logo used in OG/Twitter cards + Organization schema
  logo: '/adzzat-logo-full.png',
  // 1200x630 social-card image (path under public/). Falls back to logo when
  // a per-page image isn't provided.
  ogImage: '/adzzat-logo-full.png',
  locale: 'en_US',
  // Social profiles for `Organization.sameAs` JSON-LD
  sameAs: [
    'https://www.linkedin.com/company/adzzat/',
    'https://www.instagram.com/adzzat/',
  ],
};

/**
 * Resolve the absolute origin (protocol + host) for canonical/OG URLs.
 * Order: VITE_APP_URL → window.location.origin → empty string. Empty is
 * acceptable on initial render — react re-renders with the right origin
 * once mounted, and the BE crawler renderer substitutes a known-good value.
 *
 * @returns {string}
 */
export function siteOrigin() {
  const fromEnv = (import.meta?.env?.VITE_APP_URL || '').trim();
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

/**
 * Build an absolute URL from a relative path. Pass an already-absolute URL
 * through untouched.
 *
 * @param {string} path - leading-slash path or full URL
 * @returns {string}
 */
export function absoluteUrl(path = '/') {
  if (!path) return siteOrigin();
  if (/^https?:\/\//i.test(path)) return path;
  const origin = siteOrigin();
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${origin}${p}`;
}

/**
 * Build the canonical URL for the current route. Strips query strings and
 * hashes — those almost always indicate UTM tracking or in-page anchors,
 * neither of which should fork canonical signals across crawlers.
 *
 * @param {string} pathname
 * @returns {string}
 */
export function canonicalFor(pathname) {
  const path = (pathname || '/').split('?')[0].split('#')[0];
  return absoluteUrl(path);
}

/**
 * Compose a `<title>` value with the brand suffix unless already branded.
 * Caps at 60 chars (Google truncation limit) to avoid the "..." cut-off.
 *
 * @param {string} title
 * @returns {string}
 */
export function brandedTitle(title) {
  const clean = (title || '').trim();
  if (!clean) return SITE.name;
  const suffix = ` | ${SITE.name}`;
  if (clean.toLowerCase().endsWith(SITE.name.toLowerCase())) return clean;
  const max = 60;
  const room = max - suffix.length;
  const head = clean.length > room ? `${clean.slice(0, room - 1).trimEnd()}…` : clean;
  return `${head}${suffix}`;
}

/**
 * Truncate a description to ~160 chars (Google snippet) without ending mid-word.
 *
 * @param {string} text
 * @returns {string}
 */
export function clipDescription(text) {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 160) return clean;
  const slice = clean.slice(0, 160);
  const lastSpace = slice.lastIndexOf(' ');
  return `${slice.slice(0, lastSpace > 120 ? lastSpace : 159).trimEnd()}…`;
}
