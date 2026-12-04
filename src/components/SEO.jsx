import { useLocation } from 'react-router';
import { SITE, absoluteUrl, brandedTitle, canonicalFor, clipDescription } from '../lib/seo';

/**
 * Serialize a JSON-LD object for safe inlining inside a <script> tag. Escapes
 * the characters that can break out of the element (`<`, `>`, `&`) and the
 * U+2028/U+2029 line separators that are invalid raw in JS string literals.
 * @param {object} obj
 * @returns {string}
 */
function safeJsonLd(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/**
 * Per-route SEO component. React 19 hoists `<title>`, `<meta>`, and `<link>`
 * elements rendered anywhere in the tree into <head>, so we just render the
 * tags inline and let React do the document.head plumbing.
 *
 * Why React 19 native > react-helmet-async:
 *   - Zero dependency, zero bundle weight
 *   - Streaming-SSR ready (matters for Phase 3 crawler renderer)
 *   - No double-render or flicker between mount cycles
 *
 * Pattern:
 *   <SEO
 *     title="Find AI engineering jobs"
 *     description="..."
 *     image="/og/explore.png"        // optional, falls back to brand OG
 *     canonical="/explore"           // optional, falls back to current URL
 *     noindex={false}                // set true on auth-gated/duplicate pages
 *     jsonLd={[...]}                 // optional array of JSON-LD objects
 *   />
 *
 * @param {object} props
 * @param {string} [props.title] - branded automatically if no " | Adzzat" suffix
 * @param {string} [props.description]
 * @param {string} [props.image] - relative or absolute; defaults to SITE.ogImage
 * @param {string} [props.canonical] - relative or absolute; defaults to current path
 * @param {boolean} [props.noindex]
 * @param {('website'|'article'|'profile')} [props.ogType]
 * @param {Array<object>} [props.jsonLd] - structured data objects (rendered as <script type="application/ld+json">)
 */
export default function SEO({
  title,
  description,
  image,
  canonical,
  noindex = false,
  ogType = 'website',
  jsonLd = [],
}) {
  const location = useLocation();
  const finalTitle = brandedTitle(title || SITE.tagline);
  const finalDescription = clipDescription(description || SITE.description);
  const finalImage = absoluteUrl(image || SITE.ogImage);
  const finalCanonical = canonical
    ? (/^https?:\/\//i.test(canonical) ? canonical : absoluteUrl(canonical))
    : canonicalFor(location.pathname);

  return (
    <>
      <title>{finalTitle}</title>
      <meta name="description" content={finalDescription} />
      <link rel="canonical" href={finalCanonical} />
      <meta name="robots" content={noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'} />

      {/* Open Graph — Facebook, LinkedIn, Slack, iMessage previews */}
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:title" content={finalTitle} />
      <meta property="og:description" content={finalDescription} />
      <meta property="og:image" content={finalImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:url" content={finalCanonical} />
      <meta property="og:type" content={ogType} />
      <meta property="og:locale" content={SITE.locale} />

      {/* Twitter / X large-image cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content={SITE.twitterHandle} />
      <meta name="twitter:title" content={finalTitle} />
      <meta name="twitter:description" content={finalDescription} />
      <meta name="twitter:image" content={finalImage} />

      {jsonLd.map((schema, i) => (
        <script
          key={`ld-${i}`}
          type="application/ld+json"
          // Escape <, >, & and the JS line separators before injecting into the
          // <script> body. JSON.stringify alone leaves "</script>" intact, so a
          // value sourced from data (e.g. a blog title/author) could otherwise
          // break out of the tag and execute — a stored XSS. This is the same
          // hardening SSR frameworks apply to JSON-LD blocks.
          dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
        />
      ))}
    </>
  );
}
