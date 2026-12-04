import { api } from './client';

const adminHeaders = (adminKey) => ({ 'X-Admin-Key': adminKey });

/** List verification submissions for the review queue. */
export async function adminListVerifications(adminKey, { status = '', limit = 50, offset = 0 } = {}) {
  const { data } = await api.get('/api/v1/admin/verifications', {
    headers: adminHeaders(adminKey),
    params: { status, limit, offset },
  });
  return data; // { submissions, total }
}

/** One submission + the applicant's latest per-type decisions. */
export async function adminGetVerification(adminKey, submissionId) {
  const { data } = await api.get(`/api/v1/admin/verifications/${submissionId}`, {
    headers: adminHeaders(adminKey),
  });
  return data; // { submission, decisions }
}

/**
 * Fetch a submitted document as an object URL for inline viewing.
 * kind: 'id' | 'address' | 'selfie'. Caller must revoke the URL.
 */
export async function adminFetchVerificationDocument(adminKey, submissionId, kind) {
  const res = await api.get(`/api/v1/admin/verifications/${submissionId}/document/${kind}`, {
    headers: adminHeaders(adminKey),
    responseType: 'blob',
    timeout: 30_000,
  });
  return {
    url: URL.createObjectURL(res.data),
    contentType: res.headers['content-type'] || '',
  };
}

/**
 * Record an IDV/ADV decision.
 * @param {object} decision { type: 'ID'|'ADDRESS', decision: 'PASSED'|'FAILED'|'REVIEW'|'EXPIRED'|'RESUBMIT', reasonCodes?, notes?, expiresAt? }
 */
export async function adminRecordVerificationDecision(adminKey, submissionId, decision) {
  const { data } = await api.post(`/api/v1/admin/verifications/${submissionId}/decision`, decision, {
    headers: adminHeaders(adminKey),
  });
  return data;
}

/** Refer a fully verified, consented expert to Meridial (v0.2: shared link, no token). */
export async function adminReferExpert(adminKey, userId, { opportunityId, requirementSetId }) {
  const { data } = await api.post(
    `/api/v1/admin/experts/${encodeURIComponent(userId)}/refer`,
    { opportunityId, requirementSetId },
    { headers: adminHeaders(adminKey) },
  );
  return data; // { link, email }
}

/** Withdraw an expert from partner visibility; lookups return 404 afterwards. */
export async function adminRevokeReferral(adminKey, userId) {
  const { data } = await api.delete(
    `/api/v1/admin/experts/${encodeURIComponent(userId)}/refer`,
    { headers: adminHeaders(adminKey) },
  );
  return data;
}

/** Referral history for an expert. */
export async function adminListReferrals(adminKey, userId) {
  const { data } = await api.get(
    `/api/v1/admin/experts/${encodeURIComponent(userId)}/referrals`,
    { headers: adminHeaders(adminKey) },
  );
  return data; // { referrals }
}

/** Create a partner OAuth client. The secret is returned exactly once. */
export async function adminCreatePartnerClient(adminKey, { clientId, name, sandbox }) {
  const { data } = await api.post('/api/v1/admin/partner-clients', { clientId, name, sandbox }, {
    headers: adminHeaders(adminKey),
  });
  return data; // { clientId, clientSecret, scope, sandbox }
}

export async function adminListPartnerClients(adminKey) {
  const { data } = await api.get('/api/v1/admin/partner-clients', {
    headers: adminHeaders(adminKey),
  });
  return data; // { clients }
}

/** Rotate a client secret; previous secret keeps working until next rotation. */
export async function adminRotatePartnerClientSecret(adminKey, clientId) {
  const { data } = await api.post(`/api/v1/admin/partner-clients/${clientId}/rotate`, null, {
    headers: adminHeaders(adminKey),
  });
  return data; // { clientId, clientSecret }
}

/** Permanently delete a partner OAuth client. Issued tokens expire on their own short TTL. */
export async function adminDeletePartnerClient(adminKey, clientId) {
    const { data } = await api.delete(`/api/v1/admin/partner-clients/${clientId}`, {
        headers: adminHeaders(adminKey),
    });
    return data;
}
