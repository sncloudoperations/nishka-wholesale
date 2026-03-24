import axios from 'axios';
import { toast } from 'react-toastify';
import { getApiUrl } from '../utils/env';

// --- API ENHANCEMENTS ---
const inflightRequests = new Map();
const apiCache = new Map();
const DEFAULT_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Simple debounce implementation
 */
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

const api = axios.create({
  baseURL: getApiUrl(),
  timeout: 60000,
});

export const getServerUrl = (path = '') => {
  const baseUrl = api.defaults.baseURL.replace('/api', '');
  const resolvedBase = baseUrl === '' ? (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : '') : baseUrl;

  if (!path) return resolvedBase;
  const cleanPath = path.startsWith('http') ? path : (path.startsWith('/') ? path : `/${path}`);
  if (path.startsWith('http')) return path;
  return `${resolvedBase}${cleanPath}`;
};

// Request Interceptor: Auth + Deduplication
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token && token !== 'null' && token !== 'undefined') {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  // Deduplication for GET requests
  if (config.method === 'get') {
    const requestKey = `${config.method}:${config.url}:${JSON.stringify(config.params || {})}`;
    if (inflightRequests.has(requestKey)) {
      return Promise.reject({ __isDeduplicated: true, promise: inflightRequests.get(requestKey) });
    }
    // We don't store it here because axios hasn't started the request yet.
    // We'll handle it in a wrapper or just use the current approach.
    // Actually, it's better to wrap the api.get call.
  }

  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response Interceptor: 401, 429 (Backoff), and Network Errors
api.interceptors.response.use((response) => {
  return response;
}, async (error) => {
  const { config, response } = error;

  // Handle 401 Unauthorized
  if (response && response.status === 401) {
    if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
      console.warn('Unauthorized access detected. Redirecting to login...');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }

  // Handle 429 Too Many Requests (Exponential Backoff)
  if (response && response.status === 429 && config && !config.__isRetry) {
    config.__retryCount = config.__retryCount || 0;
    const MAX_RETRIES = 3;

    if (config.__retryCount < MAX_RETRIES) {
      config.__retryCount += 1;
      config.__isRetry = true;
      
      // Get delay from Retry-After header or use exponential backoff
      const retryAfter = response.headers['retry-after'];
      const delay = retryAfter ? parseInt(retryAfter) * 1000 : Math.pow(2, config.__retryCount) * 1000;
      
      console.warn(`Rate limited (429). Retrying in ${delay}ms... (Attempt ${config.__retryCount}/${MAX_RETRIES})`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
      return api(config);
    } else {
       toast.error('The server is currently overloaded. Please try again in 15 minutes.');
    }
  }

  // Handle Network Errors
  if (!response) {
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

/**
 * Cached GET request helper
 */
api.getWithCache = async (url, config = {}, ttl = DEFAULT_CACHE_TTL) => {
  const cacheKey = `${url}:${JSON.stringify(config.params || {})}`;
  const cached = apiCache.get(cacheKey);

  if (cached && (Date.now() - cached.timestamp < ttl)) {
    return cached.data;
  }

  // Deduplicate in-flight requests
  if (inflightRequests.has(cacheKey)) {
    return inflightRequests.get(cacheKey);
  }

  const requestPromise = api.get(url, config).then(res => {
    apiCache.set(cacheKey, { data: res, timestamp: Date.now() });
    inflightRequests.delete(cacheKey);
    return res;
  }).catch(err => {
    inflightRequests.delete(cacheKey);
    throw err;
  });

  inflightRequests.set(cacheKey, requestPromise);
  return requestPromise;
};

/**
 * Clear specific cache or all cache
 */
api.clearCache = (url = null) => {
  if (url) {
    for (const key of apiCache.keys()) {
      if (key.startsWith(url)) apiCache.delete(key);
    }
  } else {
    apiCache.clear();
  }
};

export default api;
