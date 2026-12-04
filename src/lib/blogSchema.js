import { absoluteUrl, SITE } from './seo';

/**
 * Schema.org JSON-LD for blog pages. Mirrors src/lib/forumSchema.js so Google
 * can render rich results (BlogPosting + breadcrumb) for each post.
 */

function blogUrl(post) {
  return absoluteUrl(`/blogs/${post.slug}`);
}

/**
 * BlogPosting structured data for a single post. Returns null if the post is
 * missing the fields Google requires (title, slug, publish date).
 * @param {object} post
 * @returns {object|null}
 */
export function buildBlogPostSchema(post) {
  if (!post || !post.slug || !post.title || !post.publishedAt) return null;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: blogUrl(post),
    headline: String(post.title).slice(0, 110),
    description: post.summary || undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: { '@type': 'Person', name: post.authorName || 'Adzzat Team' },
    publisher: {
      '@type': 'Organization',
      name: SITE.name,
      logo: { '@type': 'ImageObject', url: absoluteUrl(SITE.logo) },
    },
  };

  if (post.coverImageUrl) schema.image = absoluteUrl(post.coverImageUrl);
  if (Array.isArray(post.tags) && post.tags.length) schema.keywords = post.tags.join(', ');

  return schema;
}

/**
 * Breadcrumb: Home → Blog → <post title>.
 * @param {object} post
 * @returns {object}
 */
export function buildBlogBreadcrumbSchema(post) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: absoluteUrl('/blogs') },
      { '@type': 'ListItem', position: 3, name: post.title, item: blogUrl(post) },
    ],
  };
}
