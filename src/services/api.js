import axios from 'axios';

// Auth token is held strictly in JS memory (never localStorage or sessionStorage).
let inMemoryToken = null;
let unauthorizedHandler = null;

export function setAuthToken(token) {
  inMemoryToken = token || null;
}

export function getAuthToken() {
  return inMemoryToken;
}

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export const api = axios.create({
  baseURL: "https://bhimaldgserver.onrender.com/api" || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthCheck = url.includes('/auth/me') || url.includes('/auth/super-admin/login') || url.includes('/auth/firm/login') || url.includes('/auth/setup');
    if (status === 401 && !isAuthCheck && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);
