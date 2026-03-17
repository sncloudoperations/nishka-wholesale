import axios from 'axios';
import { toast } from 'react-toastify';
import { getApiUrl } from '../utils/env';

const api = axios.create({
  baseURL: getApiUrl(),
  timeout: 60000, // 60 seconds timeout to accommodate larger transactions or slower network
});

export const getServerUrl = (path = '') => {
  const baseUrl = api.defaults.baseURL.replace('/api', '');

  // Handle relative baseURL like '/api' -> remove '/api' leaves empty string
  const resolvedBase = baseUrl === '' ? (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : '') : baseUrl;

  if (!path) return resolvedBase;
  // Ensure path starts with /
  const cleanPath = path.startsWith('http') ? path : (path.startsWith('/') ? path : `/${path}`);
  if (path.startsWith('http')) return path; // Return as is if already full URL
  return `${resolvedBase}${cleanPath}`;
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
  } else if (!error.response) {
    // Network Error Catch (e.g. ERR_INTERNET_DISCONNECTED)
    if (error.message === 'Network Error' || error.code === 'ERR_NETWORK') {
       if (typeof window !== 'undefined' && navigator.onLine) {
           toast.error('Connection to server lost. The server might be down or restarting.');
       } else {
           toast.error('You are offline. Please check your internet connection.');
       }
    }
  }
  return Promise.reject(error);
});

export default api;
