import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { HttpMethod, StateEnum } from '../../types/enums';
import type {
  TeamspaceItem,
  WorklogDisplayProperties,
  WorklogFiltersState,
  WorklogGetResponse,
  WorklogItem,
  WorklogLayoutType,
} from '../../types/models';
import { extractList } from '../../utils/issueNormalizer';
import {
  WORKLOG_DEFAULT_DISPLAY_PROPERTIES,
  WORKLOG_PAGE_SIZE,
  WORKLOG_SPREADSHEET_DEFAULT_ORDER_BY,
  getWorklogMinutes,
  worklogPageCursor,
} from '../../utils/worklogHelper';

export const emptyWorklogFilters: WorklogFiltersState = {
  project: [],
  user: [],
  teams: [],
  worklog_type: [],
  start_date: '',
  end_date: '',
};

const STORAGE_KEY_PREFIX = 'worklog_filters_';
const DISPLAY_PROPS_STORAGE_KEY = 'worklog_display_properties';

function filtersStorageKey(slug: string): string {
  return `${STORAGE_KEY_PREFIX}${slug}`;
}

export interface WorklogState {
  worklogs: WorklogItem[];
  totalCount: number;
  totalPages: number;
  totalWorkedMinutes: number;
  nextCursor: string | null;
  nextPageResults: boolean;
  page: number;
  activeListRequestId: string | null;
  status: StateEnum;
  isFetchingMore: boolean;
  error: string | null;

  worklogDetail: WorklogItem | null;
  activeDetailRequestId: string | null;
  detailStatus: StateEnum;

  issueWorklogs: WorklogItem[];
  loadedIssueId: string;
  activeIssueRequestId: string | null;
  issueWorklogsStatus: StateEnum;

  teamspaces: TeamspaceItem[];
  teamspacesStatus: StateEnum;

  searchQuery: string;
  filters: WorklogFiltersState;
  orderBy: string;
  displayProperties: WorklogDisplayProperties;
  activeLayout: WorklogLayoutType;

  actionStatus: StateEnum;
}

const initialState: WorklogState = {
  worklogs: [],
  totalCount: 0,
  totalPages: 1,
  totalWorkedMinutes: 0,
  nextCursor: null,
  nextPageResults: false,
  page: 0,
  activeListRequestId: null,
  status: StateEnum.idle,
  isFetchingMore: false,
  error: null,

  worklogDetail: null,
  activeDetailRequestId: null,
  detailStatus: StateEnum.idle,

  issueWorklogs: [],
  loadedIssueId: '',
  activeIssueRequestId: null,
  issueWorklogsStatus: StateEnum.idle,

  teamspaces: [],
  teamspacesStatus: StateEnum.idle,

  searchQuery: '',
  filters: { ...emptyWorklogFilters },
  orderBy: WORKLOG_SPREADSHEET_DEFAULT_ORDER_BY,
  displayProperties: { ...WORKLOG_DEFAULT_DISPLAY_PROPERTIES },
  activeLayout: 'list',

  actionStatus: StateEnum.idle,
};

function normalizeResponse(
  raw: any,
): WorklogGetResponse {
  if (Array.isArray(raw)) {
    return {
      results: raw,
      total_count: raw.length,
      count: raw.length,
      total_pages: 1,
      next_page_results: false,
    };
  }
  const results = Array.isArray(raw?.results) ? raw.results : [];
  return {
    ...raw,
    results,
    total_count: Number(raw?.total_count ?? raw?.total_results ?? results.length),
    count: Number(raw?.count ?? results.length),
    total_pages: Number(raw?.total_pages ?? 1),
    next_page_results: Boolean(raw?.next_page_results),
  };
}

