import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { HttpMethod } from '../types/enums';
import {
  NATIVE_COOKIE_SESSION,
  sessionCache,
  StorageService,
} from '../utils/storage';
import { APIs, getBaseApi } from './endpoints';

type UnauthorizedCallback = () => void | Promise<void>;
type TokenRefreshedCallback = () => void;

let onUnauthorizedHandler: UnauthorizedCallback | null = null;
let onTokenRefreshedHandler: TokenRefreshedCallback | null = null;
let refreshPromise: Promise<
  'refreshed' | 'invalid' | 'unsupported' | 'error'
> | null = null;
let verifySessionPromise: Promise<'valid' | 'invalid' | 'error'> | null = null;
let unauthorizedPromise: Promise<void> | null = null;

export function setOnUnauthorizedHandler(cb: UnauthorizedCallback | null): void {
  onUnauthorizedHandler = cb;
}

export function setOnTokenRefreshedHandler(
  cb: TokenRefreshedCallback | null,
): void {
  onTokenRefreshedHandler = cb;
}

export function authHeaders(includeCsrf = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (sessionCache.sessionCookie && sessionCache.sessionCookie.length > 0) {
    if (sessionCache.sessionCookie !== NATIVE_COOKIE_SESSION) {
      headers.Cookie = sessionCache.sessionCookie;
    }
    if (
      includeCsrf &&
      sessionCache.csrfToken &&
      sessionCache.csrfToken.length > 0
    ) {
      headers['X-CSRFToken'] = sessionCache.csrfToken;
      const base = getBaseApi();
      headers.Referer = base;
      headers.Origin = base;
    }
  } else if (
    sessionCache.accessToken &&
    sessionCache.accessToken.length > 0 &&
    sessionCache.accessToken !== 'session'
  ) {
    headers.Authorization = `Bearer ${sessionCache.accessToken}`;
  }
  return headers;
}

export function parseSetCookies(
  setCookieHeader: string | string[] | undefined,
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!setCookieHeader) return cookies;
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader.split(/,(?=\s*[^;]+=)/);
  for (const header of list) {
    const firstPart = header.split(';')[0]?.trim() ?? '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      cookies[name] = value;
    }
  }
  return cookies;
}

export function parseCookieString(
  cookieHeader?: string | null,
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader || cookieHeader === NATIVE_COOKIE_SESSION) return cookies;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      cookies[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
    }
  }
  return cookies;
}

function isSessionCookieMode(): boolean {
  return Boolean(
    sessionCache.sessionCookie && sessionCache.sessionCookie.length > 0,
  );
}

function isJwtRefreshMode(): boolean {
  return Boolean(
    !isSessionCookieMode() &&
      sessionCache.refreshToken &&
      sessionCache.refreshToken.length > 0,
  );
}

function authCredentialSnapshot(): string {
  return `${sessionCache.accessToken ?? ''}|${sessionCache.sessionCookie ?? ''}`;
}

