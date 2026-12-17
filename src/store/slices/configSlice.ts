import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import EnvConfig from 'react-native-config';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { HttpMethod, StateEnum } from '../../types/enums';
import type { ConfigsModel } from '../../types/models';
import { configureGoogleSignIn, initPostHog, initSentry } from '../../utils/telemetry';

interface ConfigState {
  data: ConfigsModel;
  status: StateEnum;
  error: string | null;
  releaseNotes: any[];
  releaseNotesStatus: StateEnum;
}

const emptyConfig: ConfigsModel = {
  googleClientId: null,
  googleServerClientId: null,
  googleIosClientId: null,
  reversedGoogleIosClientId: null,
  posthogApiKey: '',
  posthogHost: '',
  magicLogin: false,
  emailPasswordLogin: true,
  hasUnsplashConfigured: false,
  hasOpenaiConfigured: false,
  fileSizeLimit: 5242880,
  isSmtpConfigured: false,
  appBaseUrl: null,
  webUrl: EnvConfig.WEB_URL || 'https://timely-dev.wedowebapps.in/',
  sentryDsn: EnvConfig.SENTRY_DSN || null,
};

const initialState: ConfigState = {
  data: emptyConfig,
  status: StateEnum.loading,
  error: null,
  releaseNotes: [],
  releaseNotesStatus: StateEnum.idle,
};

export const fetchConfig = createAsyncThunk<ConfigsModel>(
  'config/fetchConfig',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.configApi,
        method: HttpMethod.get,
        hasAuth: false,
        hasBody: false,
      });
      const raw = res.data ?? {};
      const cfg = raw.config && typeof raw.config === 'object' ? raw.config : raw;
      const googleEnabled = cfg.is_google_enabled;
      const rawWebUrl =
        EnvConfig.WEB_URL && EnvConfig.WEB_URL.length > 0
          ? EnvConfig.WEB_URL
          : cfg.app_base_url || 'https://timely-dev.wedowebapps.in/';
      const webUrl = rawWebUrl.endsWith('/') ? rawWebUrl : `${rawWebUrl}/`;

      const parsed: ConfigsModel = {
        googleClientId:
          googleEnabled === false ? null : cfg.google_client_id ?? null,
        googleServerClientId:
          googleEnabled === false ? null : cfg.google_server_client_id ?? null,
        googleIosClientId:
          googleEnabled === false ? null : cfg.google_ios_client_id ?? null,
        reversedGoogleIosClientId:
          googleEnabled === false
            ? null
            : cfg.reversed_google_ios_client_id ?? null,
        posthogApiKey: cfg.posthog_api_key ?? '',
        posthogHost: cfg.posthog_host ?? '',
        magicLogin: Boolean(
          cfg.is_magic_login_enabled ??
            cfg.magic_login ??
            cfg.is_smtp_configured ??
            false,
        ),
        emailPasswordLogin: Boolean(
          cfg.is_email_password_enabled ?? cfg.email_password_login ?? true,
        ),
        hasUnsplashConfigured: Boolean(cfg.has_unsplash_configured ?? false),
        hasOpenaiConfigured: Boolean(cfg.has_openai_configured ?? false),
        fileSizeLimit: Number(cfg.file_size_limit ?? 5242880),
        isSmtpConfigured: Boolean(cfg.is_smtp_configured ?? false),
        appBaseUrl: cfg.app_base_url ?? null,
        webUrl,
        sentryDsn: EnvConfig.SENTRY_DSN ?? null,
      };
      initSentry(parsed.sentryDsn);
      initPostHog(parsed);
      configureGoogleSignIn(parsed);
      return parsed;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchReleaseNotes = createAsyncThunk<any[]>(
  'config/fetchReleaseNotes',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.releaseNotes,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return Array.isArray(res.data) ? res.data : res.data?.results ?? [];
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const configSlice = createSlice({
  name: 'config',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchConfig.pending, state => {
        state.status = StateEnum.loading;
        state.error = null;
      })
      .addCase(fetchConfig.fulfilled, (state, action) => {
        state.data = action.payload;
        state.status = StateEnum.success;
      })
      .addCase(fetchConfig.rejected, (state, action) => {
        state.status = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch config');
      })
      .addCase(fetchReleaseNotes.pending, state => {
        state.releaseNotesStatus = StateEnum.loading;
      })
      .addCase(fetchReleaseNotes.fulfilled, (state, action) => {
        state.releaseNotes = action.payload;
        state.releaseNotesStatus = StateEnum.success;
      })
      .addCase(fetchReleaseNotes.rejected, state => {
        state.releaseNotesStatus = StateEnum.error;
      });
  },
});

export default configSlice.reducer;
