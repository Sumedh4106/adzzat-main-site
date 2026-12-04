import { api } from './client';

const adminHeaders = (adminKey) => ({ 'X-Admin-Key': adminKey });

/**
 * Run the candidate-vs-job-description judge ensemble.
 *
 * @param {string} adminKey
 * @param {{
 *   jobId?: number,
 *   jdText?: string,
 *   userId: string,
 *   weights?: { skills?: number, experience?: number, education?: number, trajectory?: number },
 *   enableCritic?: boolean,
 *   bypassCache?: boolean,
 * }} payload
 * @returns {Promise<object>} JudgmentResult shaped per ranker/judge.JudgmentResult
 */
export const judgeCandidate = async (adminKey, payload) => {
    const response = await api.post('/api/v1/admin/judge', payload, {
        headers: { ...adminHeaders(adminKey), 'Content-Type': 'application/json' },
        // 4-minute ceiling matches the BE handler's WriteDeadline.
        timeout: 240_000,
    });
    return response.data;
};

/**
 * Fetch the leaderboard of judged candidates for a given job.
 *
 * @param {string} adminKey
 * @param {number} jobId
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<{ jobId: number, entries: Array<{ userId: string, score: number, verdict: string, createdAt: string }> }>}
 */
export const judgeLeaderboard = async (adminKey, jobId, { limit = 50 } = {}) => {
    const response = await api.get('/api/v1/admin/judge/leaderboard', {
        headers: adminHeaders(adminKey),
        params: { jobId, limit },
    });
    return response.data;
};

/**
 * Fetch the talent pool for a job — every candidate with a resume,
 * judged or not, sorted with judged candidates first by score DESC
 * and pending ones alphabetically.
 *
 * @param {string} adminKey
 * @param {number} jobId
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<{
 *   jobId: number,
 *   entries: Array<{ userId, displayName, email, hasResume, status: 'judged'|'pending', score?: number, verdict?: string, createdAt?: string }>,
 *   judgedCount: number,
 *   pendingCount: number,
 * }>}
 */
export const judgeTalentPool = async (adminKey, jobId, { limit = 100 } = {}) => {
    const response = await api.get('/api/v1/admin/judge/talent-pool', {
        headers: adminHeaders(adminKey),
        params: { jobId, limit },
    });
    return response.data;
};

/**
 * Paste-JD variant of judgeTalentPool — fetches the candidate pool
 * + persisted verdicts keyed on jd_hash (BE returns the same shape:
 * { entries, judgedCount, pendingCount }).
 */
export const judgeTalentPoolByJdHash = async (adminKey, jdHash, { limit = 100 } = {}) => {
    const response = await api.get('/api/v1/admin/judge/talent-pool', {
        headers: adminHeaders(adminKey),
        params: { jdHash, limit },
    });
    return response.data;
};

/**
 * Fetch the job-agnostic candidate pool — every user with a
 * resume_extractions row, regardless of any job. Powers the
 * Talent Pool "Paste JD" mode where there is no jobId to scope
 * a talent-pool query.
 *
 * @param {string} adminKey
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<{ entries: Array<{ userId: string, displayName: string, email: string }>, total: number }>}
 */
export const judgeCandidatesWithResumes = async (adminKey, { limit = 200 } = {}) => {
    const response = await api.get('/api/v1/admin/judge/candidates-with-resumes', {
        headers: adminHeaders(adminKey),
        params: { limit },
    });
    return response.data;
};

/**
 * Start a bulk-judge run. Two modes:
 *   - Job mode:   pass { jobId } — every pending user judged against the job.
 *   - Paste-JD:   pass { jdText } — every user with a resume judged against
 *                  the ad-hoc JD (no persistence, no cache).
 *
 * Returns immediately with { runId, total } — actual processing
 * happens server-side in a background goroutine.
 *
 * Throws on 409 conflict (a run already active for this target).
 */
export const judgeBulkStart = async (adminKey, { jobId, jdText, reprocess = false, limit = 0 } = {}) => {
    const payload = { reprocess, limit };
    if (jdText) {
        payload.jdText = jdText;
    } else {
        payload.jobId = jobId;
    }
    const response = await api.post('/api/v1/admin/judge/bulk', payload, {
        headers: { ...adminHeaders(adminKey), 'Content-Type': 'application/json' },
    });
    return response.data;
};

/**
 * Poll the status of a bulk-judge run by id.
 *
 * @returns Promise<JudgeRun> shape: { id, jobId, status: 'running'|'completed'|'cancelled'|'failed',
 *   total, processed, cacheHits, writes, errors, estCostUsd, actualCostUsd,
 *   cancelRequested, errorMsg, startedAt, finishedAt? }
 */
