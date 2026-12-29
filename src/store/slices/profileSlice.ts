import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import {
  apiRequest,
  extractErrorMessage,
  uploadMultipart,
} from '../../api/httpClient';
import { HttpMethod, StateEnum } from '../../types/enums';
import type {
  CustomThemeColors,
  IssueItem,
  UserProfile,
  UserSettingModel,
  UserStatsModel,
} from '../../types/models';
import { extractList, normalizeIssue } from '../../utils/issueNormalizer';
import { prefetchProfileImages } from '../../utils/imagePrefetch';
import { StorageService } from '../../utils/storage';
import {
  isCacheFresh,
  SWR_TTL,
  type ActivityCacheEntry,
  type WorkspaceSnapshot,
} from '../../utils/swrCache';
import { DEFAULT_CUSTOM_THEME, THEME_KEYS } from '../../theme/themeManager';
import {
  isValidThemeKey,
  resolveThemeMode,
  setThemeModeLocal,
} from './themeSlice';
import { Appearance } from 'react-native';

export const emptyUserProfile: UserProfile = {
  id: '',
  display_name: '',
  email: '',
  first_name: '',
  last_name: '',
  avatar: '',
  is_onboarded: false,
  user_timezone: 'UTC',
  last_workspace_id: '',
  theme: {},
  onboarding_step: {},
  workspace: {},
};

export const emptyUserSetting: UserSettingModel = {
  id: '',
  email: '',
  workspace: {
    last_workspace_id: '',
    last_workspace_slug: '',
    fallback_workspace_id: '',
    fallback_workspace_slug: '',
    invites: 0,
  },
};

function normalizeProfile(map: Record<string, any>): UserProfile {
  const avatar = String(map.avatar_url || map.avatar || '');
  const cover = String(map.cover_image_url || map.cover_image || '');
  return {
    ...emptyUserProfile,
    ...map,
    first_name: map.first_name ?? '',
    last_name: map.last_name ?? '',
    display_name: map.display_name ?? '',
    avatar,
    avatar_url: avatar,
    cover_image: cover,
    cover_image_url: cover,
    is_onboarded: Boolean(map.is_onboarded ?? false),
    user_timezone: map.user_timezone ?? 'UTC',
    theme: map.theme && typeof map.theme === 'object' ? map.theme : {},
    onboarding_step:
      map.onboarding_step && typeof map.onboarding_step === 'object'
        ? map.onboarding_step
        : {
            profile_complete: Boolean(
              map.first_name && String(map.first_name).length > 0,
            ),
            workspace_create: false,
            workspace_invite: false,
            workspace_join: false,
          },
  };
}

function extractAssetId(url: string): string | undefined {
  const cleanUrl = url.split('?')[0]?.trim() ?? '';
  return cleanUrl.split('/').filter(Boolean).pop();
}

async function deleteUserAssetByUrl(rawUrl: string): Promise<void> {
  const assetId = extractAssetId(rawUrl);
  if (!assetId) {
    return;
  }
  const url = rawUrl.includes('/file-assets/')
    ? APIs.deleteOldUserAsset(assetId)
    : `${APIs.fileUpload}${encodeURIComponent(assetId)}/`;
  try {
    await apiRequest({
      url,
      method: HttpMethod.delete,
      hasAuth: true,
      hasBody: false,
    });
  } catch {
    // Proceed clearing the profile field even if the asset was already removed
  }
}

interface ProfileState {
  userProfile: UserProfile;
  userSetting: UserSettingModel;
  getProfileState: StateEnum;
  updateProfileState: StateEnum;
  uploadAssetState: StateEnum;
  // Member profile & activity
  memberProfile: Record<string, any> | null;
  memberProfileState: StateEnum;
  userStats: UserStatsModel | null;
  userStatsState: StateEnum;
  userActivity: any[];
  userActivityState: StateEnum;
  userActivityUserId: string | null;
  userActivitySlug: string | null;
  userActivityFetchedAt: number | null;
  userActivityByWorkspace: Record<string, ActivityCacheEntry>;
  userIssues: any[];
  userIssuesState: StateEnum;
  assignedIssues: IssueItem[];
  assignedIssuesState: StateEnum;
  createdIssues: IssueItem[];
  createdIssuesState: StateEnum;
  subscribedIssues: IssueItem[];
  subscribedIssuesState: StateEnum;
  workspaceActivities: any[];
  workspaceActivityState: StateEnum;
  error: string | null;
}

