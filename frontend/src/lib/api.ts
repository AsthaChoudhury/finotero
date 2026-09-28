import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

// Single axios instance for every backend call. Attaches the access token,
// and on an auth failure tries one refresh (the backend rotates the refresh
// token) before retrying the request once.

const ACCESS_KEY = 'finotero_token';
const REFRESH_KEY = 'finotero_refresh_token';

export const tokens = {
  access: (): string | null => safeGet(ACCESS_KEY),
  refresh: (): string | null => safeGet(REFRESH_KEY),
  set(access: string, refresh: string | null) {
    safeSet(ACCESS_KEY, access);
    if (refresh) safeSet(REFRESH_KEY, refresh);
  },
  clear() {
    safeSet(ACCESS_KEY, null);
    safeSet(REFRESH_KEY, null);
  },
};

function safeGet(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function safeSet(k: string, v: string | null) {
  try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ }
}

// AuthContext subscribes so a dead session (refresh failed) signs the user out.
const authFailureListeners = new Set<() => void>();
export const onAuthFailure = (cb: () => void) => {
  authFailureListeners.add(cb);
  return () => { authFailureListeners.delete(cb); };
};

export const api = axios.create({ baseURL: '/' });

api.interceptors.request.use((config) => {
  const t = tokens.access();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

// Most controllers wrap payloads in ApiResponse<T> { success, message, data }.
export interface ApiEnvelope<T> { success: boolean; message: string; data: T; timestamp: string }
export const unwrap = <T,>(body: ApiEnvelope<T>): T => body.data;

let refreshing: Promise<string> | null = null;

const refreshAccessToken = async (): Promise<string> => {
  const rt = tokens.refresh();
  if (!rt) throw new Error('No refresh token');
  // Bare axios, not `api`, so this call can't recurse into the interceptor.
  const res = await axios.post<ApiEnvelope<{ token: string; refreshToken: string | null }>>(
    '/api/auth/refresh', { refreshToken: rt },
  );
  const { token, refreshToken } = res.data.data;
  tokens.set(token, refreshToken);
  return token;
};

const NO_REFRESH = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'];

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
  const status = error.response?.status;
  // Spring Security with no entry point configured answers 403 (not 401) for
  // a missing/expired token, so both trigger one refresh attempt. A real
  // permission 403 just fails again after the retry and is rejected normally.
  if (!original || original._retried || (status !== 401 && status !== 403)
      || NO_REFRESH.some((p) => original.url?.startsWith(p)) || !tokens.refresh()) {
    throw error;
  }
  original._retried = true;
  try {
    refreshing ??= refreshAccessToken().finally(() => { refreshing = null; });
    const t = await refreshing;
    original.headers.Authorization = `Bearer ${t}`;
    return api(original);
  } catch {
    tokens.clear();
    authFailureListeners.forEach((cb) => cb());
    throw error;
  }
});

// Human-readable message from a backend error (ApiResponse.message) or a network failure.
export const errorMessage = (err: unknown, fallback = 'Something went wrong.'): string => {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: string } | undefined)?.message;
    if (msg) return msg;
    if (!err.response) return 'Cannot reach the server. Is the backend running?';
  }
  return err instanceof Error && err.message ? err.message : fallback;
};
