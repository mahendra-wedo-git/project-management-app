import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { HttpMethod } from '../types/enums';
import { sessionCache, StorageService } from '../utils/storage';
import { getBaseApi } from './endpoints';

type UnauthorizedCallback = () => void;
let onUnauthorizedHandler: UnauthorizedCallback | null = null;

export function setOnUnauthorizedHandler(cb: UnauthorizedCallback | null): void {
  onUnauthorizedHandler = cb;
}

export function authHeaders(includeCsrf = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (sessionCache.sessionCookie && sessionCache.sessionCookie.length > 0) {
    headers.Cookie = sessionCache.sessionCookie;
    if (includeCsrf && sessionCache.csrfToken && sessionCache.csrfToken.length > 0) {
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

export function parseCookieString(cookieHeader?: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      cookies[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
    }
  }
  return cookies;
}

async function updateCookiesFromResponse(response: AxiosResponse): Promise<void> {
  const rawSetCookie = response.headers?.['set-cookie'];
  const incoming = parseSetCookies(rawSetCookie);
  if (
    !('session-id' in incoming) &&
    !('sessionid' in incoming) &&
    !('csrftoken' in incoming)
  ) {
    return;
  }
  const merged = parseCookieString(sessionCache.sessionCookie);
  Object.assign(merged, incoming);
  const sessionId = merged['session-id'] ?? merged.sessionid;
  if (sessionId && sessionId.length > 0) {
    const cookieStr = Object.entries(merged)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    await StorageService.setSession({
      sessionCookie: cookieStr,
      csrfToken: incoming.csrftoken ?? sessionCache.csrfToken,
      accessToken: sessionId,
    });
  }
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
}

export async function apiRequest<T = any>(
  opts: RequestOptions,
): Promise<AxiosResponse<T>> {
  const method = opts.method ?? HttpMethod.get;
  const hasAuth = opts.hasAuth ?? true;
  const includeCsrf = method !== HttpMethod.get;
  const maxRetries = opts.retries ?? 2;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(hasAuth ? authHeaders(includeCsrf) : {}),
    ...(opts.headers ?? {}),
  };

  const config: AxiosRequestConfig = {
    url: opts.url,
    method,
    headers,
    params: opts.params,
    timeout: opts.timeout ?? 15000,
    ...(opts.hasBody !== false && opts.data !== undefined ? { data: opts.data } : {}),
  };

  let attempt = 0;
  while (true) {
    try {
      const response = await axiosInstance.request<T>(config);
      if (hasAuth) {
        await updateCookiesFromResponse(response);
      }
      return response;
    } catch (err) {
      const axiosErr = err as AxiosError;
      if (axiosErr.response?.status === 401 && hasAuth) {
        await StorageService.clearAuth();
        onUnauthorizedHandler?.();
      }
      if (attempt < maxRetries && isRetryableNetworkError(err)) {
        attempt += 1;
        await sleep(500 * attempt);
        continue;
      }
      throw err;
    }
  }
}

export async function uploadMultipart<T = any>(params: {
  url: string;
  formData: FormData;
  method?: HttpMethod;
}): Promise<AxiosResponse<T>> {
  const method = params.method ?? HttpMethod.post;
  const headers: Record<string, string> = {
    ...authHeaders(true),
    'Content-Type': 'multipart/form-data',
  };
  const response = await axiosInstance.request<T>({
    url: params.url,
    method,
    headers,
    data: params.formData,
    timeout: 30000,
  });
  await updateCookiesFromResponse(response);
  return response;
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
