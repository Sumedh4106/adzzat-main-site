import { api, withRetry } from './client';

/**
 * Forum API client. All endpoints map 1:1 to the BE
 * /api/v1/forum/* surface. Read endpoints are anonymous-safe; write
 * endpoints require an Authorization header to be set on the axios
 * client (the AuthContext handles that).
 *
 * Why we don't use the existing adzzat.js helpers:
 *   - The forum surface is large enough (17+ endpoints) that mixing
 *     it into adzzat.js would push that file past 800 lines.
 *   - Forum read endpoints are public; auth helpers would over-couple.
 */

// ─── Categories ──────────────────────────────────────────────────────

/**
 * @returns {Promise<{ categories: Array<object> }>}
 */
export async function listForumCategories() {
    return withRetry(async () => {
        const res = await api.get('/api/v1/forum/categories');
        return res.data;
    });
}

/**
 * @param {string} slug
 * @returns {Promise<object>}
 */
export async function getForumCategory(slug) {
    return withRetry(async () => {
        const res = await api.get(`/api/v1/forum/categories/${encodeURIComponent(slug)}`);
        return res.data;
    });
}

// ─── Threads ─────────────────────────────────────────────────────────

/**
 * @param {object} [opts]
 * @param {string} [opts.category] - category slug
 * @param {string} [opts.tag] - tag slug
 * @param {('hot'|'new'|'top')} [opts.sort]
 * @param {('day'|'week'|'month'|'all')} [opts.window]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @param {string} [opts.token] - optional JWT for user-vote enrichment
 * @returns {Promise<{ threads: Array, total: number }>}
 */
export async function listForumThreads({
    category, tag, sort, window, limit, offset, token,
} = {}) {
    return withRetry(async () => {
        const params = {};
        if (category) params.category = category;
        if (tag) params.tag = tag;
        if (sort) params.sort = sort;
        if (window) params.window = window;
        if (limit) params.limit = limit;
        if (offset) params.offset = offset;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await api.get('/api/v1/forum/threads', { params, headers });
        return res.data;
    });
}

/**
 * @param {string|number} threadId
 * @param {string} [token]
 */
export async function getForumThread(threadId, token) {
    return withRetry(async () => {
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await api.get(`/api/v1/forum/threads/${encodeURIComponent(threadId)}`, { headers });
        return res.data;
    });
}

/**
 * @param {string|number} threadId
 * @param {string} [token]
 */
export async function listForumPosts(threadId, token) {
    return withRetry(async () => {
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await api.get(`/api/v1/forum/threads/${encodeURIComponent(threadId)}/posts`, { headers });
        return res.data;
    });
}

/**
 * @param {string} token
 * @param {{ categorySlug: string, title: string, bodyMd: string, isAnonymous?: boolean, tags?: string[] }} payload
 */
export async function createForumThread(token, payload) {
    const res = await api.post('/api/v1/forum/threads', payload, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

/**
 * @param {string} token
 * @param {string|number} threadId
 * @param {{ bodyMd: string }} payload
 */
export async function updateForumThread(token, threadId, payload) {
    const res = await api.patch(`/api/v1/forum/threads/${encodeURIComponent(threadId)}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function deleteForumThread(token, threadId) {
    const res = await api.delete(`/api/v1/forum/threads/${encodeURIComponent(threadId)}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

/**
 * @param {string} token
 * @param {string|number} threadId
 * @param {{ bodyMd: string, parentPostId?: number, isAnonymous?: boolean }} payload
 */
export async function createForumPost(token, threadId, payload) {
    const res = await api.post(`/api/v1/forum/threads/${encodeURIComponent(threadId)}/posts`, payload, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function updateForumPost(token, postId, payload) {
    const res = await api.patch(`/api/v1/forum/posts/${encodeURIComponent(postId)}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function deleteForumPost(token, postId) {
    const res = await api.delete(`/api/v1/forum/posts/${encodeURIComponent(postId)}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function acceptForumAnswer(token, postId) {
    const res = await api.post(`/api/v1/forum/posts/${encodeURIComponent(postId)}/accept`, null, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

// ─── Votes / Subscriptions / Reports ─────────────────────────────────

/**
 * @param {string} token
 * @param {{ targetType: 'thread'|'post', targetId: number, value: -1|0|1 }} payload
 */
export async function setForumVote(token, payload) {
    const res = await api.post('/api/v1/forum/votes', payload, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function subscribeToForumThread(token, threadId) {
    const res = await api.post(`/api/v1/forum/threads/${encodeURIComponent(threadId)}/subscribe`, null, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function unsubscribeFromForumThread(token, threadId) {
    const res = await api.delete(`/api/v1/forum/threads/${encodeURIComponent(threadId)}/subscribe`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

/**
 * @param {string} token
 * @param {{ targetType: 'thread'|'post', targetId: number, reason: string, details?: string }} payload
 */
export async function reportForumContent(token, payload) {
    const res = await api.post('/api/v1/forum/reports', payload, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

// ─── Tags / Search ───────────────────────────────────────────────────

export async function listForumTags(limit = 50) {
    return withRetry(async () => {
        const res = await api.get('/api/v1/forum/tags', { params: { limit } });
        return res.data;
    });
}

/**
 * @param {string} q - search query (min 2 chars)
 * @param {{ limit?: number, offset?: number }} [opts]
 */
export async function searchForum(q, { limit, offset } = {}) {
    return withRetry(async () => {
        const params = { q };
        if (limit) params.limit = limit;
        if (offset) params.offset = offset;
        const res = await api.get('/api/v1/forum/search', { params });
        return res.data;
    });
}
