import { api, withRetry } from './client';


/**
 * Records a referral link click.
 * @param {string} refCode
 * @param {string} visitorId
 */
export async function recordReferralClick(refCode, visitorId) {
    return withRetry(async () => {
        const res = await api.post('/api/v1/referral/click', {
            ref_code: refCode,
            visitor_id: visitorId,
        });
        return res.data;
    });
}

/**
 * Records an intent to join the WhatsApp group.
 * @param {string} refCode
 * @param {string} visitorId
 */
export async function recordJoinIntent(refCode, visitorId) {
    return withRetry(async () => {
        const res = await api.post('/api/v1/referral/join-intent', {
            ref_code: refCode,
            visitor_id: visitorId,
        });
        return res.data;
    });
}

/**
 * Confirms that the user joined the WhatsApp group.
 * @param {string} refCode
 * @param {string} visitorId
 */
export async function confirmJoin(refCode, visitorId, token = null) {
    return withRetry(async () => {
        const headers = {};
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        const res = await api.post('/api/v1/referral/confirm', {
            ref_code: refCode,
            visitor_id: visitorId,
        }, { headers });
        return res.data;
    });
}