export async function updateCookiesFromResponse(
  response: AxiosResponse,
): Promise<boolean> {
  if (!isSessionCookieMode()) {
    return false;
  }
  const rawSetCookie = response.headers?.['set-cookie'];
  const incoming = parseSetCookies(rawSetCookie);
  if (
    !('session-id' in incoming) &&
    !('sessionid' in incoming) &&
    !('csrftoken' in incoming)
  ) {
    return false;
  }

  const prevCookie = sessionCache.sessionCookie;
  const prevCsrf = sessionCache.csrfToken;
  const merged = parseCookieString(sessionCache.sessionCookie);
  Object.assign(merged, incoming);
  const sessionId = merged['session-id'] ?? merged.sessionid;

  if (sessionId && sessionId.length > 0) {
    const cookieStr = Object.entries(merged)
      .filter(([, v]) => v.length > 0)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    const nextCsrf =
      incoming.csrftoken && incoming.csrftoken.length > 0
        ? incoming.csrftoken
        : sessionCache.csrfToken;
    if (cookieStr === prevCookie && nextCsrf === prevCsrf) {
      return false;
    }
    await StorageService.setSession({
      sessionCookie: cookieStr,
      csrfToken: nextCsrf,
      accessToken: sessionId,
    });
    return true;
  }

  if (
    sessionCache.sessionCookie === NATIVE_COOKIE_SESSION &&
    incoming.csrftoken &&
    incoming.csrftoken.length > 0 &&
    incoming.csrftoken !== prevCsrf
  ) {
    await StorageService.setSession({
      sessionCookie: NATIVE_COOKIE_SESSION,
      csrfToken: incoming.csrftoken,
      accessToken: 'session',
    });
    return true;
  }

  return false;
}

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64Url(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    let output = '';
    for (let i = 0; i < padded.length; i += 4) {
      const c1 = BASE64_CHARS.indexOf(padded[i]);
      const c2 = BASE64_CHARS.indexOf(padded[i + 1]);
      const c3 = padded[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 2]);
      const c4 = padded[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 3]);
      if (c1 < 0 || c2 < 0) return null;
      const n =
        c1 * 262144 +
        c2 * 4096 +
        (c3 >= 0 ? c3 : 0) * 64 +
        (c4 >= 0 ? c4 : 0);
      output += String.fromCharCode(Math.floor(n / 65536) % 256);
      if (c3 >= 0) output += String.fromCharCode(Math.floor(n / 256) % 256);
      if (c4 >= 0) output += String.fromCharCode(n % 256);
    }
    return output;
  } catch {
    return null;
  }
}

export function isJwtExpiringSoon(
  token: string | null | undefined,
  bufferSeconds = 60,
): boolean {
  if (!token || token === 'session') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) return false;
  try {
    const payload = JSON.parse(decoded);
    if (typeof payload?.exp !== 'number') return false;
    return Date.now() / 1000 >= payload.exp - bufferSeconds;
  } catch {
    return false;
  }
}

export async function refreshAccessToken(): Promise<
  'refreshed' | 'invalid' | 'unsupported' | 'error'
> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refresh = sessionCache.refreshToken;
    if (!refresh) {
      return 'invalid' as const;
    }

    const candidates = [APIs.jwtRefresh, APIs.tokenRefresh];
    let sawNotFound = false;

    for (const url of candidates) {
      try {
        const res = await axios.post(
          url,
          { refresh },
          { timeout: 15000, withCredentials: true },
        );
        const data = res.data;
        if (data && typeof data === 'object' && (data.access || data.access_token)) {
          const nextAccess = String(data.access ?? data.access_token);
          const nextRefresh = String(
            data.refresh ?? data.refresh_token ?? refresh,
          );
          await StorageService.setTokens({
            accessToken: nextAccess,
            refreshToken: nextRefresh,
          });
          onTokenRefreshedHandler?.();
          return 'refreshed' as const;
        }
        return 'invalid' as const;
      } catch (err) {
        if (!axios.isAxiosError(err)) {
          return 'error' as const;
        }
        const status = err.response?.status;
        if (status === 404 || status === 405) {
          sawNotFound = true;
          continue;
        }
        if (status === 400 || status === 401 || status === 403) {
          return 'invalid' as const;
        }
        return 'error' as const;
      }
    }

    return sawNotFound ? ('unsupported' as const) : ('error' as const);
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

export async function verifySessionValid(): Promise<
  'valid' | 'invalid' | 'error'