export const judgeBulkGet = async (adminKey, runId) => {
    const response = await api.get(`/api/v1/admin/judge/bulk/${encodeURIComponent(runId)}`, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

/**
 * Fetch full candidate detail for the admin drawer — contact info,
 * resume markdown, structured profile (experience/education/etc).
 * Single round-trip endpoint; everything the drawer needs in one shot.
 *
 * @param {string} adminKey
 * @param {string} userId
 * @returns {Promise<{
 *   userId: string,
 *   displayName: string,
 *   phone: string,
 *   linkedinUrl: string,
 *   githubUrl: string,
 *   headline: string,
 *   resumeMarkdown: string,
 *   resumeAvailable: boolean,
 *   skills: any[], experience: any[], education: any[],
 *   certifications: any[], projects: any[], languages: any[],
 *   location: object,
 * }>}
 */
export const judgeCandidateDetail = async (adminKey, userId) => {
    const response = await api.get(`/api/v1/admin/candidate/${encodeURIComponent(userId)}/detail`, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

/**
 * Fetch the full judgment for a (target, user) pair — score, axis
 * breakdowns, reasoning, strengths, gaps, critiques. Used in the
 * "Why this score?" drawer panel.
 *
 * Pass either { jobId } or { jdHash } (XOR). userId required.
 * Returns null on 404 (no judgment exists for the pair yet).
 */
export const judgeJudgmentDetail = async (adminKey, { jobId, jdHash, userId }) => {
    const params = { userId };
    if (jdHash) params.jdHash = jdHash;
    else params.jobId = jobId;
    try {
        const response = await api.get('/api/v1/admin/judge/judgment', {
            headers: adminHeaders(adminKey),
            params,
        });
        return response.data;
    } catch (err) {
        if (err?.response?.status === 404) return null;
        throw err;
    }
};

/**
 * List the most recent bulk runs (any status). Powers the "Recent
 * runs" UI so an admin can rediscover a run they didn't bookmark.
 *
 * @param {string} adminKey
 * @param {{ limit?: number, status?: 'running'|'completed'|'cancelled'|'failed' }} [opts]
 * @returns Promise<{ runs: JudgeRun[], total: number }>
 */
export const judgeBulkRuns = async (adminKey, { limit = 50, status } = {}) => {
    const params = { limit };
    if (status) params.status = status;
    const response = await api.get('/api/v1/admin/judge/bulk/runs', {
        headers: adminHeaders(adminKey),
        params,
    });
    return response.data;
};

/** Request cancel for a bulk-judge run. Idempotent. */
export const judgeBulkCancel = async (adminKey, runId) => {
    const response = await api.post(`/api/v1/admin/judge/bulk/${encodeURIComponent(runId)}/cancel`,
        null,
        { headers: adminHeaders(adminKey) },
    );
    return response.data;
};

/**
 * Resume polling on page mount — returns the active run for the
 * given target, or null when 404 (no active run). Throws on real
 * errors.
 *
 * Pass EITHER jobId (job-mode lookup) OR jdHash (paste-JD lookup).
 */
export const judgeBulkActive = async (adminKey, { jobId, jdHash } = {}) => {
    const params = {};
    if (jdHash) params.jdHash = jdHash;
    else params.jobId = jobId;
    try {
        const response = await api.get('/api/v1/admin/judge/bulk/active', {
            headers: adminHeaders(adminKey),
            params,
        });
        return response.data;
    } catch (err) {
        if (err?.response?.status === 404) return null;
        throw err;
    }
};

/**
 * Compute a JD hash matching the BE's HashJD formula. Used so the
 * FE can ask /bulk/active "is there a run for this paste-JD"
 * without sending the full text on every poll.
 *
 * BE formula (see ranker/judge/cache_keys.go):
 *   strings.TrimSpace(jd) → sha256 → hex of first 8 bytes (16 chars).
 *
 * The runner passes (target.JDText + "\n") into HashJD; TrimSpace
 * strips the trailing newline, so this matches BE behaviour exactly.
 */
export const hashJDText = async (jdText) => {
    const trimmed = (jdText || '').trim();
    const data = new TextEncoder().encode(trimmed);
    const buf = await crypto.subtle.digest('SHA-256', data);
    const fullHex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    // BE truncates to first 8 bytes (16 hex chars).
    return fullHex.slice(0, 16);
};
