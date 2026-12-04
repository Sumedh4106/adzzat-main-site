import { api, withRetry } from './client';

/**
 * Blog API client. Public read endpoints are anonymous-safe; admin write
 * endpoints require the superadmin passcode sent as `X-Admin-Key` (same
 * mechanism as src/api/adminJobs.js). All endpoints map 1:1 to the BE
 * /api/v1/blogs and /api/v1/admin/blogs surface.
 */

const adminHeaders = (adminKey) => ({ 'X-Admin-Key': adminKey });

// ─── Public reads ────────────────────────────────────────────────────

/**
 * @param {{ limit?: number, offset?: number, tag?: string }} [opts]
 * @returns {Promise<{ blogs: Array<object>, total: number }>}
 */
export async function listBlogs({ limit, offset, tag } = {}) {
  return withRetry(async () => {
    const params = {};
    if (limit != null) params.limit = limit;
    if (offset != null) params.offset = offset;
    if (tag) params.tag = tag;
    const res = await api.get('/api/v1/blogs', { params });
    return res.data;
  });
}

/**
 * Fetch a single published post by slug. Returns null on 404.
 * @param {string} slug
 * @returns {Promise<object|null>}
 */
export async function getBlogBySlug(slug) {
  return withRetry(async () => {
    try {
      const res = await api.get(`/api/v1/blogs/${encodeURIComponent(slug)}`);
      return res.data;
    } catch (err) {
      if (err?.response?.status === 404) return null;
      throw err;
    }
  });
}

/**
 * @param {string} q - min 2 chars
 * @param {{ limit?: number, offset?: number }} [opts]
 */
export async function searchBlogs(q, { limit, offset } = {}) {
  return withRetry(async () => {
    const params = { q };
    if (limit != null) params.limit = limit;
    if (offset != null) params.offset = offset;
    const res = await api.get('/api/v1/blogs/search', { params });
    return res.data;
  });
}

// ─── Admin (superadmin passcode) ─────────────────────────────────────

/**
 * List ALL posts incl. drafts (admin view).
 * @param {string} adminKey
 */
export async function adminListBlogs(adminKey) {
  const res = await api.get('/api/v1/admin/blogs', { headers: adminHeaders(adminKey) });
  return res.data;
}

export async function adminGetBlog(adminKey, id) {
  const res = await api.get(`/api/v1/admin/blogs/${encodeURIComponent(id)}`, { headers: adminHeaders(adminKey) });
  return res.data;
}

/**
 * @param {string} adminKey
 * @param {{ title, slug?, summary?, bodyMd, coverImageUrl?, authorName?, tags?: string[] }} payload
 */
export async function adminCreateBlog(adminKey, payload) {
  const res = await api.post('/api/v1/admin/blogs', payload, { headers: adminHeaders(adminKey) });
  return res.data;
}

export async function adminUpdateBlog(adminKey, id, payload) {
  const res = await api.patch(`/api/v1/admin/blogs/${encodeURIComponent(id)}`, payload, { headers: adminHeaders(adminKey) });
  return res.data;
}

export async function adminDeleteBlog(adminKey, id) {
  const res = await api.delete(`/api/v1/admin/blogs/${encodeURIComponent(id)}`, { headers: adminHeaders(adminKey) });
  return res.data;
}

export async function adminPublishBlog(adminKey, id) {
  const res = await api.post(`/api/v1/admin/blogs/${encodeURIComponent(id)}/publish`, {}, { headers: adminHeaders(adminKey) });
  return res.data;
}

export async function adminUnpublishBlog(adminKey, id) {
  const res = await api.post(`/api/v1/admin/blogs/${encodeURIComponent(id)}/unpublish`, {}, { headers: adminHeaders(adminKey) });
  return res.data;
}

/**
 * Upload an image (cover or inline) for a post. Returns the hosted URL to embed
 * in markdown. Browser sets the multipart boundary; don't set Content-Type.
 * @param {string} adminKey
 * @param {File} file
 * @returns {Promise<{ url: string }>}
 */
export async function adminUploadBlogImage(adminKey, file) {
  const formData = new FormData();
  formData.append('image', file);
  // Images (up to 5 MB) can upload slowly on mobile and the BE allows a 30s
  // window — relax the client's default 10s timeout to match (same as the
  // job-logo upload client).
  const res = await api.post('/api/v1/admin/blogs/images', formData, {
    headers: adminHeaders(adminKey),
    timeout: 30_000,
  });
  return res.data;
}
