import { Capacitor } from '@capacitor/core';
import axios from 'axios';
import { toast } from 'sonner';

// ── 로그인 토큰 보관 ──
// 웹에서는 액세스 토큰(30분)을 메모리에만 둔다. 브라우저 저장소에 두면 주입된 스크립트(XSS)가 읽어 갈 수 있기 때문이다.
// 새로고침·새 탭에서는 자바스크립트가 읽을 수 없는 httpOnly 리프레시 쿠키로 조용히 새 토큰을 받는다.
// 저장소에는 "로그인 유지 중"이라는 표시만 남긴다 (로그인 유지 체크 시 localStorage, 아니면 sessionStorage).
// 앱(안드로이드·iOS)은 웹뷰의 교차 사이트 쿠키 제한 때문에 기존처럼 기기 저장소에 토큰을 둔다.
const SESSION_FLAG = 'kuji_session';
const isNativeApp = Capacitor.isNativePlatform();
let memoryToken: string | null = null;

const validToken = (value: string | null) => (value && value !== 'undefined' && value !== 'null' ? value : null);
const legacyToken = () => validToken(localStorage.getItem('token')) || validToken(sessionStorage.getItem('token'));

export const getToken = (): string | null => (isNativeApp ? legacyToken() : memoryToken);

/** 로그인·토큰 갱신 후 토큰을 보관한다. remember 가 false 면 브라우저를 닫을 때 로그인 유지 표시도 사라진다. */
export const setToken = (token: string, remember = true): void => {
  if (isNativeApp) {
    (remember ? sessionStorage : localStorage).removeItem('token');
    (remember ? localStorage : sessionStorage).setItem('token', token);
    return;
  }
  memoryToken = token;
  localStorage.removeItem('token');
  sessionStorage.removeItem('token');
  (remember ? sessionStorage : localStorage).removeItem(SESSION_FLAG);
  (remember ? localStorage : sessionStorage).setItem(SESSION_FLAG, '1');
};

/** 로그아웃·세션 만료 시 토큰과 로그인 유지 표시를 모두 지운다. */
export const clearToken = (): void => {
  memoryToken = null;
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem('token');
    storage.removeItem(SESSION_FLAG);
  }
};

const rememberedSession = () => localStorage.getItem(SESSION_FLAG) === '1';

// Auto-detect environment: DEV uses proxy (empty string), PROD uses real domain
export const BASE_URL = import.meta.env.DEV ? '' : 'https://kujishop.shop';

// Create axios instance with credentials
const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || BASE_URL,
  withCredentials: true,
});

// Helper to get CSRF token from cookies (double submit cookie pattern)
const getCsrfTokenFromCookie = () => {
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : undefined;
};

// Request interceptor: add X‑CSRF‑Token header for state‑changing requests
axiosInstance.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const token = getCsrfTokenFromCookie();
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  // Add Authorization header if token is stored
  const token = getToken();
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

// 동시에 만료된 요청들은 하나의 갱신 요청을 공유합니다.
let refreshRequest: Promise<string> | null = null;
let logoutRequest: Promise<void> | null = null;

// 리프레시 토큰은 쓸 때마다 새로 바뀌므로(회전), 여러 탭이 동시에 갱신하면 서로를 로그아웃시킬 수 있다.
// 브라우저 잠금(Web Locks)으로 탭 사이의 갱신을 한 번에 하나씩만 진행한다.
type LockManagerLike = { request: <R>(name: string, callback: () => Promise<R>) => Promise<R> };
const withRefreshLock = <T,>(task: () => Promise<T>): Promise<T> => {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManagerLike }).locks : undefined;
  return locks ? locks.request<T>('kuji-token-refresh', task) : task();
};

const refreshAccessToken = (options: { silent?: boolean } = {}): Promise<string> => {
  if (!refreshRequest) {
    const remember = isNativeApp ? Boolean(validToken(localStorage.getItem('token'))) : rememberedSession();
    refreshRequest = withRefreshLock(() => axios.post<string | { token?: string }>(
      `${import.meta.env.VITE_API_BASE_URL || BASE_URL}/api/members/refresh`,
      {},
      { withCredentials: true },
    )).then(({ data }) => {
      const token = typeof data === 'string' ? data : data.token;
      if (!token) throw new Error('로그인 토큰을 갱신하지 못했습니다.');
      setToken(token, remember);
      return token;
    }).catch((error) => {
      clearToken();
      if (!options.silent) toast.error('로그인이 만료되었습니다. 다시 로그인해주세요.');
      throw error;
    }).finally(() => {
      refreshRequest = null;
    });
  }
  return refreshRequest;
};

/**
 * 앱 시작 시 한 번 호출한다. 로그인 유지 표시가 있으면 리프레시 쿠키로 새 액세스 토큰을 받아 메모리에 둔다.
 * 예전 버전이 저장소에 남긴 토큰은 메모리로 옮기고 저장소에서 지운다.
 */
export const restoreSession = async (): Promise<void> => {
  if (isNativeApp) return;
  const legacy = legacyToken();
  if (legacy) {
    const remember = Boolean(validToken(localStorage.getItem('token')));
    setToken(legacy, remember);
    return;
  }
  if (localStorage.getItem(SESSION_FLAG) !== '1' && sessionStorage.getItem(SESSION_FLAG) !== '1') return;
  await refreshAccessToken({ silent: true }).catch(() => undefined);
};

// 갱신 중인 요청을 먼저 마친 뒤 서버 세션을 폐기해 토큰이 다시 저장되는 경쟁을 막습니다.
export const logoutSession = (): Promise<void> => {
  if (!logoutRequest) {
    logoutRequest = (async () => {
      await refreshRequest?.catch(() => undefined);
      const deviceId = localStorage.getItem('kuji_device_id');
      const requestLogout = () => axiosInstance.post('/api/members/logout', { deviceId });
      try {
        await requestLogout();
      } catch (error) {
        if (!axios.isAxiosError(error) || error.response?.status !== 401 || !getToken()) {
          throw error;
        }
        // 만료된 액세스 토큰도 갱신 후 즉시 폐기할 수 있도록 로그아웃 흐름에서만 재시도합니다.
        await refreshAccessToken();
        await requestLogout();
      }
      clearToken();
      localStorage.removeItem('fcm_token');
    })().finally(() => {
      logoutRequest = null;
    });
  }
  return logoutRequest;
};

// Response interceptor: auto‑refresh on 401 (unauthorized)
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    if (error?.response?.status === 401 && originalRequest && !originalRequest._retry && getToken() && !logoutRequest) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshAccessToken();
        if (logoutRequest) throw new Error('로그아웃 중이므로 요청을 다시 보내지 않습니다.');
        // Retry original request with new token
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    // 글로벌 에러 메시지 정제: 백엔드에서 넘겨주는 JSON 에러 메시지가 있다면 최우선으로 적용
    // 없다면 브라우저 기본 에러(Network Error, Request failed with status 401 등) 대신 한글 안내 문구 적용
    if (error?.response?.data?.message) {
      error.message = error.response.data.message;
    } else if (error?.response?.status === 403) {
      error.message = '이 작업을 수행할 권한이 없습니다.';
    } else if (error?.response?.status === 401) {
      error.message = '로그인이 필요합니다. 다시 로그인해 주세요.';
    } else if (error?.response?.status === 404) {
      error.message = '요청한 내용을 찾을 수 없습니다.';
    } else if (error?.message?.includes('status code') || error?.message?.includes('Network Error')) {
      error.message = '서버 통신 중 오류가 발생했습니다.';
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