const initialState: ProfileState = {
  userProfile: emptyUserProfile,
  userSetting: emptyUserSetting,
  getProfileState: StateEnum.empty,
  updateProfileState: StateEnum.empty,
  uploadAssetState: StateEnum.empty,
  memberProfile: null,
  memberProfileState: StateEnum.empty,
  userStats: null,
  userStatsState: StateEnum.empty,
  userActivity: [],
  userActivityState: StateEnum.empty,
  userActivityUserId: null,
  userActivitySlug: null,
  userActivityFetchedAt: null,
  userActivityByWorkspace: {},
  userIssues: [],
  userIssuesState: StateEnum.empty,
  assignedIssues: [],
  assignedIssuesState: StateEnum.empty,
  createdIssues: [],
  createdIssuesState: StateEnum.empty,
  subscribedIssues: [],
  subscribedIssuesState: StateEnum.empty,
  workspaceActivities: [],
  workspaceActivityState: StateEnum.empty,
  error: null,
};

export const fetchProfile = createAsyncThunk<UserProfile>(
  'profile/fetchProfile',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.profile,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const profile = normalizeProfile(res.data ?? {});
      if (profile.id) {
        await StorageService.setUserId(profile.id);
      }
      prefetchProfileImages(profile);
      // Do NOT overwrite app theme from /api/users/me/; theme lives on /api/users/me/profile/
      // (matching timely-fronted's ProfileStore & StoreWrapper).
      return profile;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchProfileSetting = createAsyncThunk<UserSettingModel>(
  'profile/fetchProfileSetting',
  async (_, { dispatch, getState, rejectWithValue }) => {
    const startSeq =
      (getState() as { theme?: { updateSeq?: number } }).theme?.updateSeq ?? 0;
    try {
      const res = await apiRequest({
        url: APIs.userProfile,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const raw = res.data ?? {};
      const currentSeq =
        (getState() as { theme?: { updateSeq?: number } }).theme?.updateSeq ??
        0;
      const rawTheme = raw.theme;
      const serverThemeKey =
        rawTheme &&
        typeof rawTheme === 'object' &&
        typeof rawTheme.theme === 'string'
          ? rawTheme.theme.trim()
          : '';
      // Match timely-fronted StoreWrapper: only apply when the server explicitly has a theme,
      // and skip if the user changed theme locally while this request was in flight.
      if (
        serverThemeKey &&
        isValidThemeKey(serverThemeKey) &&
        currentSeq === startSeq
      ) {
        const currentCustom =
          (getState() as { theme?: { customColors?: CustomThemeColors } })
            .theme?.customColors ?? DEFAULT_CUSTOM_THEME;
        const customColors: CustomThemeColors | undefined =
          serverThemeKey === THEME_KEYS.CUSTOM
            ? {
                theme: THEME_KEYS.CUSTOM,
                primary: String(rawTheme.primary ?? currentCustom.primary),
                background: String(
                  rawTheme.background ?? currentCustom.background,
                ),
                text: String(rawTheme.text ?? currentCustom.text),
                sidebarBackground: String(
                  rawTheme.sidebarBackground ??
                    currentCustom.sidebarBackground,
                ),
                sidebarText: String(
                  rawTheme.sidebarText ?? currentCustom.sidebarText,
                ),
              }
            : undefined;
        await StorageService.saveTheme(serverThemeKey, customColors);
        dispatch(
          setThemeModeLocal({
            mode: resolveThemeMode(
              serverThemeKey,
              Appearance.getColorScheme() === 'dark',
            ),
            customColors,
          }),
        );
      }
      return {
        id: raw.id ?? '',
        email: raw.email ?? '',
        workspace: {
          last_workspace_id: raw.workspace?.last_workspace_id ?? '',
          last_workspace_slug: raw.workspace?.last_workspace_slug ?? '',
          fallback_workspace_id: raw.workspace?.fallback_workspace_id ?? '',
          fallback_workspace_slug: raw.workspace?.fallback_workspace_slug ?? '',
          invites: Number(raw.workspace?.invites ?? 0),
        },
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const updateProfile = createAsyncThunk<
  UserProfile,
  Record<string, any>
>('profile/updateProfile', async (data, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.profile,
      method: HttpMethod.patch,
      hasAuth: true,
      data,
    });
    const profile = normalizeProfile(res.data ?? {});
    prefetchProfileImages(profile);
    return profile;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const updateIsOnboarded = createAsyncThunk<boolean, boolean>(
  'profile/updateIsOnboarded',
  async (val, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.isOnboarded,
        method: HttpMethod.patch,
        hasAuth: true,
        data: { is_onboarded: val },
      });
      return val;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export type UserAssetEntityType = 'USER_AVATAR' | 'USER_COVER';

export const uploadUserAsset = createAsyncThunk<
  string,
  {
    uri: string;
    name: string;
    type: string;
    entityType?: UserAssetEntityType;
  }
>('profile/uploadUserAsset', async (file, { rejectWithValue }) => {
  try {
    const formData = new FormData();
    formData.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as any);
    formData.append('entity_identifier', '');
    formData.append('entity_type', file.entityType ?? 'USER_AVATAR');
    const res = await uploadMultipart({
      url: APIs.fileUpload,
      formData,
    });
    const assetId = res.data?.asset_id;
    if (assetId) {
      await apiRequest({
        url: `${APIs.fileUpload}${encodeURIComponent(String(assetId))}/`,
        method: HttpMethod.patch,
        hasAuth: true,
        hasBody: false,
      });
    }
    return String(res.data?.asset_url ?? res.data?.asset ?? res.data?.url ?? '');
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const deleteUserAvatar = createAsyncThunk<UserProfile, string>(
  'profile/deleteUserAvatar',
  async (avatarUrl, { dispatch, rejectWithValue }) => {
    try {
      await deleteUserAssetByUrl(avatarUrl);
      return await dispatch(updateProfile({ avatar_url: '' })).unwrap();
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteUserCover = createAsyncThunk<UserProfile, string>(
  'profile/deleteUserCover',
  async (coverUrl, { dispatch, rejectWithValue }) => {
    try {
      await deleteUserAssetByUrl(coverUrl);
      return await dispatch(
        updateProfile({
          cover_image: null,
          cover_image_url: null,
          cover_image_asset: null,
        }),
      ).unwrap();
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const generateEmailCode = createAsyncThunk<void, { email: string }>(
  'profile/generateEmailCode',
  async ({ email }, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.generateEmailCode,
        method: HttpMethod.post,
        hasAuth: true,
        data: { email },
      });
    } catch (err: any) {
      if (err?.response?.data?.error_message === 'RATE_LIMIT_EXCEEDED') {
        return rejectWithValue(
          'Too many attempts. Please try again after some time.',
        );
      }
      return rejectWithValue(
        extractErrorMessage(
          err,
          'Failed to send the verification code. Please try again.',
        ),
      );
    }
  },
);

export const verifyEmailCode = createAsyncThunk<
  void,
  { email: string; code: string }
>('profile/verifyEmailCode', async ({ email, code }, { rejectWithValue }) => {
  try {
    await apiRequest({
      url: APIs.verifyEmailCode,
      method: HttpMethod.patch,
      hasAuth: true,
      data: { email, code },
    });
  } catch (err: any) {
    if (err?.response?.data?.error_message === 'RATE_LIMIT_EXCEEDED') {
      return rejectWithValue(
        'Too many attempts. Please try again after some time.',
      );
    }
    return rejectWithValue(
      extractErrorMessage(err, 'Invalid verification code.'),
    );
  }
});

export const deactivateAccount = createAsyncThunk<void>(
  'profile/deactivateAccount',
  async (_, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.profile,
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, 'Failed to deactivate account.'),
      );
    }
  },
);

export const fetchMemberProfile = createAsyncThunk<
  Record<string, any>,
  { slug: string; userId: string }
>(
  'profile/fetchMemberProfile',
  async ({ slug, userId }, { getState, rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.memberProfile(slug, userId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const raw = res.data && typeof res.data === 'object' ? { ...res.data } : {};
      const userData: Record<string, any> =
        raw.user_data && typeof raw.user_data === 'object'
          ? { ...raw.user_data }
          : { ...raw };

      const rootState = getState() as any;
      const myProfile: UserProfile | undefined = rootState?.profile?.userProfile;
      if (myProfile && (!userData.id || userData.id === userId) && myProfile.id === userId) {
        userData.id = userData.id || myProfile.id;
        userData.first_name = userData.first_name || myProfile.first_name;
        userData.last_name = userData.last_name || myProfile.last_name;
        userData.display_name = userData.display_name || myProfile.display_name;
        userData.email = userData.email || myProfile.email;
        userData.avatar = userData.avatar || userData.avatar_url || myProfile.avatar;
        userData.cover_image =
          userData.cover_image || userData.cover_image_url || myProfile.cover_image;
        userData.date_joined = userData.date_joined || myProfile.date_joined;
        userData.user_timezone = userData.user_timezone || myProfile.user_timezone;
      }

      userData.first_name = String(userData.first_name ?? '');
      userData.last_name = String(userData.last_name ?? '');
      userData.display_name = String(
        userData.display_name ||
          `${userData.first_name} ${userData.last_name}`.trim() ||
          userData.email ||
          'Member',
      );
      userData.email = String(userData.email ?? '');
      userData.avatar = String(userData.avatar ?? userData.avatar_url ?? '');
      userData.cover_image = String(
        userData.cover_image ?? userData.cover_image_url ?? '',
      );
      userData.user_timezone = String(userData.user_timezone ?? 'UTC');

      return {
        user_data: userData,
        project_data: Array.isArray(raw.project_data) ? raw.project_data : [],
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchUserStats = createAsyncThunk<
  UserStatsModel,
  { slug: string; userId: string }
>('profile/fetchUserStats', async ({ slug, userId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.userStats(slug, userId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const d = res.data ?? {};
    return {
      state_distribution: Array.isArray(d.state_distribution)
        ? d.state_distribution
        : [],
      priority_distribution: Array.isArray(d.priority_distribution)
        ? d.priority_distribution
        : [],
      created_issues: Number(d.created_issues ?? 0),
      assigned_issues: Number(d.assigned_issues ?? 0),
      completed_issues: Number(d.completed_issues ?? 0),
      pending_issues: Number(d.pending_issues ?? 0),
      subscribed_issues: Number(d.subscribed_issues ?? 0),
      present_cycles: Array.isArray(d.present_cycles) ? d.present_cycles : [],
      upcoming_cycles: Array.isArray(d.upcoming_cycles) ? d.upcoming_cycles : [],
    };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

const userActivityInFlight = new Map<string, Promise<any[]>>();

export function resetProfileInFlightCaches(): void {
  userActivityInFlight.clear();
}

export const fetchUserActivity = createAsyncThunk<
  any[],
  { slug: string; userId: string; force?: boolean }
>(
  'profile/fetchUserActivity',
  async ({ slug, userId }, { rejectWithValue }) => {
    const key = `${slug}|${userId}`;
    const existing = userActivityInFlight.get(key);
    if (existing) {
      return existing;
    }

    const req = (async () => {
      const res = await apiRequest({
        url: APIs.userActivity(slug, userId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return Array.isArray(res.data?.results)
        ? res.data.results
        : Array.isArray(res.data)
        ? res.data
        : [];
    })();

    userActivityInFlight.set(key, req);
    try {
      return await req;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    } finally {
      userActivityInFlight.delete(key);
    }
  },
  {
    condition: ({ slug, userId, force }, { getState }) => {
      if (!slug || !userId) return false;
      const key = `${slug}|${userId}`;
      if (userActivityInFlight.has(key)) return false;
      if (force) return true;
      const profileState = (getState() as { profile?: ProfileState }).profile;
      if (!profileState) return true;
      const cached = profileState.userActivityByWorkspace?.[slug];
      if (
        cached &&
        cached.userId === userId &&
        isCacheFresh(cached.fetchedAt, SWR_TTL.userActivity)
      ) {
        return false;
      }
      return true;
    },
  },
);

export type ProfileIssueCategory = 'assigned' | 'created' | 'subscribed';

export const fetchUserIssues = createAsyncThunk<
  IssueItem[],
  {
    slug: string;
    userId: string;
    query?: string;
    category?: ProfileIssueCategory;
  }
>(
  'profile/fetchUserIssues',
  async ({ slug, userId, query = '' }, { getState, rejectWithValue }) => {
    try {
      const url = query
        ? `${APIs.userIssues(slug, userId)}${query}`
        : APIs.userIssues(slug, userId);
      const res = await apiRequest({
        url,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const rootState = getState() as any;
      const membersList = rootState?.workspace?.workspaceMembers ?? [];
      const projectsList = rootState?.projects?.projects ?? [];
      const statesMap = rootState?.projects?.statesMap ?? {};
      const labelsList = rootState?.projects?.labels ?? [];
      const workspaceId = rootState?.workspace?.selectedWorkspace?.id ?? '';

      return extractList<any>(res.data).map(item =>
        normalizeIssue(item, {
          statesMap,
          membersList,
          labelsList,
          projectsList,
          workspaceSlug: slug,
          workspaceId,
        }),
      );
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export interface UnsplashImage {
  id: string;
  alt_description?: string | null;
  urls: {
    raw?: string;
    full?: string;
    regular: string;
    small: string;
    thumb?: string;
  };
}

export const fetchUnsplashImages = createAsyncThunk<
  UnsplashImage[],
  string | undefined
>('profile/fetchUnsplashImages', async (query = '', { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.unsplash(query),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const list = Array.isArray(res.data?.results)
      ? res.data.results
      : Array.isArray(res.data)
      ? res.data
      : [];
    return list.filter(
      (item: any) =>
        item &&
        typeof item === 'object' &&
        typeof item.urls?.small === 'string' &&
        typeof item.urls?.regular === 'string',
    );
  } catch (err) {
    return rejectWithValue(
      extractErrorMessage(err, 'Failed to load Unsplash images.'),
    );
  }
});

export const fetchWorkspaceActivities = createAsyncThunk<any[], string>(
  'profile/fetchWorkspaceActivities',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.myActivities(25),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.results)
        ? res.data.results
        : [];
      if (list.length > 0 || !slug) {
        return list;
      }
      const wsRes = await apiRequest({
        url: APIs.activity(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return Array.isArray(wsRes.data)
        ? wsRes.data
        : Array.isArray(wsRes.data?.results)
        ? wsRes.data.results
        : [];
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    clearProfile(state) {
      resetProfileInFlightCaches();
      state.userProfile = emptyUserProfile;
      state.userSetting = emptyUserSetting;
      state.getProfileState = StateEnum.empty;
      state.updateProfileState = StateEnum.empty;
      state.memberProfile = null;
      state.userStats = null;
      state.userStatsState = StateEnum.empty;
      state.userActivity = [];
      state.userActivityState = StateEnum.empty;
      state.userActivityUserId = null;
      state.userActivitySlug = null;
      state.userActivityFetchedAt = null;
      state.userActivityByWorkspace = {};
      state.userIssues = [];
      state.assignedIssues = [];
      state.assignedIssuesState = StateEnum.empty;
      state.createdIssues = [];
      state.createdIssuesState = StateEnum.empty;
      state.subscribedIssues = [];
      state.subscribedIssuesState = StateEnum.empty;
      state.workspaceActivities = [];
    },
    switchProfileActivityWorkspace(state, action: PayloadAction<string>) {
      const nextSlug = action.payload;
      state.userActivitySlug = nextSlug;
      const cached = state.userActivityByWorkspace[nextSlug];
      if (cached && cached.userId === state.userProfile.id) {
        state.userActivity = cached.items;
        state.userActivityUserId = cached.userId;
        state.userActivityFetchedAt = cached.fetchedAt;
        state.userActivityState = StateEnum.success;
      } else {
        state.userActivity = [];
        state.userActivityUserId = null;
        state.userActivityFetchedAt = null;
        state.userActivityState = StateEnum.empty;
      }
    },
    hydrateProfileSnapshot(
      state,
      action: PayloadAction<{
        profile: UserProfile | null;
        selectedSlug: string;
        byWorkspace: Record<string, WorkspaceSnapshot>;
      }>,
    ) {
      const { profile, selectedSlug, byWorkspace } = action.payload;
      if (profile?.id) {
        state.userProfile = profile;
        state.getProfileState = StateEnum.success;
      }
      Object.entries(byWorkspace).forEach(([slug, snap]) => {
        if (snap.userActivity && Array.isArray(snap.userActivity.items)) {
          state.userActivityByWorkspace[slug] = snap.userActivity;
        }
      });
      if (selectedSlug) {
        state.userActivitySlug = selectedSlug;
        const activeAct = state.userActivityByWorkspace[selectedSlug];
        if (activeAct && activeAct.userId === state.userProfile.id) {
          state.userActivity = activeAct.items;
          state.userActivityUserId = activeAct.userId;
          state.userActivityFetchedAt = activeAct.fetchedAt;
          state.userActivityState = StateEnum.success;
        }
      }
    },
    setLastWorkspaceIdLocal(state, action: PayloadAction<string>) {
      state.userProfile.last_workspace_id = action.payload;
      state.userSetting.workspace.last_workspace_id = action.payload;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchProfile.pending, state => {
        state.getProfileState = StateEnum.loading;
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.userProfile = action.payload;
        state.getProfileState = StateEnum.success;
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        state.getProfileState = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch profile');
      })
      .addCase(fetchProfileSetting.fulfilled, (state, action) => {
        state.userSetting = action.payload;
      })
      .addCase(updateProfile.pending, state => {
        state.updateProfileState = StateEnum.loading;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        const req = action.meta.arg ?? {};
        const prev = state.userProfile;
        const next = action.payload;

        const explicitlyUpdatedAvatar =
          'avatar' in req || 'avatar_url' in req;
        const explicitlyUpdatedCover =
          'cover_image' in req || 'cover_image_url' in req;

        const avatar = !explicitlyUpdatedAvatar
          ? prev.avatar_url || prev.avatar || next.avatar_url || next.avatar || ''
          : next.avatar_url || next.avatar || '';
        const cover = !explicitlyUpdatedCover
          ? prev.cover_image_url ||
            prev.cover_image ||
            next.cover_image_url ||
            next.cover_image ||
            ''
          : next.cover_image_url || next.cover_image || '';

        const merged: UserProfile = {
          ...prev,
          ...next,
          avatar,
          avatar_url: avatar,
          cover_image: cover,
          cover_image_url: cover,
        };

        state.userProfile = merged;
        state.updateProfileState = StateEnum.success;
        if (
          state.memberProfile?.user_data &&
          state.memberProfile.user_data.id === merged.id
        ) {
          state.memberProfile = {
            ...state.memberProfile,
            user_data: {
              ...state.memberProfile.user_data,
              first_name: merged.first_name,
              last_name: merged.last_name,
              display_name: merged.display_name,
              avatar: merged.avatar,
              avatar_url: merged.avatar_url,
              cover_image: merged.cover_image,
              cover_image_url: merged.cover_image_url,
              user_timezone: merged.user_timezone,
            },
          };
        }
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.updateProfileState = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to update profile');
      })
      .addCase(updateIsOnboarded.fulfilled, (state, action) => {
        state.userProfile.is_onboarded = action.payload;
      })
      .addCase(uploadUserAsset.pending, state => {
        state.uploadAssetState = StateEnum.loading;
      })
      .addCase(uploadUserAsset.fulfilled, state => {
        state.uploadAssetState = StateEnum.success;
      })
      .addCase(uploadUserAsset.rejected, state => {
        state.uploadAssetState = StateEnum.error;
      })
      .addCase(deleteUserAvatar.pending, state => {
        state.updateProfileState = StateEnum.loading;
      })
      .addCase(deleteUserAvatar.fulfilled, (state, action) => {
        state.userProfile = action.payload;
        state.updateProfileState = StateEnum.success;
      })
      .addCase(deleteUserAvatar.rejected, state => {
        state.updateProfileState = StateEnum.error;
      })
      .addCase(deleteUserCover.pending, state => {
        state.updateProfileState = StateEnum.loading;
      })
      .addCase(deleteUserCover.fulfilled, (state, action) => {
        state.userProfile = action.payload;
        state.updateProfileState = StateEnum.success;
      })
      .addCase(deleteUserCover.rejected, state => {
        state.updateProfileState = StateEnum.error;
      })
      .addCase(fetchMemberProfile.pending, state => {
        state.memberProfileState = StateEnum.loading;
      })
      .addCase(fetchMemberProfile.fulfilled, (state, action) => {
        state.memberProfile = action.payload;
        state.memberProfileState = StateEnum.success;
      })
      .addCase(fetchMemberProfile.rejected, state => {
        state.memberProfileState = StateEnum.error;
      })
      .addCase(fetchUserStats.pending, state => {
        state.userStatsState = StateEnum.loading;
      })
      .addCase(fetchUserStats.fulfilled, (state, action) => {
        state.userStats = action.payload;
        state.userStatsState = StateEnum.success;
      })
      .addCase(fetchUserStats.rejected, state => {
        state.userStatsState = StateEnum.error;
      })
      .addCase(fetchUserActivity.pending, (state, action) => {
        const { userId, slug } = action.meta.arg;
        const sameContext =
          state.userActivityUserId === userId &&
          (!state.userActivitySlug || state.userActivitySlug === slug);
        if (!sameContext && state.userActivityUserId !== userId) {
          state.userActivity = [];
        }
        state.userActivityState = StateEnum.loading;
      })
      .addCase(fetchUserActivity.fulfilled, (state, action) => {
        const { userId, slug } = action.meta.arg;
        const now = Date.now();
        state.userActivityByWorkspace[slug] = {
          items: action.payload,
          userId,
          fetchedAt: now,
        };
        if (!state.userActivitySlug || state.userActivitySlug === slug) {
          state.userActivity = action.payload;
          state.userActivityUserId = userId;
          state.userActivitySlug = slug;
          state.userActivityFetchedAt = now;
          state.userActivityState = StateEnum.success;
        }
      })
      .addCase(fetchUserActivity.rejected, state => {
        state.userActivityState = StateEnum.error;
      })
      .addCase(fetchUserIssues.pending, (state, action) => {
        const cat = action.meta.arg.category;
        if (cat === 'assigned') {
          state.assignedIssuesState = StateEnum.loading;
        } else if (cat === 'created') {
          state.createdIssuesState = StateEnum.loading;
        } else if (cat === 'subscribed') {
          state.subscribedIssuesState = StateEnum.loading;
        } else {
          state.userIssuesState = StateEnum.loading;
        }
      })
      .addCase(fetchUserIssues.fulfilled, (state, action) => {
        const cat = action.meta.arg.category;
        state.userIssues = action.payload;
        state.userIssuesState = StateEnum.success;
        if (cat === 'assigned') {
          state.assignedIssues = action.payload;
          state.assignedIssuesState = StateEnum.success;
        } else if (cat === 'created') {
          state.createdIssues = action.payload;
          state.createdIssuesState = StateEnum.success;
        } else if (cat === 'subscribed') {
          state.subscribedIssues = action.payload;
          state.subscribedIssuesState = StateEnum.success;
        }
      })
      .addCase(fetchUserIssues.rejected, (state, action) => {
        const cat = action.meta.arg.category;
        if (cat === 'assigned') {
          state.assignedIssuesState = StateEnum.error;
        } else if (cat === 'created') {
          state.createdIssuesState = StateEnum.error;
        } else if (cat === 'subscribed') {
          state.subscribedIssuesState = StateEnum.error;
        } else {
          state.userIssuesState = StateEnum.error;
        }
      })
      .addCase(fetchWorkspaceActivities.pending, state => {
        state.workspaceActivityState = StateEnum.loading;
      })
      .addCase(fetchWorkspaceActivities.fulfilled, (state, action) => {
        state.workspaceActivities = action.payload;
        state.workspaceActivityState = StateEnum.success;
      })
      .addCase(fetchWorkspaceActivities.rejected, state => {
        state.workspaceActivityState = StateEnum.error;
      });
  },
});

export const {
  clearProfile,
  switchProfileActivityWorkspace,
  hydrateProfileSnapshot,
  setLastWorkspaceIdLocal,
} = profileSlice.actions;
export default profileSlice.reducer;
