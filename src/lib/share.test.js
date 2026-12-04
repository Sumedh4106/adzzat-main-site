import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { buildShareUrl, copyToClipboard } from './share';

describe('buildShareUrl', () => {
    it('builds a /jobs/:id URL on the provided frontend origin', () => {
        const url = buildShareUrl(42, 'https://app.adzzat.com');
        expect(url).toBe('https://app.adzzat.com/jobs/42');
    });

    it('defaults to window.location.origin (FE host) when no base is given', () => {
        const url = buildShareUrl(7);
        expect(url).toMatch(/^https?:\/\/[^/]+\/jobs\/7$/);
    });

    it('URL-encodes the job id', () => {
        const url = buildShareUrl('ab/cd', 'https://app.adzzat.com');
        expect(url).toBe('https://app.adzzat.com/jobs/ab%2Fcd');
    });

    it('strips a trailing slash from the base', () => {
        const url = buildShareUrl(9, 'https://app.adzzat.com/');
        expect(url).toBe('https://app.adzzat.com/jobs/9');
    });
});

describe('copyToClipboard', () => {
    const realClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

    beforeEach(() => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText: vi.fn().mockResolvedValue(undefined) },
        });
    });

    afterEach(() => {
        if (realClipboard) Object.defineProperty(navigator, 'clipboard', realClipboard);
    });

    it('uses navigator.clipboard.writeText when available', async () => {
        const ok = await copyToClipboard('hello');
        expect(ok).toBe(true);
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('hello');
    });

    it('returns false when there is no text', async () => {
        const ok = await copyToClipboard('');
        expect(ok).toBe(false);
    });

    it('falls back to execCommand when clipboard API throws', async () => {
        navigator.clipboard.writeText = vi.fn().mockRejectedValueOnce(new Error('denied'));
        // Stub document.execCommand for the fallback path.
        document.execCommand = vi.fn().mockReturnValue(true);
        const ok = await copyToClipboard('hello');
        expect(ok).toBe(true);
        expect(document.execCommand).toHaveBeenCalledWith('copy');
        delete document.execCommand;
    });

    it('returns false when both paths fail', async () => {
        navigator.clipboard.writeText = vi.fn().mockRejectedValueOnce(new Error('denied'));
        document.execCommand = vi.fn().mockReturnValue(false);
        const ok = await copyToClipboard('hello');
        expect(ok).toBe(false);
        delete document.execCommand;
    });
});
