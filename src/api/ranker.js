import { api } from './client';

const rankerHeaders = (adminKey) => ({ 'X-Admin-Key': adminKey });

export const getRankings = async (adminKey, params = {}) => {
    const response = await api.get('/api/v1/admin/ranker/rankings', {
        headers: rankerHeaders(adminKey),
        params,
    });
    return response.data;
};

export const getScore = async (adminKey, userId) => {
    const response = await api.get(`/api/v1/admin/ranker/score/${encodeURIComponent(userId)}`, {
        headers: rankerHeaders(adminKey),
    });
    return response.data;
};

export const reprocessUser = async (adminKey, userId) => {
    const response = await api.post(`/api/v1/admin/ranker/reprocess/${encodeURIComponent(userId)}`, null, {
        headers: rankerHeaders(adminKey),
    });
    return response.data;
};

export const reprocessAll = async (adminKey) => {
    const response = await api.post('/api/v1/admin/ranker/reprocess-all', null, {
        headers: rankerHeaders(adminKey),
    });
    return response.data;
};

export const getJobs = async (adminKey, params = {}) => {
    const response = await api.get('/api/v1/admin/ranker/jobs', {
        headers: rankerHeaders(adminKey),
        params,
    });
    return response.data;
};

export const getRankerStats = async (adminKey) => {
    const response = await api.get('/api/v1/admin/ranker/stats', {
        headers: rankerHeaders(adminKey),
    });
    return response.data;
};

export const exportCSV = async (adminKey, params = {}) => {
    const response = await api.get('/api/v1/admin/ranker/export', {
        headers: rankerHeaders(adminKey),
        params,
        responseType: 'blob',
    });
    return response.data;
};
