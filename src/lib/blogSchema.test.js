import { describe, it, expect } from 'vitest';
import { buildBlogPostSchema, buildBlogBreadcrumbSchema } from './blogSchema';

const post = {
  id: 12,
  slug: 'fine-tuning-llms',
  title: 'Fine-tuning LLMs',
  summary: 'A practical guide.',
  authorName: 'Ada Lovelace',
  coverImageUrl: '/uploads/cover.png',
  tags: ['ai', 'llms'],
  publishedAt: '2026-06-01T10:00:00Z',
  updatedAt: '2026-06-02T10:00:00Z',
};

describe('buildBlogPostSchema', () => {
  it('returns null when required fields are missing', () => {
    expect(buildBlogPostSchema(null)).toBeNull();
    expect(buildBlogPostSchema({ ...post, title: '' })).toBeNull();
    expect(buildBlogPostSchema({ ...post, publishedAt: null })).toBeNull();
  });

  it('builds a BlogPosting with the expected fields', () => {
    const s = buildBlogPostSchema(post);
    expect(s['@type']).toBe('BlogPosting');
    expect(s.headline).toBe('Fine-tuning LLMs');
    expect(s.datePublished).toBe('2026-06-01T10:00:00Z');
    expect(s.dateModified).toBe('2026-06-02T10:00:00Z');
    expect(s.author).toMatchObject({ '@type': 'Person', name: 'Ada Lovelace' });
    expect(s.publisher).toMatchObject({ '@type': 'Organization', name: 'Adzzat' });
    expect(s.mainEntityOfPage).toContain('/blogs/fine-tuning-llms');
    expect(s.image).toContain('/uploads/cover.png');
    expect(s.keywords).toBe('ai, llms');
  });

  it('falls back to publishedAt for dateModified and omits image when no cover', () => {
    const s = buildBlogPostSchema({ ...post, updatedAt: undefined, coverImageUrl: undefined });
    expect(s.dateModified).toBe(post.publishedAt);
    expect(s.image).toBeUndefined();
  });
});

describe('buildBlogBreadcrumbSchema', () => {
  it('builds Home → Blog → post crumbs', () => {
    const b = buildBlogBreadcrumbSchema(post);
    expect(b['@type']).toBe('BreadcrumbList');
    expect(b.itemListElement).toHaveLength(3);
    expect(b.itemListElement[1].name).toBe('Blog');
    expect(b.itemListElement[2].name).toBe('Fine-tuning LLMs');
    expect(b.itemListElement[2].item).toContain('/blogs/fine-tuning-llms');
  });
});
