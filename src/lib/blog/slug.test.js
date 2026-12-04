import { describe, it, expect } from 'vitest';
import { slugify, uniqueSlug, normalizeTagList } from './slug';

describe('normalizeTagList', () => {
  it('slugifies, lowercases, and hyphenates tags', () => {
    expect(normalizeTagList('AI, Data Quality, RLHF')).toEqual(['ai', 'data-quality', 'rlhf']);
  });

  it('drops too-short, too-long, and empty tags; de-dupes', () => {
    expect(normalizeTagList('a, ai, ai, , ' + 'x'.repeat(40))).toEqual(['ai']);
  });

  it('caps at the max (default 5)', () => {
    expect(normalizeTagList('t1, t2, t3, t4, t5, t6, t7')).toEqual(['t1', 't2', 't3', 't4', 't5']);
    expect(normalizeTagList('t1, t2, t3', 2)).toEqual(['t1', 't2']);
  });

  it('returns [] for empty/blank input', () => {
    expect(normalizeTagList('')).toEqual([]);
    expect(normalizeTagList(null)).toEqual([]);
  });
});

describe('slugify', () => {
  it('lowercases and hyphenates words', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });
  it('strips punctuation and collapses separators', () => {
    expect(slugify('  AI, ML & Data!!  ')).toBe('ai-ml-data');
    expect(slugify('Fine-tuning   LLMs (2026)')).toBe('fine-tuning-llms-2026');
  });
  it('trims leading/trailing hyphens', () => {
    expect(slugify('--Hello--')).toBe('hello');
    expect(slugify('### Heading ###')).toBe('heading');
  });
  it('falls back to "post" for empty/symbol-only input', () => {
    expect(slugify('')).toBe('post');
    expect(slugify('!!!')).toBe('post');
    expect(slugify(null)).toBe('post');
  });
  it('caps length at 80 chars without a trailing hyphen', () => {
    const s = slugify('a'.repeat(50) + ' ' + 'b'.repeat(50));
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith('-')).toBe(false);
  });
});

describe('uniqueSlug', () => {
  it('returns the base when unused', () => {
    expect(uniqueSlug('hello', [])).toBe('hello');
    expect(uniqueSlug('hello', ['other'])).toBe('hello');
  });
  it('appends an incrementing suffix on collision', () => {
    expect(uniqueSlug('hello', ['hello'])).toBe('hello-2');
    expect(uniqueSlug('hello', ['hello', 'hello-2'])).toBe('hello-3');
  });
  it('accepts a Set for existing slugs', () => {
    expect(uniqueSlug('hello', new Set(['hello']))).toBe('hello-2');
  });
});
