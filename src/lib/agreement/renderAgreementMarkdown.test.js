import { describe, it, expect } from 'vitest';
import { renderAgreementMarkdown, sanitizeAgreementHtml } from './renderAgreementMarkdown';

describe('renderAgreementMarkdown', () => {
    it('renders headings, emphasis, lists, links and tables', () => {
        const html = renderAgreementMarkdown('# Title\n\n**bold** and *em*\n\n- one\n- two\n\n[site](https://example.com)\n\n| a | b |\n|---|---|\n| 1 | 2 |');
        expect(html).toContain('<h1>Title</h1>');
        expect(html).toContain('<strong>bold</strong>');
        expect(html).toContain('<li>one</li>');
        expect(html).toContain('href="https://example.com"');
        expect(html).toContain('<table>');
    });

    it('returns empty for blank input', () => {
        expect(renderAgreementMarkdown('')).toBe('');
        expect(renderAgreementMarkdown(null)).toBe('');
    });

    it('strips script, event handlers and javascript: urls', () => {
        const html = renderAgreementMarkdown('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[x](javascript:alert(1))');
        expect(html).not.toContain('<script');
        expect(html).not.toContain('onerror');
        expect(html).not.toContain('<img');
        expect(html).not.toMatch(/href="javascript/i);
    });

    it('drops layout-capable wrappers and class/id/style so raw HTML cannot overlay the document', () => {
        const html = renderAgreementMarkdown('<div class="fixed inset-0 z-50 bg-white">overlay</div><span id="x" style="position:fixed">s</span><p class="fixed">p</p>');
        expect(html).not.toContain('<div');
        expect(html).not.toContain('<span');
        expect(html).not.toContain('class=');
        expect(html).not.toContain('id=');
        expect(html).not.toContain('style=');
        expect(html).toContain('overlay');
    });

    it('forces rel=noopener on target=_blank links', () => {
        expect(sanitizeAgreementHtml('<a href="https://x.y" target="_blank">x</a>')).toContain('rel="noopener noreferrer"');
    });
});
