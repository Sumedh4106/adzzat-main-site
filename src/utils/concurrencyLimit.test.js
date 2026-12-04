import { describe, it, expect, vi } from 'vitest';
import { createLimiter } from './concurrencyLimit';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

describe('createLimiter', () => {
    it('runs tasks immediately when below the cap', async () => {
        const limit = createLimiter(3);
        const out = await Promise.all([1, 2, 3].map((n) => limit(async () => n * 10)));
        expect(out).toEqual([10, 20, 30]);
    });

    it('caps in-flight tasks at the configured concurrency', async () => {
        const limit = createLimiter(2);
        let running = 0;
        let peak = 0;
        const task = async () => {
            running += 1;
            peak = Math.max(peak, running);
            await wait(10);
            running -= 1;
        };
        await Promise.all(Array.from({ length: 6 }, () => limit(task)));
        expect(peak).toBe(2);
    });

    it('preserves task return values in submission order', async () => {
        const limit = createLimiter(2);
        const results = await Promise.all([
            limit(async () => { await wait(20); return 'a'; }),
            limit(async () => { await wait(5); return 'b'; }),
            limit(async () => { await wait(10); return 'c'; }),
        ]);
        expect(results).toEqual(['a', 'b', 'c']);
    });

    it('a task error does not poison the queue', async () => {
        const limit = createLimiter(1);
        const settled = await Promise.allSettled([
            limit(async () => { throw new Error('boom'); }),
            limit(async () => 'ok'),
            limit(async () => 'ok2'),
        ]);
        expect(settled[0].status).toBe('rejected');
        expect(settled[1]).toEqual({ status: 'fulfilled', value: 'ok' });
        expect(settled[2]).toEqual({ status: 'fulfilled', value: 'ok2' });
    });

    it('rejects an invalid concurrency value', () => {
        expect(() => createLimiter(0)).toThrow();
        expect(() => createLimiter(-1)).toThrow();
        expect(() => createLimiter(1.5)).toThrow();
    });

    it('exposes pending count', async () => {
        const limit = createLimiter(1);
        const release = vi.fn();
        const slow = limit(async () => { await wait(20); release(); });
        // Queue more behind it
        const next = limit(async () => 'x');
        expect(limit.pending).toBeGreaterThanOrEqual(1);
        await Promise.all([slow, next]);
        expect(limit.pending).toBe(0);
    });
});
