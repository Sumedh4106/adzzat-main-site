import { api, withRetry } from './client';

/**
 * Submit a job application (work authorization + availability).
 * @param {string} token
 * @param {string} jobId
 * @param {object} payload - { workAuth, availability }
 */
export async function submitApplication(token, jobId, payload) {
  return withRetry(async () => {
    const res = await api.post(`/api/v1/jobs/${encodeURIComponent(jobId)}/apply`, payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  });
}

/**
 * Get existing application for a job (for pre-fill / status check).
 * @param {string} token
 * @param {string} jobId
 * @returns {object|null}
 */
export async function getApplication(token, jobId) {
  return withRetry(async () => {
    const res = await api.get(`/api/v1/jobs/${encodeURIComponent(jobId)}/application`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  });
}

/**
 * Get all applications for the current user.
 * @param {string} token
 * @returns {Array<object>}
 */
export async function getMyApplications(token) {
  return withRetry(async () => {
    const res = await api.get('/api/v1/user/applications', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  });
}
