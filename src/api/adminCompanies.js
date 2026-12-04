import { api } from './client';

const adminHeaders = (adminKey) => ({ 'X-Admin-Key': adminKey });

/**
 * @typedef {Object} CompanyRef
 * @property {number} id
 * @property {string} slug
 * @property {string} name
 * @property {string} logoUrl
 * @property {string} [website]
 * @property {boolean} verified
 */

export const adminListCompanies = async (adminKey, params = {}) => {
    const response = await api.get('/api/v1/admin/companies', {
        headers: adminHeaders(adminKey),
        params,
    });
    return response.data;
};

export const adminGetCompany = async (adminKey, id) => {
    const response = await api.get(`/api/v1/admin/companies/${encodeURIComponent(id)}`, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

export const adminCreateCompany = async (adminKey, data) => {
    const response = await api.post('/api/v1/admin/companies', data, {
        headers: adminHeaders(adminKey),
    });
    return response.data;
};

export const adminUpdateCompany = async (adminKey, id, data, ifMatch) => {
    const headers = { ...adminHeaders(adminKey) };
    if (ifMatch) headers['If-Match'] = ifMatch;
    const response = await api.patch(`/api/v1/admin/companies/${encodeURIComponent(id)}`, data, {
        headers,
    });
    return response.data;
};

export const adminDeleteCompany = async (adminKey, id) => {
    await api.delete(`/api/v1/admin/companies/${encodeURIComponent(id)}`, {
        headers: adminHeaders(adminKey),
    });
};

export const adminVerifyCompany = async (adminKey, id) => {
    const response = await api.post(
        `/api/v1/admin/companies/${encodeURIComponent(id)}/verify`,
        {},
        { headers: adminHeaders(adminKey) },
    );
    return response.data;
};

export const adminMatchCompany = async (adminKey, { q, slug, website } = {}) => {
    const response = await api.get('/api/v1/admin/companies/match', {
        headers: adminHeaders(adminKey),
        params: { q, slug, website },
    });
    return response.data;
};

export const adminUploadCompanyLogo = async (adminKey, id, file) => {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post(
        `/api/v1/admin/companies/${encodeURIComponent(id)}/logo`,
        formData,
        {
            headers: { ...adminHeaders(adminKey) },
            timeout: 30_000,
        },
    );
    return response.data;
};

export const adminListAliases = async (adminKey, id) => {
    const response = await api.get(`/api/v1/admin/companies/${encodeURIComponent(id)}/aliases`, {
        headers: adminHeaders(adminKey),
    });
    return response.data?.aliases ?? [];
};

export const adminAddAlias = async (adminKey, id, alias) => {
    const response = await api.post(
        `/api/v1/admin/companies/${encodeURIComponent(id)}/aliases`,
        { alias, source: 'admin' },
        { headers: adminHeaders(adminKey) },
    );
    return response.data;
};

export const adminRemoveAlias = async (adminKey, aliasId) => {
    await api.delete(`/api/v1/admin/companies/aliases/${encodeURIComponent(aliasId)}`, {
        headers: adminHeaders(adminKey),
    });
};

export const adminMergeCompanies = async (adminKey, loserId, intoCompanyId, confirmLoserName) => {
    const response = await api.post(
        `/api/v1/admin/companies/${encodeURIComponent(loserId)}/merge`,
        { intoCompanyId, confirmLoserName },
        { headers: adminHeaders(adminKey) },
    );
    return response.data;
};

export const adminListPendingReview = async (adminKey, params = {}) => {
    const response = await api.get('/api/v1/admin/companies/queue/pending', {
        headers: adminHeaders(adminKey),
        params,
    });
    return response.data;
};

export const adminAuditLog = async (adminKey, id, params = {}) => {
    const response = await api.get(`/api/v1/admin/companies/${encodeURIComponent(id)}/audit`, {
        headers: adminHeaders(adminKey),
        params,
    });
    return response.data;
};

export const adminLogoHistory = async (adminKey, id) => {
    const response = await api.get(`/api/v1/admin/companies/${encodeURIComponent(id)}/logo/history`, {
        headers: adminHeaders(adminKey),
    });
    return response.data?.history ?? [];
};

// --- Bulk endpoints ---

export const adminBulkValidateJobs = async (adminKey, manifest, onProgress) => {
    const response = await api.post('/api/v1/admin/jobs/bulk/validate', manifest, {
        headers: { ...adminHeaders(adminKey), 'Content-Type': 'application/json' },
        timeout: 300_000,
        onUploadProgress: onProgress,
    });
    return response.data;
};

export const adminBulkCreateJobs = async (adminKey, manifest, onProgress) => {
    const response = await api.post('/api/v1/admin/jobs/bulk', manifest, {
        headers: { ...adminHeaders(adminKey), 'Content-Type': 'application/json' },
        timeout: 300_000,
        onUploadProgress: onProgress,
    });
    return response.data;
};

export const adminBulkValidateCompanies = async (adminKey, manifest, logoFiles = {}) => {
    const formData = new FormData();
    formData.append('manifest', new Blob([JSON.stringify(manifest)], { type: 'application/json' }), 'manifest.json');
    Object.entries(logoFiles).forEach(([token, file]) => {
        formData.append(`logo:${token}`, file, file.name);
    });
    const response = await api.post('/api/v1/admin/companies/bulk/validate', formData, {
        headers: adminHeaders(adminKey),
        timeout: 300_000,
    });
    return response.data;
};

export const adminBulkCreateCompanies = async (adminKey, manifest, logoFiles = {}, onProgress) => {
    const formData = new FormData();
    formData.append('manifest', new Blob([JSON.stringify(manifest)], { type: 'application/json' }), 'manifest.json');
    Object.entries(logoFiles).forEach(([token, file]) => {
        formData.append(`logo:${token}`, file, file.name);
    });
    const response = await api.post('/api/v1/admin/companies/bulk', formData, {
        headers: adminHeaders(adminKey),
        timeout: 300_000,
        onUploadProgress: onProgress,
    });
    return response.data;
};

export const adminDownloadBulkJobsTemplate = async (adminKey) => {
    const response = await api.get('/api/v1/admin/jobs/bulk/template', {
        headers: adminHeaders(adminKey),
        responseType: 'blob',
    });
    triggerDownload(response.data, 'bulk-jobs-template.json');
};

export const adminDownloadBulkCompaniesTemplate = async (adminKey) => {
    const response = await api.get('/api/v1/admin/companies/bulk/template', {
        headers: adminHeaders(adminKey),
        responseType: 'blob',
    });
    triggerDownload(response.data, 'bulk-companies-template.json');
};

function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
