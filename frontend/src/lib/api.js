import axios from 'axios';

const getBaseURL = () => {
  if (typeof window !== 'undefined') {
    // If accessing via IP (e.g. 192.168.x.x), use that same IP for the backend
    const host = window.location.hostname;
    return `http://${host}:5000/api`;
  }
  return 'http://127.0.0.1:5000/api';
};

const api = axios.create({
  baseURL: getBaseURL(),
});

export const getServerUrl = () => {
  return api.defaults.baseURL.replace('/api', '');
};

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    // Guard against literal "null" or "undefined" strings that might persist in localStorage
    if (token && token !== 'null' && token !== 'undefined') {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Add a response interceptor to handle global 401 errors
api.interceptors.response.use((response) => {
  return response;
}, (error) => {
  if (error.response && error.response.status === 401) {
    // Check if we are not already on the login page to avoid redirect loops
    if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
      console.warn('Unauthorized access detected. Redirecting to login...');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  }
  return Promise.reject(error);
});

export default api;
