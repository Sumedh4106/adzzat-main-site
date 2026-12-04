import { describe, it, expect } from 'vitest';
import { parseFrontmatter } from './frontmatter';

describe('parseFrontmatter', () => {
  it('returns empty data and the raw content when there is no frontmatter', () => {
    const raw = '# Just a heading\n\nbody text';
    expect(parseFrontmatter(raw)).toEqual({ data: {}, content: raw });
  });

  it('parses key: value pairs and trims the body', () => {
    const raw = '---\ntitle: Hello World\nsummary: A short summary\n---\n# Body\n\ntext';
    const { data, content } = parseFrontmatter(raw);
    expect(data.title).toBe('Hello World');
    expect(data.summary).toBe('A short summary');
    expect(content).toBe('# Body\n\ntext');
  });

  it('unwraps quoted strings (so commas/colons survive)', () => {
    const raw = '---\nsummary: "A, b: c"\ntitle: \'Quoted\'\n---\nbody';
    const { data } = parseFrontmatter(raw);
    expect(data.summary).toBe('A, b: c');
    expect(data.title).toBe('Quoted');
  });

  it('parses inline arrays and block lists for tags', () => {
    const inline = parseFrontmatter('---\ntags: [ai, ml, llms]\n---\nx').data.tags;
    expect(inline).toEqual(['ai', 'ml', 'llms']);

    const block = parseFrontmatter('---\ntags:\n  - ai\n  - ml\n---\nx').data.tags;
    expect(block).toEqual(['ai', 'ml']);
  });

  it('coerces booleans and numbers', () => {
    const { data } = parseFrontmatter('---\ndraft: true\nreadMins: 7\n---\nx');
    expect(data.draft).toBe(true);
    expect(data.readMins).toBe(7);
  });

  it('normalizes CRLF and tolerates an empty body', () => {
    const { data, content } = parseFrontmatter('---\r\ntitle: Hi\r\n---\r\n');
    expect(data.title).toBe('Hi');
    expect(content).toBe('');
  });

  it('handles a non-string input safely', () => {
    expect(parseFrontmatter(null)).toEqual({ data: {}, content: '' });
  });
});