> {
  if (verifySessionPromise) {
    return verifySessionPromise;
  }

  verifySessionPromise = (async () => {
    try {
      const res = await axiosInstance.request({
        url: APIs.profile,
        method: HttpMethod.get,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(false),
        },
        timeout: 15000,
        withCredentials: true,
        validateStatus: () => true,
      });

      if (res.status >= 200 && res.status < 300) {
        await updateCookiesFromResponse(res);
        if (res.data && typeof res.data === 'object' && res.data.id) {
          return 'valid' as const;
        }
        return 'invalid' as const;
      }
      if (res.status === 401) {
        // Fallback: check whether the native cookie jar holds a rotated HttpOnly session cookie
        if (
          sessionCache.sessionCookie &&
          sessionCache.sessionCookie !== NATIVE_COOKIE_SESSION
        ) {
          const nativeRes = await axiosInstance.request({
            url: APIs.profile,
            method: HttpMethod.get,
            headers: {
              'Content-Type': 'application/json',
            },
            timeout: 15000,
            withCredentials: true,
            validateStatus: () => true,
          });
          if (
            nativeRes.status >= 200 &&
            nativeRes.status < 300 &&
            nativeRes.data &&
            typeof nativeRes.data === 'object' &&
            nativeRes.data.id
          ) {
            await StorageService.setSession({
              sessionCookie: NATIVE_COOKIE_SESSION,
              csrfToken: sessionCache.csrfToken,
              accessToken: 'session',
            });
            await updateCookiesFromResponse(nativeRes);
            return 'valid' as const;
          }
        }
        return 'invalid' as const;
      }
      return 'error' as const;
    } catch {
      return 'error' as const;
    }
  })().finally(() => {
    verifySessionPromise = null;
  });

  return verifySessionPromise;
}

async function triggerUnauthorized(): Promise<void> {
  if (unauthorizedPromise) {
    return unauthorizedPromise;
  }
  if (!sessionCache.accessToken && !sessionCache.sessionCookie) {
    return;
  }

  unauthorizedPromise = (async () => {
    await StorageService.clearAuth();
    await onUnauthorizedHandler?.();
  })().finally(() => {
    unauthorizedPromise = null;
  });

  return unauthorizedPromise;
}

export async function ensureValidSession(): Promise<boolean> {
  if (!sessionCache.accessToken && !sessionCache.sessionCookie) {
    return false;
  }
  if (isJwtRefreshMode() && isJwtExpiringSoon(sessionCache.accessToken)) {
    const result = await refreshAccessToken();
    if (result === 'invalid') {
      await triggerUnauthorized();
      return false;
    }
    return result === 'refreshed';
  }
  return true;
}

function isRetryableNetworkError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  if (err.response) return false;
  return (
    err.code === 'ECONNABORTED' ||
    err.code === 'ETIMEDOUT' ||
    err.code === 'ERR_NETWORK' ||
    err.message.toLowerCase().includes('network') ||
    err.message.toLowerCase().includes('timeout')
  );
}

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(() => resolve(), ms));

export const axiosInstance = axios.create({
  timeout: 15000,
  withCredentials: true,
});

export interface RequestOptions {
  url: string;
  method?: HttpMethod;
  data?: any;
  params?: Record<string, any>;
  hasAuth?: boolean;
  hasBody?: boolean;
  headers?: Record<string, string>;
  timeout?: number;
  retries?: number;
  skipAuthHandling?: boolean;
}

