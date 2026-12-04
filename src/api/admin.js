import { api as adminApi } from './client';


export const getAdminAnalytics = async (adminKey) => {
    const response = await adminApi.get('/api/v1/admin/analytics', {
        headers: { 'X-Admin-Key': adminKey },
    });
    return response.data;
};
