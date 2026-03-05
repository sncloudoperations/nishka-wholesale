import apiClient from './apiClient';

export const login = async (username, password) => {
    try {
        const response = await apiClient.post('/auth/login', { username, password });
        return response.data;
    } catch (error) {
        throw error.response?.data?.message || 'Login failed';
    }
};

export const getProfile = async () => {
    try {
        const response = await apiClient.get('/auth/profile');
        return response.data;
    } catch (error) {
        throw error.response?.data?.message || 'Failed to fetch profile';
    }
};
