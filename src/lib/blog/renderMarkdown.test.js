import { describe, it, expect } from 'vitest';
import { renderMarkdown } from './renderMarkdown';

describe('renderMarkdown', () => {
  it('renders headings and emphasis to HTML', () => {
    const html = renderMarkdown('## Hello\n\nsome **bold** text');
    expect(html).toContain('<h2');
    expect(html).toContain('Hello');
    expect(html).toMatch(/<strong>bold<\/strong>/);
  });

  it('strips script tags and event handlers (XSS safety)', () => {
    const html = renderMarkdown('ok\n\n<script>alert(1)</script><img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html.toLowerCase()).not.toContain('onerror');
  });

  it('returns empty string for empty or blank input', () => {
    expect(renderMarkdown('')).toBe('');
    expect(renderMarkdown('   \n  ')).toBe('');
    expect(renderMarkdown(null)).toBe('');
  });

  it('renders images and links', () => {
    const html = renderMarkdown('![alt](https://x.com/a.png)\n\n[link](https://x.com)');
    expect(html).toContain('<img');
    expect(html).toContain('src="https://x.com/a.png"');
    expect(html).toContain('href="https://x.com"');
  });
});