function mergeUniqueWorklogs(
  existing: WorklogItem[],
  incoming: WorklogItem[],
): WorklogItem[] {
  const seen = new Set<string>();
  const merged: WorklogItem[] = [];
  for (const item of [...existing, ...incoming]) {
    if (!item?.id || seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

export const loadWorklogPreferences = createAsyncThunk<
  {
    filters: WorklogFiltersState;
    displayProperties: WorklogDisplayProperties | null;
  },
  string
>('worklog/loadPreferences', async slug => {
  try {
    const [rawFilters, rawProps] = await Promise.all([
      AsyncStorage.getItem(filtersStorageKey(slug)),
      AsyncStorage.getItem(DISPLAY_PROPS_STORAGE_KEY),
    ]);
    const parsedFilters = rawFilters ? JSON.parse(rawFilters) : null;
    const parsedProps = rawProps ? JSON.parse(rawProps) : null;

    const filters: WorklogFiltersState = {
      project: Array.isArray(parsedFilters?.project)
        ? parsedFilters.project.filter(Boolean)
        : [],
      user: Array.isArray(parsedFilters?.user)
        ? parsedFilters.user.filter(Boolean)
        : [],
      teams: Array.isArray(parsedFilters?.teams)
        ? parsedFilters.teams.filter(Boolean)
        : [],
      worklog_type: Array.isArray(parsedFilters?.worklog_type)
        ? parsedFilters.worklog_type.filter(Boolean)
        : [],
      start_date:
        typeof parsedFilters?.start_date === 'string'
          ? parsedFilters.start_date
          : '',
      end_date:
        typeof parsedFilters?.end_date === 'string'
          ? parsedFilters.end_date
          : '',
    };

    const displayProperties: WorklogDisplayProperties | null =
      parsedProps && typeof parsedProps === 'object'
        ? {
            ...WORKLOG_DEFAULT_DISPLAY_PROPERTIES,
            ...parsedProps,
          }
        : null;

    return { filters, displayProperties };
  } catch {
    return {
      filters: { ...emptyWorklogFilters },
      displayProperties: null,
    };
  }
});

export function persistWorklogFilters(
  slug: string,
  filters: WorklogFiltersState,
): void {
  if (!slug) {
    return;
  }
  AsyncStorage.setItem(filtersStorageKey(slug), JSON.stringify(filters)).catch(
    () => {},
  );
}

export function persistWorklogDisplayProperties(
  props: WorklogDisplayProperties,
): void {
  AsyncStorage.setItem(
    DISPLAY_PROPS_STORAGE_KEY,
    JSON.stringify(props),
  ).catch(() => {});
}

export interface FetchWorklogsArgs {
  slug: string;
  page?: number;
  append?: boolean;
  search?: string;
  filters?: WorklogFiltersState;
  orderBy?: string;
}

export const fetchWorklogs = createAsyncThunk<
  { data: WorklogGetResponse; page: number; append: boolean },
  FetchWorklogsArgs
>('worklog/fetchWorklogs', async (args, { getState, rejectWithValue }) => {
  try {
    const state = (getState() as { worklog: WorklogState }).worklog;
    const page = args.page ?? 0;
    const append = args.append ?? false;
    const search = args.search ?? state.searchQuery;
    const filters = args.filters ?? state.filters;
    const orderBy = args.orderBy ?? state.orderBy;

    const params: Record<string, any> = {
      per_page: WORKLOG_PAGE_SIZE,
      cursor: worklogPageCursor(page),
    };

    if (search && search.trim()) {
      params.search = search.trim();
    }
    if (orderBy) {
      params.order_by = orderBy;
    }
    if (filters.project.length > 0) {
      params.project = filters.project.join(',');
    }
    if (filters.user.length > 0) {
      params.user = filters.user.join(',');
    }
    if (filters.teams.length > 0) {
      params.teams = filters.teams.join(',');
    }
    if (filters.worklog_type.length > 0) {
      params.worklog_type = filters.worklog_type.join(',');
    }
    if (filters.start_date) {
      params.start_date = filters.start_date;
    }
    if (filters.end_date) {
      params.end_date = filters.end_date;
    }

    const res = await apiRequest({
      url: APIs.worklogs(args.slug),
      method: HttpMethod.get,
      params,
      hasAuth: true,
      hasBody: false,
    });

    return {
      data: normalizeResponse(res.data),
      page,
      append,
    };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchWorklogById = createAsyncThunk<
  WorklogItem,
  { slug: string; worklogId: string }
>('worklog/fetchWorklogById', async ({ slug, worklogId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.worklogDetail(slug, worklogId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return res.data as WorklogItem;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchIssueWorklogs = createAsyncThunk<
  { issueId: string; results: WorklogItem[] },
  {
    slug: string;
    issueId: string;
    types?: string[];
    subTicketIds?: string[];
    search?: string;
    orderBy?: string;
  }
>(
  'worklog/fetchIssueWorklogs',
  async (
    { slug, issueId, types = [], subTicketIds = [], search, orderBy },
    { rejectWithValue },
  ) => {
    try {
      const issueParam = [issueId, ...subTicketIds].filter(Boolean).join(',');
      const params: Record<string, any> = {
        issue: issueParam,
      };
      if (types.length > 0) {
        params.worklog_type = types.join(',');
      }
      if (search && search.trim()) {
        params.search = search.trim();
      }
      if (orderBy) {
        params.order_by = orderBy;
      }

      const res = await apiRequest({
        url: APIs.worklogs(slug),
        method: HttpMethod.get,
        params,
        hasAuth: true,
        hasBody: false,
      });

      const normalized = normalizeResponse(res.data);
      return {
        issueId,
        results: normalized.results ?? [],
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchTeamspaces = createAsyncThunk<TeamspaceItem[], string>(
  'worklog/fetchTeamspaces',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.teamspaces(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList<TeamspaceItem>(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const createWorklog = createAsyncThunk<
  WorklogItem,
  { slug: string; data: Partial<WorklogItem> }
>('worklog/createWorklog', async ({ slug, data }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.worklogs(slug),
      method: HttpMethod.post,
      data,
      hasAuth: true,
    });
    return res.data as WorklogItem;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const updateWorklog = createAsyncThunk<
  WorklogItem,
  {
    slug: string;
    worklogId: string;
    data: Partial<WorklogItem>;
    previous?: WorklogItem;
  }
>(
  'worklog/updateWorklog',
  async ({ slug, worklogId, data }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.worklogDetail(slug, worklogId),
        method: HttpMethod.patch,
        data,
        hasAuth: true,
      });
      return {
        ...data,
        ...(res.data ?? {}),
        id: worklogId,
      } as WorklogItem;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteWorklog = createAsyncThunk<
  string,
  { slug: string; worklogId: string }
>('worklog/deleteWorklog', async ({ slug, worklogId }, { rejectWithValue }) => {
  try {
    await apiRequest({
      url: APIs.worklogDetail(slug, worklogId),
      method: HttpMethod.delete,
      hasAuth: true,
      hasBody: false,
    });
    return worklogId;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

function replaceItem(
  list: WorklogItem[],
  next: WorklogItem,
): { list: WorklogItem[]; found: boolean; prev?: WorklogItem } {
  let found = false;
  let prev: WorklogItem | undefined;
  const updated = list.map(item => {
    if (item.id === next.id) {
      found = true;
      prev = item;
      return { ...item, ...next, id: next.id };
    }
    return item;
  });
  return { list: updated, found, prev };
}

const worklogSlice = createSlice({
  name: 'worklog',
  initialState,
  reducers: {
    setWorklogSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setWorklogFilters(state, action: PayloadAction<WorklogFiltersState>) {
      state.filters = action.payload;
    },
    toggleWorklogFilterValue(
      state,
      action: PayloadAction<{
        key: 'project' | 'user' | 'teams' | 'worklog_type';
        value: string;
      }>,
    ) {
      const { key, value } = action.payload;
      const current = state.filters[key];
      state.filters[key] = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value];
    },
    setWorklogDateRange(
      state,
      action: PayloadAction<{ start_date: string; end_date: string }>,
    ) {
      state.filters.start_date = action.payload.start_date;
      state.filters.end_date = action.payload.end_date;
    },
    resetWorklogFilters(state) {
      state.filters = { ...emptyWorklogFilters };
    },
    setWorklogOrderBy(state, action: PayloadAction<string>) {
      state.orderBy = action.payload;
    },
    toggleWorklogDisplayProperty(
      state,
      action: PayloadAction<keyof WorklogDisplayProperties>,
    ) {
      const key = action.payload;
      state.displayProperties[key] = !state.displayProperties[key];
    },
    setWorklogLayout(state, action: PayloadAction<WorklogLayoutType>) {
      state.activeLayout = action.payload;
    },
    clearWorklogDetail(state) {
      state.worklogDetail = null;
      state.detailStatus = StateEnum.idle;
    },
    clearIssueWorklogs(state) {
      state.issueWorklogs = [];
      state.loadedIssueId = '';
      state.issueWorklogsStatus = StateEnum.idle;
    },
    clearWorklogState(state) {
      Object.assign(state, {
        ...initialState,
        filters: { ...emptyWorklogFilters },
        displayProperties: { ...WORKLOG_DEFAULT_DISPLAY_PROPERTIES },
      });
    },
  },
  extraReducers: builder => {
    builder
      .addCase(loadWorklogPreferences.fulfilled, (state, action) => {
        state.filters = action.payload.filters;
        if (action.payload.displayProperties) {
          state.displayProperties = action.payload.displayProperties;
        }
      })
      .addCase(fetchWorklogs.pending, (state, action) => {
        state.activeListRequestId = action.meta.requestId;
        state.error = null;
        if (action.meta.arg.append) {
          state.isFetchingMore = true;
        } else {
          state.status = StateEnum.loading;
        }
      })
      .addCase(fetchWorklogs.fulfilled, (state, action) => {
        if (
          state.activeListRequestId &&
          state.activeListRequestId !== action.meta.requestId
        ) {
          return;
        }
        const { data, page, append } = action.payload;
        state.page = page;
        state.totalPages = data.total_pages ?? 1;
        state.nextCursor = data.next_cursor ?? null;
        state.nextPageResults = Boolean(data.next_page_results);
        state.totalCount = data.total_count ?? data.results.length;
        if (data.total_worked_hours?.total_hours !== undefined) {
          state.totalWorkedMinutes = Math.max(
            0,
            Number(data.total_worked_hours.total_hours) || 0,
          );
        }
        if (append) {
          state.worklogs = mergeUniqueWorklogs(state.worklogs, data.results);
          state.isFetchingMore = false;
        } else {
          state.worklogs = mergeUniqueWorklogs([], data.results);
          state.status = StateEnum.success;
        }
      })
      .addCase(fetchWorklogs.rejected, (state, action) => {
        if (
          state.activeListRequestId &&
          state.activeListRequestId !== action.meta.requestId
        ) {
          return;
        }
        state.isFetchingMore = false;
        if (!action.meta.arg.append) {
          state.status = StateEnum.error;
        }
        state.error = String(action.payload ?? 'Failed to load worklogs');
      })
      .addCase(fetchWorklogById.pending, (state, action) => {
        state.activeDetailRequestId = action.meta.requestId;
        state.detailStatus = StateEnum.loading;
      })
      .addCase(fetchWorklogById.fulfilled, (state, action) => {
        if (
          state.activeDetailRequestId &&
          state.activeDetailRequestId !== action.meta.requestId
        ) {
          return;
        }
        state.worklogDetail = action.payload;
        state.detailStatus = StateEnum.success;
        // Also keep list item fresh if already loaded
        const replaced = replaceItem(state.worklogs, action.payload);
        if (replaced.found) {
          state.worklogs = replaced.list;
        }
      })
      .addCase(fetchWorklogById.rejected, (state, action) => {
        if (
          state.activeDetailRequestId &&
          state.activeDetailRequestId !== action.meta.requestId
        ) {
          return;
        }
        state.detailStatus = StateEnum.error;
      })
      .addCase(fetchIssueWorklogs.pending, (state, action) => {
        state.activeIssueRequestId = action.meta.requestId;
        state.issueWorklogsStatus = StateEnum.loading;
      })
      .addCase(fetchIssueWorklogs.fulfilled, (state, action) => {
        if (
          state.activeIssueRequestId &&
          state.activeIssueRequestId !== action.meta.requestId
        ) {
          return;
        }
        state.issueWorklogs = action.payload.results;
        state.loadedIssueId = action.payload.issueId;
        state.issueWorklogsStatus = StateEnum.success;
      })
      .addCase(fetchIssueWorklogs.rejected, (state, action) => {
        if (
          state.activeIssueRequestId &&
          state.activeIssueRequestId !== action.meta.requestId
        ) {
          return;
        }
        state.issueWorklogsStatus = StateEnum.error;
        state.loadedIssueId = action.meta.arg.issueId;
      })
      .addCase(fetchTeamspaces.pending, state => {
        state.teamspacesStatus = StateEnum.loading;
      })
      .addCase(fetchTeamspaces.fulfilled, (state, action) => {
        state.teamspaces = action.payload;
        state.teamspacesStatus = StateEnum.success;
      })
      .addCase(fetchTeamspaces.rejected, state => {
        state.teamspacesStatus = StateEnum.error;
      })
      .addCase(createWorklog.pending, state => {
        state.actionStatus = StateEnum.loading;
      })
      .addCase(createWorklog.fulfilled, (state, action) => {
        const created = action.payload;
        state.actionStatus = StateEnum.success;
        if (created?.id) {
          if (!state.worklogs.some(item => item.id === created.id)) {
            state.worklogs = [created, ...state.worklogs];
            state.totalCount += 1;
            state.totalWorkedMinutes += getWorklogMinutes(created);
          }
          if (
            state.loadedIssueId &&
            created.issue &&
            created.issue === state.loadedIssueId &&
            !state.issueWorklogs.some(item => item.id === created.id)
          ) {
            state.issueWorklogs = [created, ...state.issueWorklogs];
          }
        }
      })
      .addCase(createWorklog.rejected, state => {
        state.actionStatus = StateEnum.error;
      })
      .addCase(updateWorklog.pending, (state, action) => {
        state.actionStatus = StateEnum.loading;
        const { worklogId, data } = action.meta.arg;
        const existing =
          state.worklogs.find(item => item.id === worklogId) ??
          state.issueWorklogs.find(item => item.id === worklogId) ??
          (state.worklogDetail?.id === worklogId ? state.worklogDetail : undefined);
        if (existing) {
          const optimistic = { ...existing, ...data, id: worklogId };
          const delta = getWorklogMinutes(optimistic) - getWorklogMinutes(existing);
          const replaced = replaceItem(state.worklogs, optimistic);
          if (replaced.found) {
            state.worklogs = replaced.list;
            state.totalWorkedMinutes = Math.max(
              0,
              state.totalWorkedMinutes + delta,
            );
          }
          const replacedIssue = replaceItem(state.issueWorklogs, optimistic);
          if (replacedIssue.found) {
            state.issueWorklogs = replacedIssue.list;
          }
          if (state.worklogDetail?.id === worklogId) {
            state.worklogDetail = optimistic;
          }
        }
      })
      .addCase(updateWorklog.fulfilled, (state, action) => {
        state.actionStatus = StateEnum.success;
        const updated = action.payload;
        const replaced = replaceItem(state.worklogs, updated);
        if (replaced.found) {
          const delta =
            getWorklogMinutes(replaced.list.find(i => i.id === updated.id)) -
            getWorklogMinutes(replaced.prev);
          state.worklogs = replaced.list;
          state.totalWorkedMinutes = Math.max(
            0,
            state.totalWorkedMinutes + delta,
          );
        }
        const replacedIssue = replaceItem(state.issueWorklogs, updated);
        if (replacedIssue.found) {
          state.issueWorklogs = replacedIssue.list;
        }
        if (state.worklogDetail?.id === updated.id) {
          state.worklogDetail = { ...state.worklogDetail, ...updated };
        }
      })
      .addCase(updateWorklog.rejected, (state, action) => {
        state.actionStatus = StateEnum.error;
        const prev = action.meta.arg.previous;
        if (!prev?.id) {
          return;
        }
        const replaced = replaceItem(state.worklogs, prev);
        if (replaced.found) {
          const delta =
            getWorklogMinutes(prev) - getWorklogMinutes(replaced.prev);
          state.worklogs = replaced.list;
          state.totalWorkedMinutes = Math.max(
            0,
            state.totalWorkedMinutes + delta,
          );
        }
        const replacedIssue = replaceItem(state.issueWorklogs, prev);
        if (replacedIssue.found) {
          state.issueWorklogs = replacedIssue.list;
        }
        if (state.worklogDetail?.id === prev.id) {
          state.worklogDetail = prev;
        }
      })
      .addCase(deleteWorklog.pending, state => {
        state.actionStatus = StateEnum.loading;
      })
      .addCase(deleteWorklog.fulfilled, (state, action) => {
        state.actionStatus = StateEnum.success;
        const id = action.payload;
        const existing = state.worklogs.find(item => item.id === id);
        if (existing) {
          state.worklogs = state.worklogs.filter(item => item.id !== id);
          state.totalCount = Math.max(0, state.totalCount - 1);
          state.totalWorkedMinutes = Math.max(
            0,
            state.totalWorkedMinutes - getWorklogMinutes(existing),
          );
        }
        state.issueWorklogs = state.issueWorklogs.filter(item => item.id !== id);
        if (state.worklogDetail?.id === id) {
          state.worklogDetail = null;
        }
      })
      .addCase(deleteWorklog.rejected, state => {
        state.actionStatus = StateEnum.error;
      });
  },
});

export const {
  setWorklogSearchQuery,
  setWorklogFilters,
  toggleWorklogFilterValue,
  setWorklogDateRange,
  resetWorklogFilters,
  setWorklogOrderBy,
  toggleWorklogDisplayProperty,
  setWorklogLayout,
  clearWorklogDetail,
  clearIssueWorklogs,
  clearWorklogState,
} = worklogSlice.actions;

export default worklogSlice.reducer;
