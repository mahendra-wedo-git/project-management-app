import axios, { AxiosError, AxiosHeaders } from 'axios';
import {
  apiRequest,
  axiosInstance,
  ensureValidSession,
  isJwtExpiringSoon,
  setOnTokenRefreshedHandler,
  setOnUnauthorizedHandler,
} from '../src/api/httpClient';
import { AuthApi } from '../src/api/authApi';
import { HttpMethod } from '../src/types/enums';
import {
  NATIVE_COOKIE_SESSION,
  sessionCache,
  StorageService,
} from '../src/utils/storage';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64Url(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i += 3) {
    const b1 = str.charCodeAt(i);
    const hasB2 = i + 1 < str.length;
    const hasB3 = i + 2 < str.length;
    const b2 = hasB2 ? str.charCodeAt(i + 1) : 0;
    const b3 = hasB3 ? str.charCodeAt(i + 2) : 0;
    const n = b1 * 65536 + b2 * 256 + b3;
    out += B64[Math.floor(n / 262144) % 64];
    out += B64[Math.floor(n / 4096) % 64];
    out += hasB2 ? B64[Math.floor(n / 64) % 64] : '';
    out += hasB3 ? B64[n % 64] : '';
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function makeJwt(expOffsetSeconds: number): string {
  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encodeBase64Url(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expOffsetSeconds }),
  );
  return `${header}.${payload}.sig`;
}

function makeAxiosError(status: number, url = 'https://example.com/api/test/'): AxiosError {
  const err = new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    { headers: new AxiosHeaders(), url },
    {},
    {
      status,
      statusText: 'Error',
      headers: {},
      config: { headers: new AxiosHeaders(), url },
      data: { detail: 'Unauthorized' },
    },
  );
  return err;
}

