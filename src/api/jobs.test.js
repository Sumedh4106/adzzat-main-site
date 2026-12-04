import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('./client', () => ({
    api: { get: mockGet },
    withRetry: (fn) => fn(),
}));

import { listPublicJobs } from './jobs';

describe('listPublicJobs', () => {
    beforeEach(() => {
        mockGet.mockReset();
        mockGet.mockResolvedValue({ data: { jobs: [], total: 0 } });
    });

    it('defaults public discovery to external jobs', async () => {
        await listPublicJobs({ limit: 12, offset: 4, q: '  react  ' });

        expect(mockGet).toHaveBeenCalledWith('/api/v1/public/jobs', {
            params: {
                limit: 12,
                offset: 4,
                q: 'react',
                audience: 'external',
            },
        });
    });

    it('can request internal Adzzat careers', async () => {
        await listPublicJobs({ audience: 'internal' });

        expect(mockGet).toHaveBeenCalledWith('/api/v1/public/jobs', {
            params: {
                limit: 20,
                offset: 0,
                audience: 'internal',
            },
        });
    });

    it('passes through the explicit all audience', async () => {
        await listPublicJobs({ audience: 'all' });

        expect(mockGet).toHaveBeenCalledWith('/api/v1/public/jobs', {
            params: {
                limit: 20,
                offset: 0,
                audience: 'all',
            },
        });
    });
});
