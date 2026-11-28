import axios from 'axios';
import { Platform } from 'react-native';
import { API_URL, ANGELPAGE_APP_KEY } from '@env';

function resolveApiBase(url: string) {
  const base = url || 'https://api.angelpage.shop/api';
  // The Android emulator reaches the computer through 10.0.2.2, not localhost.
  if (Platform.OS === 'android') {
    return base
      .replace('://localhost', '://10.0.2.2')
      .replace('://127.0.0.1', '://10.0.2.2');
  }
  return base;
}

export const apiBase = resolveApiBase(API_URL);

export const api = axios.create({
  baseURL: apiBase,
  timeout: 30000,
});

let accessToken = '';
let refreshToken = '';
let refreshing: Promise<string | null> | null = null;
let onSessionEnd: (() => void) | null = null;

export function bindSessionEnd(handler: () => void) {
  onSessionEnd = handler;
}

export function setApiTokens(access: string, refresh = refreshToken) {
  accessToken = access || '';
  refreshToken = refresh || '';
}

export function errorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const body = data as {
        message?: string;
        error?: string;
        errors?: { msg?: string }[];
      };
      const detail = body.errors?.map(item => item.msg).find(Boolean);
      if (detail) return detail;
      if (body.message || body.error)
        return body.message || body.error || fallback;
    }
    if (!error.response) {
      return 'We could not connect. Check your internet connection and try again.';
    }
    if (error.response.status === 429)
      return 'Please wait a moment before trying again.';
    if (error.response.status >= 500)
      return 'Angelpage is temporarily unavailable. Please try again shortly.';
    if (error.response.status === 401)
      return 'Please sign in again to continue.';
    if (error.response.status === 403)
      return 'Your account does not have access to this action.';
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function listOf<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && key in data) {
    const value = (data as Record<string, unknown>)[key];
    if (Array.isArray(value)) return value as T[];
  }
  return [];
}

api.interceptors.request.use(config => {
  config.headers = config.headers || {};
  if (ANGELPAGE_APP_KEY) {
    config.headers['X-Angelpage-App-Key'] = ANGELPAGE_APP_KEY;
  }
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  async error => {
    const original = error.config as
      | { _retry?: boolean; url?: string }
      | undefined;
    const status = error.response?.status;
    if (
      status !== 401 ||
      !original ||
      original._retry ||
      !refreshToken ||
      original.url?.includes('/auth/refresh')
    ) {
      return Promise.reject(error);
    }
    original._retry = true;
    if (!refreshing) {
      refreshing = api
        .post('/auth/refresh', { refreshToken })
        .then(response => {
          const next = String(response.data?.token || '');
          if (!next) throw new Error('Session ended');
          setApiTokens(next, refreshToken);
          return next;
        })
        .catch(refreshError => {
          setApiTokens('', '');
          onSessionEnd?.();
          throw refreshError;
        })
        .finally(() => {
          refreshing = null;
        });
    }
    const next = await refreshing;
    if (!next) return Promise.reject(error);
    original && (error.config.headers.Authorization = `Bearer ${next}`);
    return api.request(error.config);
  },
);
