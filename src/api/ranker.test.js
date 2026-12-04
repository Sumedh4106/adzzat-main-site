import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getRankings, getScore, reprocessUser, reprocessAll, getJobs, getRankerStats } from './ranker';
import { api } from './client';

vi.mock('./client', () => ({
    api: {
        get: vi.fn(),
        post: vi.fn(),
    },
}));

const ADMIN_KEY = 'test-admin-key';

beforeEach(() => {
    vi.clearAllMocks();
});

describe('ranker API', () => {
    describe('getRankings', () => {
        it('calls correct endpoint with admin key and params', async () => {
            const mockData = { candidates: [], total: 0, page: 1, limit: 50 };
            api.get.mockResolvedValue({ data: mockData });

            const result = await getRankings(ADMIN_KEY, { domain: 'coding', page: 1 });

            expect(api.get).toHaveBeenCalledWith('/api/v1/admin/ranker/rankings', {
                headers: { 'X-Admin-Key': ADMIN_KEY },
                params: { domain: 'coding', page: 1 },
            });
            expect(result).toEqual(mockData);
        });

        it('works with no params', async () => {
            api.get.mockResolvedValue({ data: { candidates: [] } });
            await getRankings(ADMIN_KEY);
            expect(api.get).toHaveBeenCalledWith('/api/v1/admin/ranker/rankings', {
                headers: { 'X-Admin-Key': ADMIN_KEY },
                params: {},
            });
        });
    });

    describe('getScore', () => {
        it('calls correct endpoint with userId', async () => {
            const mockData = { extraction: {}, scores: [] };
            api.get.mockResolvedValue({ data: mockData });

            const result = await getScore(ADMIN_KEY, 'user_123');

            expect(api.get).toHaveBeenCalledWith('/api/v1/admin/ranker/score/user_123', {
                headers: { 'X-Admin-Key': ADMIN_KEY },
            });
            expect(result).toEqual(mockData);
        });

        it('encodes special characters in userId', async () => {
            api.get.mockResolvedValue({ data: {} });
            await getScore(ADMIN_KEY, 'user/special&chars');
            expect(api.get).toHaveBeenCalledWith(
                expect.stringContaining('user%2Fspecial%26chars'),
                expect.any(Object)
            );
        });
    });

    describe('reprocessUser', () => {
        it('posts to correct endpoint', async () => {
            api.post.mockResolvedValue({ data: { job_id: 1 } });

            const result = await reprocessUser(ADMIN_KEY, 'user_123');

            expect(api.post).toHaveBeenCalledWith(
                '/api/v1/admin/ranker/reprocess/user_123',
                null,
                { headers: { 'X-Admin-Key': ADMIN_KEY } }
            );
            expect(result.job_id).toBe(1);
        });
    });

    describe('reprocessAll', () => {
        it('posts to bulk reprocess endpoint', async () => {
            api.post.mockResolvedValue({ data: { enqueued: 100 } });

            const result = await reprocessAll(ADMIN_KEY);

            expect(api.post).toHaveBeenCalledWith(
                '/api/v1/admin/ranker/reprocess-all',
                null,
                { headers: { 'X-Admin-Key': ADMIN_KEY } }
            );
            expect(result.enqueued).toBe(100);
        });
    });

    describe('getJobs', () => {
        it('calls with status filter', async () => {
            api.get.mockResolvedValue({ data: { jobs: [], total: 0 } });

            await getJobs(ADMIN_KEY, { status: 'failed', page: 1 });

            expect(api.get).toHaveBeenCalledWith('/api/v1/admin/ranker/jobs', {
                headers: { 'X-Admin-Key': ADMIN_KEY },
                params: { status: 'failed', page: 1 },
            });
        });
    });

    describe('getRankerStats', () => {
        it('calls stats endpoint', async () => {
            const mockStats = { jobs: {}, total_candidates: 100 };
            api.get.mockResolvedValue({ data: mockStats });

            const result = await getRankerStats(ADMIN_KEY);

            expect(api.get).toHaveBeenCalledWith('/api/v1/admin/ranker/stats', {
                headers: { 'X-Admin-Key': ADMIN_KEY },
            });
            expect(result.total_candidates).toBe(100);
        });
    });
});
