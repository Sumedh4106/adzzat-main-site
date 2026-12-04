import { describe, it, expect } from 'vitest';
import { brandedTitle, clipDescription, canonicalFor, absoluteUrl } from './seo';

describe('brandedTitle', () => {
    it('appends " | Adzzat" when not already branded', () => {
        expect(brandedTitle('Senior ML Engineer')).toBe('Senior ML Engineer | Adzzat');
    });

    it('returns brand alone when title is empty', () => {
        expect(brandedTitle('')).toBe('Adzzat');
        expect(brandedTitle('   ')).toBe('Adzzat');
    });

    it('does not double-brand if the title already ends in "Adzzat"', () => {
        expect(brandedTitle('Adzzat')).toBe('Adzzat');
        expect(brandedTitle('Find a job at Adzzat')).toBe('Find a job at Adzzat');
    });

    it('truncates long titles to fit Google\'s 60-char SERP limit', () => {
        const long = 'Senior Staff Machine Learning Research Scientist with Distributed Training';
        const result = brandedTitle(long);
        expect(result.length).toBeLessThanOrEqual(60);
        expect(result.endsWith(' | Adzzat')).toBe(true);
        expect(result).toContain('…');
    });
});

describe('clipDescription', () => {
    it('returns short input untouched', () => {
        expect(clipDescription('A short description.')).toBe('A short description.');
    });

    it('clips at ~160 chars and avoids cutting a multi-letter word in half', () => {
        // Use realistic tokens (5-10 chars each) so the truncation point
        // lands inside a word and we can verify the trim-at-space behavior.
        const long = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ' +
            'lorem ipsum dolor sit amet consectetur adipiscing elit sed do').trim();
        const out = clipDescription(long);
        expect(out.length).toBeLessThanOrEqual(161);
        expect(out.endsWith('…')).toBe(true);
        // The character right before the ellipsis must be a space-delimited
        // boundary, never a fragment like "consec…".
        const beforeEllipsis = out.slice(0, -1);
        expect(beforeEllipsis.endsWith(' ')).toBe(false); // trimmed
        // Reconstruct what was kept and confirm it's a prefix of the input
        // ending at a word boundary.
        const kept = beforeEllipsis;
        expect(long.startsWith(kept)).toBe(true);
        const next = long.charAt(kept.length);
        expect(next === '' || next === ' ').toBe(true);
    });

    it('collapses internal whitespace to single spaces', () => {
        expect(clipDescription('Line one.\n\nLine two.\t\tLine three.'))
            .toBe('Line one. Line two. Line three.');
    });

    it('handles null/undefined input', () => {
        expect(clipDescription(null)).toBe('');
        expect(clipDescription(undefined)).toBe('');
    });
});

describe('canonicalFor', () => {
    it('strips query strings and hashes', () => {
        // We can't override window.location.origin in jsdom mid-test
        // reliably, so we just assert the path portion is what we expect.
        const url = canonicalFor('/jobs/abc123?utm_source=linkedin#section');
        expect(url.endsWith('/jobs/abc123')).toBe(true);
        expect(url).not.toContain('?');
        expect(url).not.toContain('#');
    });

    it('defaults to "/" when no path given', () => {
        expect(canonicalFor('').endsWith('/')).toBe(true);
        expect(canonicalFor(undefined).endsWith('/')).toBe(true);
    });
});

describe('absoluteUrl', () => {
    it('passes already-absolute URLs through untouched', () => {
        expect(absoluteUrl('https://example.com/foo')).toBe('https://example.com/foo');
    });

    it('prefixes leading-slash paths with origin', () => {
        const out = absoluteUrl('/explore');
        expect(out.endsWith('/explore')).toBe(true);
        expect(out.startsWith('http')).toBe(true);
    });

    it('adds the leading slash when missing', () => {
        const out = absoluteUrl('explore');
        expect(out.endsWith('/explore')).toBe(true);
    });
});
