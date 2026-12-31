import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CustomThemeColors } from '../types/models';
import { DEFAULT_CUSTOM_THEME, THEME_KEYS } from '../theme/themeManager';

export const NATIVE_COOKIE_SESSION = '__native_cookie__';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  SESSION_COOKIE: 'session_cookie',
  CSRF_TOKEN: 'csrf_token',
  USER_ID: 'user_id',
  SELECTED_THEME: 'selected-theme',
  PRIMARY: 'primary',
  BACKGROUND: 'background',
  TEXT: 'text',
  SIDEBAR_BACKGROUND: 'sidebarBackground',
  SIDEBAR_TEXT: 'sidebarText',
  BASE_API_OVERRIDE: 'base_api_override',
} as const;

export interface AuthSessionState {
  accessToken: string | null;
  refreshToken: string | null;
  sessionCookie: string | null;
  csrfToken: string | null;
  userId: string | null;
  baseApiOverride: string | null;
}

class MemorySessionCache {
  accessToken: string | null = null;
  refreshToken: string | null = null;
  sessionCookie: string | null = null;
  csrfToken: string | null = null;
  userId: string | null = null;
  baseApiOverride: string | null = null;
}

export const sessionCache = new MemorySessionCache();

export const StorageService = {
  async loadSession(): Promise<AuthSessionState> {
    const map = await AsyncStorage.getMany([
      STORAGE_KEYS.ACCESS_TOKEN,
      STORAGE_KEYS.REFRESH_TOKEN,
      STORAGE_KEYS.SESSION_COOKIE,
      STORAGE_KEYS.CSRF_TOKEN,
      STORAGE_KEYS.USER_ID,
      STORAGE_KEYS.BASE_API_OVERRIDE,
    ]);
    let accessToken = map[STORAGE_KEYS.ACCESS_TOKEN] ?? null;
    const sessionCookie = map[STORAGE_KEYS.SESSION_COOKIE] ?? null;
    if ((!accessToken || accessToken.length === 0) && sessionCookie) {
      accessToken = 'session';
    }
    sessionCache.accessToken = accessToken;
    sessionCache.refreshToken = map[STORAGE_KEYS.REFRESH_TOKEN] ?? null;
    sessionCache.sessionCookie = sessionCookie;
    sessionCache.csrfToken = map[STORAGE_KEYS.CSRF_TOKEN] ?? null;
    sessionCache.userId = map[STORAGE_KEYS.USER_ID] ?? null;
    sessionCache.baseApiOverride = map[STORAGE_KEYS.BASE_API_OVERRIDE] ?? null;

    return {
      accessToken: sessionCache.accessToken,
      refreshToken: sessionCache.refreshToken,
      sessionCookie: sessionCache.sessionCookie,
      csrfToken: sessionCache.csrfToken,
      userId: sessionCache.userId,
      baseApiOverride: sessionCache.baseApiOverride,
    };
  },

  async setSession(params: {
    sessionCookie: string;
    csrfToken?: string | null;
    accessToken?: string | null;
  }): Promise<void> {
    const nextCsrf = params.csrfToken ?? sessionCache.csrfToken;
    const nextAccess =
      params.accessToken ?? sessionCache.accessToken ?? 'session';

    sessionCache.sessionCookie = params.sessionCookie;
    sessionCache.csrfToken = nextCsrf ?? null;
    sessionCache.accessToken = nextAccess;
    sessionCache.refreshToken = null;

    const entries: Record<string, string> = {
      [STORAGE_KEYS.SESSION_COOKIE]: params.sessionCookie,
    };
    if (nextCsrf) entries[STORAGE_KEYS.CSRF_TOKEN] = nextCsrf;
    if (nextAccess) entries[STORAGE_KEYS.ACCESS_TOKEN] = nextAccess;
    await AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    await AsyncStorage.setMany(entries);
  },

  async setTokens(params: {
    accessToken: string;
    refreshToken: string;
  }): Promise<void> {
    sessionCache.accessToken = params.accessToken;
    sessionCache.refreshToken = params.refreshToken;
    sessionCache.sessionCookie = null;
    sessionCache.csrfToken = null;
    await AsyncStorage.removeMany([
      STORAGE_KEYS.SESSION_COOKIE,
      STORAGE_KEYS.CSRF_TOKEN,
    ]);
    await AsyncStorage.setMany({
      [STORAGE_KEYS.ACCESS_TOKEN]: params.accessToken,
      [STORAGE_KEYS.REFRESH_TOKEN]: params.refreshToken,
    });
  },

  async setUserId(userId: string): Promise<void> {
    sessionCache.userId = userId;
    await AsyncStorage.setItem(STORAGE_KEYS.USER_ID, userId);
  },

  async setBaseApiOverride(baseUrl: string | null): Promise<void> {
    sessionCache.baseApiOverride = baseUrl;
    if (baseUrl && baseUrl.trim().length > 0) {
      await AsyncStorage.setItem(STORAGE_KEYS.BASE_API_OVERRIDE, baseUrl.trim());
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.BASE_API_OVERRIDE);
    }
  },

  async clearAuth(): Promise<void> {
    sessionCache.accessToken = null;
    sessionCache.refreshToken = null;
    sessionCache.sessionCookie = null;
    sessionCache.csrfToken = null;
    sessionCache.userId = null;
    await AsyncStorage.removeMany([
      STORAGE_KEYS.ACCESS_TOKEN,
      STORAGE_KEYS.REFRESH_TOKEN,
      STORAGE_KEYS.SESSION_COOKIE,
      STORAGE_KEYS.CSRF_TOKEN,
      STORAGE_KEYS.USER_ID,
    ]);
  },

  async clearAll(): Promise<void> {
    await this.clearAuth();
    sessionCache.baseApiOverride = null;
    await AsyncStorage.clear();
  },

  async saveTheme(
    themeKey: string,
    custom?: Partial<CustomThemeColors> | null,
  ): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.SELECTED_THEME, themeKey);
    if (themeKey === THEME_KEYS.CUSTOM && custom) {
      const entries: Record<string, string> = {};
      if (custom.primary) entries[STORAGE_KEYS.PRIMARY] = custom.primary;
      if (custom.background) {
        entries[STORAGE_KEYS.BACKGROUND] = custom.background;
      }
      if (custom.text) entries[STORAGE_KEYS.TEXT] = custom.text;
      if (custom.sidebarBackground) {
        entries[STORAGE_KEYS.SIDEBAR_BACKGROUND] = custom.sidebarBackground;
      }
      if (custom.sidebarText) {
        entries[STORAGE_KEYS.SIDEBAR_TEXT] = custom.sidebarText;
      }
      if (Object.keys(entries).length > 0) {
        await AsyncStorage.setMany(entries);
      }
    }
  },

  async loadTheme(): Promise<{
    themeKey: string;
    customColors: CustomThemeColors;
  }> {
    const map = await AsyncStorage.getMany([
      STORAGE_KEYS.SELECTED_THEME,
      STORAGE_KEYS.PRIMARY,
      STORAGE_KEYS.BACKGROUND,
      STORAGE_KEYS.TEXT,
      STORAGE_KEYS.SIDEBAR_BACKGROUND,
      STORAGE_KEYS.SIDEBAR_TEXT,
    ]);
    const themeKey = map[STORAGE_KEYS.SELECTED_THEME] ?? THEME_KEYS.LIGHT;
    const customColors: CustomThemeColors = {
      theme: THEME_KEYS.CUSTOM,
      primary: map[STORAGE_KEYS.PRIMARY] ?? DEFAULT_CUSTOM_THEME.primary,
      background: map[STORAGE_KEYS.BACKGROUND] ?? DEFAULT_CUSTOM_THEME.background,
      text: map[STORAGE_KEYS.TEXT] ?? DEFAULT_CUSTOM_THEME.text,
      sidebarBackground:
        map[STORAGE_KEYS.SIDEBAR_BACKGROUND] ??
        DEFAULT_CUSTOM_THEME.sidebarBackground,
      sidebarText:
        map[STORAGE_KEYS.SIDEBAR_TEXT] ?? DEFAULT_CUSTOM_THEME.sidebarText,
    };
    return { themeKey, customColors };
  },
};
