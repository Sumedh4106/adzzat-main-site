import { describe, it, expect } from 'vitest';
import { sanitizeBlogHtml } from './sanitizeBlogHtml';

describe('sanitizeBlogHtml', () => {
  it('returns empty string for non-string input', () => {
    expect(sanitizeBlogHtml(null)).toBe('');
    expect(sanitizeBlogHtml(undefined)).toBe('');
  });

  it('keeps blog-rich markup: images, figures, headings, code, tables', () => {
    const html = sanitizeBlogHtml(
      '<figure><img src="/uploads/x.png" alt="diagram" loading="lazy" /><figcaption>Cap</figcaption></figure>' +
      '<h2 id="s">Section</h2><pre><code class="language-js">const x=1</code></pre>' +
      '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>'
    );
    expect(html).toContain('<img');
    expect(html).toContain('src="/uploads/x.png"');
    expect(html).toContain('<figure>');
    expect(html).toContain('<figcaption>');
    expect(html).toContain('class="language-js"');
    expect(html).toContain('<table>');
  });

  it('strips scripts, event handlers, and javascript: URLs', () => {
    const out = sanitizeBlogHtml(
      '<p onclick="evil()">hi</p><script>steal()</script><a href="javascript:alert(1)">x</a>'
    );
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toMatch(/onclick/i);
    expect(out).not.toMatch(/javascript:/i);
    expect(out).toContain('hi');
  });

  it('forces rel="noopener noreferrer" on target=_blank links', () => {
    const out = sanitizeBlogHtml('<a href="https://example.com" target="_blank">x</a>');
    expect(out).toContain('target="_blank"');
    expect(out).toMatch(/rel="[^"]*noopener[^"]*noreferrer[^"]*"|rel="noopener noreferrer"/);
  });
});
