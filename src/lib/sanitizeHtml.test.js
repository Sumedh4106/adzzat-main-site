import { describe, it, expect } from 'vitest';
import { sanitizeForumHtml } from './sanitizeHtml';

describe('sanitizeForumHtml', () => {
    it('returns empty string for null/undefined/non-string input', () => {
        expect(sanitizeForumHtml(null)).toBe('');
        expect(sanitizeForumHtml(undefined)).toBe('');
        expect(sanitizeForumHtml(0)).toBe('');
    });

    it('preserves safe markup typical of goldmark output', () => {
        const html = '<p>Hello <strong>world</strong> with <code>inline code</code>.</p>';
        expect(sanitizeForumHtml(html)).toBe(html);
    });

    it('preserves links with rel/target intact', () => {
        const html = '<p><a href="https://example.com" rel="nofollow noopener" target="_blank">link</a></p>';
        const out = sanitizeForumHtml(html);
        expect(out).toContain('href="https://example.com"');
        expect(out).toContain('target="_blank"');
        expect(out).toContain('rel="nofollow noopener"');
    });

    it('strips raw <script> even if BE policy regressed', () => {
        const malicious = '<p>hi</p><script>alert(1)</script>';
        const out = sanitizeForumHtml(malicious);
        expect(out).toContain('<p>hi</p>');
        expect(out).not.toContain('<script');
        expect(out).not.toContain('alert(1)');
    });

    it('strips event handlers (onerror, onclick, ...)', () => {
        const malicious = '<img src="x" onerror="alert(1)">';
        const out = sanitizeForumHtml(malicious);
        expect(out).not.toContain('onerror');
        expect(out).not.toContain('alert');
    });

    it('strips javascript: and data: hrefs', () => {
        expect(sanitizeForumHtml('<a href="javascript:alert(1)">x</a>')).not.toContain('javascript:');
        expect(sanitizeForumHtml('<a href="data:text/html,evil">x</a>')).not.toContain('data:');
    });

    it('strips iframe even though bluemonday already does', () => {
        const malicious = '<iframe src="https://evil.com"></iframe>';
        expect(sanitizeForumHtml(malicious)).not.toContain('<iframe');
    });

    it('preserves code-fence class for syntax highlighters', () => {
        const html = '<pre><code class="language-python">x = 1</code></pre>';
        const out = sanitizeForumHtml(html);
        expect(out).toContain('class="language-python"');
    });

    it('preserves table markup (GFM tables)', () => {
        const html = '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>';
        const out = sanitizeForumHtml(html);
        expect(out).toContain('<table>');
        expect(out).toContain('<thead>');
        expect(out).toContain('<td>1</td>');
    });
});
