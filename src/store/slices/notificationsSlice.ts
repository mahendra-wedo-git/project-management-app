import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { HttpMethod, StateEnum } from '../../types/enums';
import type { NotificationItem } from '../../types/models';
import { extractList } from '../../utils/issueNormalizer';

export type NotificationTabType =
  | 'assigned'
  | 'created'
  | 'watching'
  | 'unread'
  | 'archived'
  | 'snoozed';

interface NotificationsState {
  assigned: NotificationItem[];
  created: NotificationItem[];
  watching: NotificationItem[];
  unread: NotificationItem[];
  archived: NotificationItem[];
  snoozed: NotificationItem[];
  counts: {
    created_issues: number;
    my_issues: number;
    watching_issues: number;
    total: number;
  };
  statusByTab: Record<NotificationTabType, StateEnum>;
}

const initialState: NotificationsState = {
  assigned: [],
  created: [],
  watching: [],
  unread: [],
  archived: [],
  snoozed: [],
  counts: {
    created_issues: 0,
    my_issues: 0,
    watching_issues: 0,
    total: 0,
  },
  statusByTab: {
    assigned: StateEnum.idle,
    created: StateEnum.idle,
    watching: StateEnum.idle,
    unread: StateEnum.idle,
    archived: StateEnum.idle,
    snoozed: StateEnum.idle,
  },
};

export const fetchNotifications = createAsyncThunk<
  { tab: NotificationTabType; items: NotificationItem[] },
  { slug: string; tab: NotificationTabType }
>('notifications/fetchNotifications', async ({ slug, tab }, { rejectWithValue }) => {
  try {
    const base = APIs.notifications(slug);
    const url =
      tab === 'unread'
        ? `${base}?read=false`
        : tab === 'archived'
        ? `${base}?archived=true`
        : tab === 'snoozed'
        ? `${base}?snoozed=true`
        : `${base}?type=${tab}`;
    const res = await apiRequest({
      url,
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return { tab, items: extractList<NotificationItem>(res.data) };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchUnreadNotificationCount = createAsyncThunk<
  { created_issues: number; my_issues: number; watching_issues: number; total: number },
  string
>('notifications/fetchUnreadCount', async (slug, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: `${APIs.notifications(slug)}unread/`,
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const d = res.data ?? {};
    const created_issues = Number(d.created_issues ?? 0);
    const my_issues = Number(d.my_issues ?? 0);
    const watching_issues = Number(d.watching_issues ?? 0);
    return {
      created_issues,
      my_issues,
      watching_issues,
      total: created_issues + my_issues + watching_issues,
    };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchAllNotifications = createAsyncThunk<void, string>(
  'notifications/fetchAll',
  async (slug, { dispatch }) => {
    const tabs: NotificationTabType[] = [
      'assigned',
      'created',
      'watching',
      'unread',
      'archived',
      'snoozed',
    ];
    await Promise.all([
      dispatch(fetchUnreadNotificationCount(slug)),
      ...tabs.map(tab => dispatch(fetchNotifications({ slug, tab }))),
    ]);
  },
);

export const markNotificationRead = createAsyncThunk<
  void,
  { slug: string; notificationId: string; read?: boolean }
>(
  'notifications/markRead',
  async ({ slug, notificationId, read = true }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.notifications(slug)}${notificationId}/read/`,
        method: read ? HttpMethod.post : HttpMethod.delete,
        hasAuth: true,
        hasBody: read,
        data: read ? {} : undefined,
      });
      await dispatch(fetchAllNotifications(slug));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const markAllNotificationsRead = createAsyncThunk<
  void,
  { slug: string; type: 'assigned' | 'created' | 'watching' }
>(
  'notifications/markAllRead',
  async ({ slug, type }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.notifications(slug)}mark-all-read/`,
        method: HttpMethod.post,
        hasAuth: true,
        data: { archived: false, snoozed: false, type },
      });
      await dispatch(fetchAllNotifications(slug));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const archiveNotification = createAsyncThunk<
  void,
  { slug: string; notificationId: string; archive: boolean }
>(
  'notifications/archive',
  async ({ slug, notificationId, archive }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.notifications(slug)}${notificationId}/archive/`,
        method: archive ? HttpMethod.post : HttpMethod.delete,
        hasAuth: true,
        hasBody: archive,
        data: archive ? {} : undefined,
      });
      await dispatch(fetchAllNotifications(slug));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const snoozeNotification = createAsyncThunk<
  void,
  { slug: string; notificationId: string; snoozedTill: string | null }
>(
  'notifications/snooze',
  async ({ slug, notificationId, snoozedTill }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.notifications(slug)}${notificationId}/`,
        method: HttpMethod.patch,
        hasAuth: true,
        data: { snoozed_till: snoozedTill },
      });
      await dispatch(fetchAllNotifications(slug));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    clearNotificationsState(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchNotifications.pending, (state, action) => {
        state.statusByTab[action.meta.arg.tab] = StateEnum.loading;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state[action.payload.tab] = action.payload.items;
        state.statusByTab[action.payload.tab] = StateEnum.success;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.statusByTab[action.meta.arg.tab] = StateEnum.error;
      })
      .addCase(fetchUnreadNotificationCount.fulfilled, (state, action) => {
        state.counts = action.payload;
      });
  },
});

export const { clearNotificationsState } = notificationsSlice.actions;
export default notificationsSlice.reducer;
