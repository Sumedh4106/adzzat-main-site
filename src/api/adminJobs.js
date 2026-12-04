import { api } from './client';

const adminHeaders = (adminKey) => ({ 'X-Admin-Key': adminKey });

export const adminCreateJob = async (adminKey, jobData) => {
    const response = await api.post('/api/v1/admin/jobs', jobData, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

export const adminUpdateJob = async (adminKey, jobId, jobData) => {
    const response = await api.put(`/api/v1/admin/jobs/${encodeURIComponent(jobId)}`, jobData, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

// Re-runs AI rubric-coverage grading for one application's written test
// answers. Append-only server-side: each run adds a new grade record.
export const adminRegradeTest = async (adminKey, applicationId) => {
    const response = await api.post(`/api/v1/admin/applications/${encodeURIComponent(applicationId)}/test-grade`, null, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

// Drafts rubric points from a reference answer. Returns a SUGGESTION for
// the admin to edit — nothing is saved until the job itself is saved.
export const adminGenerateRubric = async (adminKey, { prompt, referenceAnswer }) => {
    const response = await api.post('/api/v1/admin/test-rubric/generate', { prompt, referenceAnswer }, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

export const adminDeleteJob = async (adminKey, jobId) => {
    const response = await api.delete(`/api/v1/admin/jobs/${encodeURIComponent(jobId)}`, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

export const adminListJobs = async (adminKey, { status, limit, offset, q } = {}) => {
    const params = {};
    if (status) params.status = status;
    if (limit != null) params.limit = limit;
    if (offset != null) params.offset = offset;
    // q routes the BE to SearchJobsAdmin across the full catalogue
    // (title / company / location) instead of a paginated batch.
    // Trim defensively here too — the BE trims, but skipping a
    // whitespace-only param keeps the URL clean.
    if (q != null) {
        const trimmed = String(q).trim();
        if (trimmed) params.q = trimmed;
    }

    const response = await api.get('/api/v1/admin/jobs', {
        headers: adminHeaders(adminKey),
        params,
    });
    return response.data;
};

export const adminGetJobApplications = async (adminKey, jobId, {
    limit = 50,
    offset = 0,
    q,
    sort,
    dir,
} = {}) => {
    const params = { limit, offset };
    if (q != null) {
        const trimmed = String(q).trim();
        if (trimmed) params.q = trimmed;
    }
    if (sort) params.sort = sort;
    if (dir) params.dir = dir;

    const response = await api.get(`/api/v1/admin/jobs/${encodeURIComponent(jobId)}/applications`, {
        headers: adminHeaders(adminKey),
        params,
    });
    return response.data;
};

// Uploads a company logo image for a job posting. Returns { logoUrl } with
// the hosted URL (Azure Blob in prod, /uploads/logos/... in dev fallback).
// Caller should place that URL into the JobFormModal's logoUrl state before
// submitting the create/update form.
export const adminUploadJobLogo = async (adminKey, file) => {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post('/api/v1/admin/jobs/logos', formData, {
        headers: {
            ...adminHeaders(adminKey),
            // Let the browser set the multipart boundary.
        },
        // Logos can upload slowly on mobile — relax the default 10s timeout.
        timeout: 30_000,
    });
    return response.data;
};

// Uploads the optional assessment reference document (PDF). Returns
// { ref, name, sizeBytes } for the job form to embed as
// testConfig.referenceDoc before saving — same upload-then-save flow as
// logos. The ref is a private storage handle, only ever sent back to the
// BE inside the admin-gated job payload.
export const adminUploadTestDoc = async (adminKey, file) => {
    const formData = new FormData();
    formData.append('document', file);
    const response = await api.post('/api/v1/admin/jobs/test-doc', formData, {
        headers: adminHeaders(adminKey),
        // PDFs up to 10 MB can upload slowly — relax the default 10s timeout.
        timeout: 60_000,
    });
    return response.data;
};

// Runs the regex / rich-LLM resume parser pipeline against an in-memory PDF
// without persisting anything server-side. Admin-key gated, server-side
// feature-flagged via ADMIN_PARSE_TEST_ENABLED. mode: 'regex' | 'rich' | 'both'.
// score=true asks the server to also classify+score the rich extraction in
// memory (server returns 400 if score=true with mode=regex).
export const adminParseTestResume = async (adminKey, file, { mode = 'regex', score = false } = {}) => {
    const formData = new FormData();
    formData.append('resume', file);
    formData.append('mode', mode);
    if (score) formData.append('score', 'true');
    const response = await api.post('/api/v1/admin/resume/parse-test', formData, {
        headers: adminHeaders(adminKey),
        // Rich extraction calls an LLM and the server caps each request at 3 minutes.
        // Match the server ceiling so the client doesn't give up first.
        timeout: 180_000,
    });
    return response.data;
};

// Promotes a parser-sandbox result into a real user in the production users
// table and enqueues the ranker pipeline so the candidate appears in
// /admin/ranker/rankings. Server-side feature-flagged via ADMIN_PROMOTE_ENABLED.
// Dedupes by email — `created: false` in the response means the email already
// mapped to an existing user (no destructive overwrite happened).
export const adminPromoteResume = async (adminKey, { rich = null, regex = null, displayName = '' } = {}) => {
    const body = {};
    if (rich) body.rich = rich;
    if (regex) body.regex = regex;
    if (displayName) body.displayName = displayName;
    const response = await api.post('/api/v1/admin/resume/promote', body, {
        headers: { ...adminHeaders(adminKey), 'Content-Type': 'application/json' },
        timeout: 60_000,
    });
    return response.data;
};

// Admin-only autocomplete: search users by display_name or email substring.
// Used by the Reparse-User tab to surface a name → userId picker so the
// admin doesn't have to memorise opaque IDs.
export const adminSearchUsers = async (adminKey, q, { limit = 20 } = {}) => {
    const response = await api.get('/api/v1/admin/users/search', {
        headers: adminHeaders(adminKey),
        params: { q, limit },
    });
    return response.data?.users ?? [];
};

// Re-runs the rich extraction pipeline for an already-uploaded user resume.
// force=true overwrites existing profile data (use to recover from a known-bad
// parse); default respects the only-if-empty guard.
export const adminReparseUserResume = async (adminKey, userId, { force = false } = {}) => {
    const response = await api.post(
        `/api/v1/admin/users/${encodeURIComponent(userId)}/reparse-resume`,
        undefined,
        {
            headers: adminHeaders(adminKey),
            params: { force },
            timeout: 180_000,
        },
    );
    return response.data;
};

export const adminDownloadResume = async (adminKey, userId) => {
    const response = await api.get(`/api/v1/admin/users/${encodeURIComponent(userId)}/resume`, {
        headers: { ...adminHeaders(adminKey) },
        responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
};