describe('httpClient auth persistence & refresh', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    setOnUnauthorizedHandler(null);
    setOnTokenRefreshedHandler(null);
    await StorageService.clearAuth();
  });

  it('detects JWT expiry window accurately', () => {
    expect(isJwtExpiringSoon(makeJwt(30), 60)).toBe(true);
    expect(isJwtExpiringSoon(makeJwt(-10), 60)).toBe(true);
    expect(isJwtExpiringSoon(makeJwt(600), 60)).toBe(false);
    expect(isJwtExpiringSoon('session', 60)).toBe(false);
    expect(isJwtExpiringSoon('opaque-session-id', 60)).toBe(false);
  });

  it('refreshes JWT once for concurrent 401 responses and retries requests', async () => {
    const expiredJwt = makeJwt(-60);
    const freshJwt = makeJwt(3600);
    await StorageService.setTokens({
      accessToken: expiredJwt,
      refreshToken: 'refresh-1',
    });
    // Simulate a request sent just before token expired (or clock skew)
    sessionCache.accessToken = 'non-jwt-or-valid-until-401';

    const onUnauthorized = jest.fn();
    const onRefreshed = jest.fn();
    setOnUnauthorizedHandler(onUnauthorized);
    setOnTokenRefreshedHandler(onRefreshed);

    const requestSpy = jest
      .spyOn(axiosInstance, 'request')
      .mockImplementation(async config => {
        const authHeader = (config.headers as Record<string, string>)?.Authorization;
        if (authHeader === `Bearer ${freshJwt}`) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config: config as any,
            data: { ok: true },
          };
        }
        throw makeAxiosError(401, config.url);
      });

    const postSpy = jest.spyOn(axios, 'post').mockResolvedValueOnce({
      status: 200,
      data: { access: freshJwt, refresh: 'refresh-2' },
    } as any);

    const [r1, r2] = await Promise.all([
      apiRequest({ url: 'https://timely-dev.wedowebapps.in/api/a/', method: HttpMethod.get }),
      apiRequest({ url: 'https://timely-dev.wedowebapps.in/api/b/', method: HttpMethod.get }),
    ]);

    expect(r1.data).toEqual({ ok: true });
    expect(r2.data).toEqual({ ok: true });
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(requestSpy).toHaveBeenCalledTimes(4);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(onRefreshed).toHaveBeenCalledTimes(1);
    expect(sessionCache.accessToken).toBe(freshJwt);
    expect(sessionCache.refreshToken).toBe('refresh-2');
  });

  it('proactively refreshes expiring JWT on ensureValidSession', async () => {
    const expiringJwt = makeJwt(20);
    const freshJwt = makeJwt(3600);
    await StorageService.setTokens({
      accessToken: expiringJwt,
      refreshToken: 'refresh-1',
    });

    const postSpy = jest.spyOn(axios, 'post').mockResolvedValueOnce({
      status: 200,
      data: { access_token: freshJwt, refresh_token: 'refresh-2' },
    } as any);

    const ok = await ensureValidSession();
    expect(ok).toBe(true);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(sessionCache.accessToken).toBe(freshJwt);
  });

  it('does not log out when JWT refresh fails due to transient network/5xx error', async () => {
    await StorageService.setTokens({
      accessToken: 'stale-token',
      refreshToken: 'refresh-1',
    });

    const onUnauthorized = jest.fn();
    setOnUnauthorizedHandler(onUnauthorized);

    jest
      .spyOn(axiosInstance, 'request')
      .mockRejectedValue(makeAxiosError(401));
    jest
      .spyOn(axios, 'post')
      .mockRejectedValue(makeAxiosError(503));

    await expect(
      apiRequest({ url: 'https://timely-dev.wedowebapps.in/api/test/' }),
    ).rejects.toBeDefined();

    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(sessionCache.refreshToken).toBe('refresh-1');
  });

  it('logs out once when JWT refresh token is explicitly rejected with 401', async () => {
    await StorageService.setTokens({
      accessToken: 'stale-token',
      refreshToken: 'expired-refresh',
    });

    const onUnauthorized = jest.fn();
    setOnUnauthorizedHandler(onUnauthorized);

    jest
      .spyOn(axiosInstance, 'request')
      .mockRejectedValue(makeAxiosError(401));
    jest
      .spyOn(axios, 'post')
      .mockRejectedValue(makeAxiosError(401));

    await expect(
      Promise.allSettled([
        apiRequest({ url: 'https://timely-dev.wedowebapps.in/api/1/' }),
        apiRequest({ url: 'https://timely-dev.wedowebapps.in/api/2/' }),
      ]),
    ).resolves.toBeDefined();

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(sessionCache.accessToken).toBeNull();
    expect(sessionCache.refreshToken).toBeNull();
  });

  it('keeps session alive in cookie mode when /api/users/me/ is still valid (e.g. rotated native cookie)', async () => {
    await StorageService.setSession({
      sessionCookie: 'session-id=old-id; csrftoken=csrf-1',
      csrfToken: 'csrf-1',
      accessToken: 'old-id',
    });

    const onUnauthorized = jest.fn();
    setOnUnauthorizedHandler(onUnauthorized);

    jest
      .spyOn(axiosInstance, 'request')
      .mockImplementation(async config => {
        const headers = (config.headers as Record<string, string>) ?? {};
        if (config.url?.endsWith('/api/users/me/')) {
          if (headers.Cookie) {
            return {
              status: 401,
              statusText: 'Unauthorized',
              headers: {},
              config: config as any,
              data: {},
            };
          }
          // Native cookie jar holds valid rotated session cookie
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config: config as any,
            data: { id: 'user-1' },
          };
        }

        if (headers.Cookie) {
          throw makeAxiosError(401, config.url);
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config: config as any,
          data: { items: [1, 2] },
        };
      });

    const res = await apiRequest({
      url: 'https://timely-dev.wedowebapps.in/api/workspaces/demo/projects/',
    });

    expect(res.data).toEqual({ items: [1, 2] });
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(sessionCache.sessionCookie).toBe(NATIVE_COOKIE_SESSION);
  });

  it('logs out once in cookie mode when /api/users/me/ confirms 401', async () => {
    await StorageService.setSession({
      sessionCookie: 'session-id=dead-id; csrftoken=csrf-1',
      csrfToken: 'csrf-1',
      accessToken: 'dead-id',
    });

    const onUnauthorized = jest.fn();
    setOnUnauthorizedHandler(onUnauthorized);

    jest.spyOn(axiosInstance, 'request').mockImplementation(async config => {
      if (config.url?.endsWith('/api/users/me/')) {
        return {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config: config as any,
          data: {},
        };
      }
      throw makeAxiosError(401, config.url);
    });

    await expect(
      apiRequest({
        url: 'https://timely-dev.wedowebapps.in/api/workspaces/demo/projects/',
      }),
    ).rejects.toBeDefined();

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(sessionCache.sessionCookie).toBeNull();
    expect(sessionCache.accessToken).toBeNull();
  });

  it('does not trigger recursive 401 logout from AuthApi.signOut()', async () => {
    await StorageService.setSession({
      sessionCookie: 'session-id=id-1; csrftoken=csrf-1',
      csrfToken: 'csrf-1',
      accessToken: 'id-1',
    });

    const onUnauthorized = jest.fn();
    setOnUnauthorizedHandler(onUnauthorized);

    jest
      .spyOn(axiosInstance, 'request')
      .mockRejectedValue(makeAxiosError(401, 'https://timely-dev.wedowebapps.in/auth/sign-out/'));

    await AuthApi.signOut();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
