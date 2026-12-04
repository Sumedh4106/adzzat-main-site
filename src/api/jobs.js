import { api, withRetry } from './client';

/**
 * Fetches a paginated list of active public jobs.
 * @param {{ limit?: number, offset?: number, q?: string, audience?: 'external'|'internal'|'all' }} params
 * @returns {{ jobs: Array, total: number }}
 */
export async function listPublicJobs({ limit = 20, offset = 0, q = '', audience = 'external' } = {}) {
    return withRetry(async () => {
        const params = { limit, offset, audience };
        if (q.trim()) params.q = q.trim();
        const res = await api.get('/api/v1/public/jobs', { params });
        return { jobs: res.data.jobs ?? [], total: res.data.total ?? 0 };
    });
}

/**
 * Fetches a single public job by ID.
 * @param {string} jobId
 * @returns {object} job detail
 */
export async function getPublicJob(jobId) {
    return withRetry(async () => {
        const res = await api.get(`/api/v1/public/jobs/${encodeURIComponent(jobId)}`);
        return res.data;
    });
}
