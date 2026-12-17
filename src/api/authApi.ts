import axios from 'axios';
import { APIs, getBaseApi } from './endpoints';
import { apiRequest, parseSetCookies } from './httpClient';
import { HttpMethod } from '../types/enums';
import { StorageService } from '../utils/storage';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  '5000': 'Instance not configured. Please contact your administrator.',
  '5005': 'Invalid email. Please try again.',
  '5010': 'Email required. Please try again.',
  '5016': 'Magic link login disabled. Please contact your administrator.',
  '5018': 'Password login disabled. Please contact your administrator.',
  '5019': 'User account deactivated. Please contact your administrator.',
  '5020': 'Invalid password. Please try again.',
  '5025': 'SMTP not configured. Please contact your administrator.',
  '5030': 'User already exists. Please sign in instead.',
  '5035': 'Authentication failed. Please try again.',
  '5040': 'Email and password required. Please try again.',
  '5045': 'Invalid email. Please try again.',
  '5050': 'Invalid email. Please try again.',
  '5055': 'Email and code required. Please try again.',
  '5060': 'No account found. Please create one first.',
  '5065': 'Please enter a valid password and try again.',
  '5070': 'Email and password required. Please try again.',
  '5075': 'Invalid email. Please try again.',
  '5080': 'Invalid email. Please try again.',
  '5085': 'Email and code required. Please try again.',
  '5090': 'Invalid magic code. Please try again.',
  '5092': 'Invalid magic code. Please try again.',
  '5095': 'Expired magic code. Please try again.',
  '5097': 'Expired magic code. Please try again.',
  '5100': 'Expired magic code. Please try again.',
  '5102': 'Expired magic code. Please try again.',
  '5900': 'Too many attempts. Please try again later.',
};

function formEncode(fields: Record<string, string>): string {
  return Object.entries(fields)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

async function fetchCsrfToken(): Promise<{
  formToken: string;
  cookieToken: string;
}> {
  const response = await axios.get(APIs.getCsrfToken, { timeout: 15000 });
  const cookies = parseSetCookies(response.headers?.['set-cookie']);
  const formToken =
    response.data && typeof response.data === 'object' && response.data.csrf_token
      ? String(response.data.csrf_token)
      : cookies.csrftoken ?? '';
  const cookieToken = cookies.csrftoken ?? formToken;
  if (!formToken) {
    throw new Error('Failed to obtain CSRF token.');
  }
  return { formToken, cookieToken };
}

async function submitCsrfAuthForm(
  url: string,
  fields: Record<string, string>,
): Promise<void> {
  const { formToken, cookieToken } = await fetchCsrfToken();
  const base = getBaseApi();
  const response = await axios.post(
    url,
    formEncode({
      ...fields,
      csrfmiddlewaretoken: formToken,
    }),
    {
      timeout: 15000,
      maxRedirects: 0,
      validateStatus: status => status >= 200 && status < 400,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: `csrftoken=${cookieToken}`,
        Referer: base,
        Origin: base,
      },
    },
  );

  const location = response.headers?.location as string | undefined;
  if (location) {
    const queryIdx = location.indexOf('?');
    if (queryIdx !== -1) {
      const qs = location.slice(queryIdx + 1);
      const match = qs.match(/(?:^|&)error_code=([^&]+)/);
      if (match?.[1]) {
        const code = decodeURIComponent(match[1]);
        throw new Error(
          AUTH_ERROR_MESSAGES[code] ?? `Authentication failed (code ${code}).`,
        );
      }
    }
  }

  const cookies = parseSetCookies(response.headers?.['set-cookie']);
  const sessionId = cookies['session-id'] ?? cookies.sessionid;
  if (!sessionId) {
    if (response.data && typeof response.data === 'object' && response.data.access_token) {
      await StorageService.setTokens({
        accessToken: String(response.data.access_token),
        refreshToken: String(response.data.refresh_token ?? ''),
      });
      return;
    }
    throw new Error('Authentication failed. Please check your credentials.');
  }

  const sessionCookieName = 'session-id' in cookies ? 'session-id' : 'sessionid';
  const latestCsrf = cookies.csrftoken ?? cookieToken;
  const sessionCookie = latestCsrf
    ? `${sessionCookieName}=${sessionId}; csrftoken=${latestCsrf}`
    : `${sessionCookieName}=${sessionId}`;

  await StorageService.setSession({
    sessionCookie,
    csrfToken: latestCsrf,
    accessToken: sessionId,
  });
}

export const AuthApi = {
  async sendMagicCode(email: string): Promise<any> {
    const res = await apiRequest({
      url: APIs.generateMagicLink,
      method: HttpMethod.post,
      hasAuth: false,
      data: { email },
    });
    return res.data;
  },

  async validateMagicCode(params: {
    email: string;
    token: string;
  }): Promise<void> {
    await submitCsrfAuthForm(APIs.magicValidate, {
      email: params.email,
      code: params.token,
    });
  },

  async signInWithEmailAndPassword(params: {
    email: string;
    password: string;
  }): Promise<void> {
    let loggedInWithJwt = false;
    try {
      const formData = new FormData();
      formData.append('email', params.email);
      formData.append('password', params.password);
      const jwtRes = await axios.post(APIs.jwtLogin, formData, {
        timeout: 15000,
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (
        jwtRes.data &&
        typeof jwtRes.data === 'object' &&
        (jwtRes.data.access || jwtRes.data.access_token)
      ) {
        const access = String(jwtRes.data.access ?? jwtRes.data.access_token);
        const refresh = String(
          jwtRes.data.refresh ?? jwtRes.data.refresh_token ?? '',
        );
        await StorageService.setTokens({
          accessToken: access,
          refreshToken: refresh,
        });
        loggedInWithJwt = true;
      }
    } catch (jwtErr: any) {
      if (jwtErr?.response?.status !== 404) {
        throw jwtErr;
      }
    }

    if (!loggedInWithJwt) {
      await submitCsrfAuthForm(APIs.signIn, {
        email: params.email,
        password: params.password,
      });
    }
  },

  async signUpWithEmailAndPassword(params: {
    email: string;
    password: string;
  }): Promise<void> {
    await submitCsrfAuthForm(APIs.signUp, {
      email: params.email,
      password: params.password,
    });
  },

  async googleAuth(payload: {
    clientId: string | null;
    credential: string | null;
    medium: string;
  }): Promise<void> {
    const res = await apiRequest({
      url: APIs.googleAuth,
      method: HttpMethod.post,
      hasAuth: false,
      data: payload,
    });
    await StorageService.setTokens({
      accessToken: String(res.data.access_token),
      refreshToken: String(res.data.refresh_token ?? ''),
    });
  },

  async sendForgotCode(email: string): Promise<void> {
    await apiRequest({
      url: APIs.sendForgotPassCode,
      method: HttpMethod.post,
      hasAuth: false,
      data: { email },
    });
  },

  async resetPassword(params: {
    password: string;
    token: string;
    uid?: string;
  }): Promise<void> {
    await apiRequest({
      url: APIs.resetPassword(params.uid ?? params.token, params.token),
      method: HttpMethod.post,
      hasAuth: false,
      data: {
        new_password: params.password,
        confirm_password: params.password,
      },
    });
  },

  async signOut(): Promise<void> {
    try {
      await apiRequest({
        url: APIs.signOut,
        method: HttpMethod.post,
        hasAuth: true,
        data: {},
      });
    } catch {}
  },
};
