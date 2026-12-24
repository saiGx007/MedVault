import axios from 'axios';
import { firestoreRequest } from '../services/firestoreApi';

let memoryToken = null;
let onUnauthorizedHandler = null;

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim();
export const IS_SPRING_BOOT_MODE = Boolean(API_BASE_URL);

export function setAuthToken(token) {
  memoryToken = token || null;
}

export function getAuthToken() {
  return memoryToken;
}

export function setUnauthorizedHandler(handler) {
  onUnauthorizedHandler = handler;
}

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
});

axiosClient.interceptors.request.use((config) => {
  if (memoryToken) {
    config.headers.Authorization = `Bearer ${memoryToken}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint = error.config?.url?.includes('/api/auth/');
    if (error.response?.status === 401 && !isAuthEndpoint && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

function dispatch(method, url, data, config) {
  if (IS_SPRING_BOOT_MODE) {
    if (method === 'GET' || method === 'DELETE') {
      return axiosClient[method.toLowerCase()](url, config);
    }
    return axiosClient[method.toLowerCase()](url, data, config);
  }
  return firestoreRequest(method, url, data, config).catch((err) => {
    if (err?.response?.status === 401 && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    return Promise.reject(err);
  });
}

const api = {
  get: (url, config) => dispatch('GET', url, undefined, config),
  post: (url, data, config) => dispatch('POST', url, data, config),
  put: (url, data, config) => dispatch('PUT', url, data, config),
  patch: (url, data, config) => dispatch('PATCH', url, data, config),
  delete: (url, config) => dispatch('DELETE', url, undefined, config),
};

export default api;