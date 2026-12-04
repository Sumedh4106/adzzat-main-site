/** Shared helpers for the blog index and post pages. */

export function formatDate(iso, style = 'long') {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', style === 'short'
    ? { year: 'numeric', month: 'short', day: 'numeric' }
    : { year: 'numeric', month: 'long', day: 'numeric' });
}

export const postDate = (post) => post?.publishedAt || post?.createdAt || '';

export const tagsOf = (post) => (Array.isArray(post?.tags) ? post.tags.filter(Boolean) : []);

export const topicOf = (post) => tagsOf(post)[0] || 'Notes';

export const authorOf = (post) => post?.authorName || 'Adzzat Team';

export const pad = (n) => String(n).padStart(2, '0');