async function executeAuthenticatedRequest<T = any>(params: {
  buildConfig: () => AxiosRequestConfig;
  hasAuth: boolean;
  skipAuthHandling: boolean;
  maxRetries: number;
}): Promise<AxiosResponse<T>> {
  const { buildConfig, hasAuth, skipAuthHandling, maxRetries } = params;

  if (
    hasAuth &&
    !skipAuthHandling &&
    isJwtRefreshMode() &&
    isJwtExpiringSoon(sessionCache.accessToken)
  ) {
    const proactive = await refreshAccessToken();
    if (proactive === 'invalid') {
      await triggerUnauthorized();
    }
  }

  let networkAttempt = 0;
  let authRetryDone = false;

  while (true) {
    const usedAuthKey = authCredentialSnapshot();
    try {
      const response = await axiosInstance.request<T>(buildConfig());
      if (hasAuth) {
        await updateCookiesFromResponse(response);
      }
      return response;
    } catch (err) {
      const axiosErr = err as AxiosError;
      if (hasAuth && axiosErr.response) {
        await updateCookiesFromResponse(axiosErr.response);
      }

      if (axiosErr.response?.status === 401 && hasAuth && !skipAuthHandling) {
        if (!authRetryDone) {
          authRetryDone = true;

          if (isJwtRefreshMode()) {
            if (authCredentialSnapshot() !== usedAuthKey) {
              continue;
            }
            const refreshResult = await refreshAccessToken();
            if (refreshResult === 'refreshed') {
              continue;
            }
            if (
              refreshResult === 'invalid' ||
              refreshResult === 'unsupported'
            ) {
              await triggerUnauthorized();
            }
            throw err;
          }

          if (isSessionCookieMode()) {
            if (authCredentialSnapshot() !== usedAuthKey) {
              continue;
            }
            const sessionStatus = await verifySessionValid();
            if (sessionStatus === 'valid') {
              if (authCredentialSnapshot() !== usedAuthKey) {
                continue;
              }
              throw err;
            }
            if (sessionStatus === 'invalid') {
              await triggerUnauthorized();
            }
            throw err;
          }

          await triggerUnauthorized();
        }
        throw err;
      }

      if (networkAttempt < maxRetries && isRetryableNetworkError(err)) {
        networkAttempt += 1;
        await sleep(500 * networkAttempt);
        continue;
      }
      throw err;
    }
  }
}

export async function apiRequest<T = any>(
  opts: RequestOptions,
): Promise<AxiosResponse<T>> {
  const method = opts.method ?? HttpMethod.get;
  const hasAuth = opts.hasAuth ?? true;
  const includeCsrf = method !== HttpMethod.get;
  const maxRetries = opts.retries ?? 2;
  const skipAuthHandling = opts.skipAuthHandling ?? false;

  return executeAuthenticatedRequest<T>({
    hasAuth,
    skipAuthHandling,
    maxRetries,
    buildConfig: () => ({
      url: opts.url,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(hasAuth ? authHeaders(includeCsrf) : {}),
        ...(opts.headers ?? {}),
      },
      params: opts.params,
      timeout: opts.timeout ?? 15000,
      withCredentials: true,
      ...(opts.hasBody !== false && opts.data !== undefined
        ? { data: opts.data }
        : {}),
    }),
  });
}

export async function uploadMultipart<T = any>(params: {
  url: string;
  formData: FormData;
  method?: HttpMethod;
}): Promise<AxiosResponse<T>> {
  const method = params.method ?? HttpMethod.post;

  return executeAuthenticatedRequest<T>({
    hasAuth: true,
    skipAuthHandling: false,
    maxRetries: 0,
    buildConfig: () => ({
      url: params.url,
      method,
      headers: {
        ...authHeaders(true),
        'Content-Type': 'multipart/form-data',
      },
      data: params.formData,
      timeout: 30000,
      withCredentials: true,
    }),
  });
}

export function extractErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError(err)) {
    const data: any = err.response?.data;
    if (data && typeof data === 'object') {
      if (typeof data.error === 'string') return data.error;
      if (typeof data.detail === 'string') return data.detail;
      if (typeof data.message === 'string') return data.message;
      if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
        return String(data.non_field_errors[0]);
      }
      const firstVal = Object.values(data)[0];
      if (Array.isArray(firstVal) && firstVal.length) return String(firstVal[0]);
      if (typeof firstVal === 'string') return firstVal;
    }
    if (typeof data === 'string' && data.length > 0 && data.length < 300) {
      return data;
    }
    if (err.message) return err.message;
  } else if (err instanceof Error) {
    return err.message.replace(/^Exception:\s*/i, '');
  }
  return fallback;
}
