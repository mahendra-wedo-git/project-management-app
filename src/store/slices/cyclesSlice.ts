import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { CRUD, HttpMethod, StateEnum } from '../../types/enums';
import type { CycleItem, IssueItem } from '../../types/models';
import { extractList, normalizeIssue } from '../../utils/issueNormalizer';

interface CyclesState {
  allCycles: CycleItem[];
  favoriteCycles: CycleItem[];
  activeCycles: CycleItem[];
  upcomingCycles: CycleItem[];
  completedCycles: CycleItem[];
  draftCycles: CycleItem[];
  cycleDetail: CycleItem | null;
  cycleIssues: IssueItem[];
  status: StateEnum;
  detailStatus: StateEnum;
  issuesStatus: StateEnum;
  error: string | null;
}

const initialState: CyclesState = {
  allCycles: [],
  favoriteCycles: [],
  activeCycles: [],
  upcomingCycles: [],
  completedCycles: [],
  draftCycles: [],
  cycleDetail: null,
  cycleIssues: [],
  status: StateEnum.empty,
  detailStatus: StateEnum.empty,
  issuesStatus: StateEnum.empty,
  error: null,
};

export const fetchCyclesByView = createAsyncThunk<
  { query: string; list: CycleItem[] },
  { slug: string; projectId: string; query: string }
>('cycles/fetchCyclesByView', async ({ slug, projectId, query }, { rejectWithValue }) => {
  try {
    const base = APIs.cycles(slug, projectId);
    const url = query ? `${base}?cycle_view=${query}` : base;
    const res = await apiRequest({
      url,
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return { query, list: extractList<CycleItem>(res.data) };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchAllCycleViews = createAsyncThunk<
  void,
  { slug: string; projectId: string }
>('cycles/fetchAllCycleViews', async ({ slug, projectId }, { dispatch }) => {
  await Promise.all(
    ['all', 'current', 'upcoming', 'completed', 'draft'].map(query =>
      dispatch(fetchCyclesByView({ slug, projectId, query })),
    ),
  );
});

export const checkCycleDates = createAsyncThunk<
  boolean,
  { slug: string; projectId: string; start_date: string; end_date: string }
>(
  'cycles/checkCycleDates',
  async ({ slug, projectId, start_date, end_date }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.dateCheck(slug, projectId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { start_date, end_date },
      });
      return Boolean(res.data?.status);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const mutateCycle = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    method: CRUD;
    cycleId?: string;
    data?: Record<string, any>;
  }
>(
  'cycles/mutateCycle',
  async ({ slug, projectId, method, cycleId, data }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.cycles(slug, projectId);
      const url = cycleId ? `${base}${cycleId}/` : base;
      await apiRequest({
        url,
        method:
          method === CRUD.create
            ? HttpMethod.post
            : method === CRUD.update
            ? HttpMethod.patch
            : HttpMethod.delete,
        hasAuth: true,
        hasBody: method !== CRUD.delete,
        data,
      });
      await dispatch(fetchAllCycleViews({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const toggleFavoriteCycle = createAsyncThunk<
  void,
  { slug: string; projectId: string; cycleId: string; isFavorite: boolean }
>(
  'cycles/toggleFavoriteCycle',
  async ({ slug, projectId, cycleId, isFavorite }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.toggleFavoriteCycle(slug, projectId);
      await apiRequest({
        url: isFavorite ? `${base}${cycleId}/` : base,
        method: isFavorite ? HttpMethod.delete : HttpMethod.post,
        hasAuth: true,
        hasBody: !isFavorite,
        data: isFavorite ? undefined : { cycle: cycleId },
      });
      await dispatch(fetchAllCycleViews({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchCycleDetail = createAsyncThunk<
  { detail: CycleItem; issues: IssueItem[] },
  { slug: string; projectId: string; cycleId: string }
>(
  'cycles/fetchCycleDetail',
  async ({ slug, projectId, cycleId }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as any;
      const [detailRes, issuesRes] = await Promise.all([
        apiRequest({
          url: `${APIs.cycles(slug, projectId)}${cycleId}/`,
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
        apiRequest({
          url: APIs.cycleIssues(slug, projectId, cycleId),
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
      ]);
      const issues = extractList(issuesRes.data).map(raw =>
        normalizeIssue(raw, {
          statesMap: state.projects.statesMap,
          membersList: state.projects.projectMembers,
          labelsList: state.projects.labels,
          projectsList: state.projects.projects,
          currentProject: state.projects.currentProject,
          workspaceSlug: slug,
        }),
      );
      return { detail: detailRes.data, issues };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const transferCycleIssues = createAsyncThunk<
  void,
  { slug: string; projectId: string; cycleId: string; newCycleId: string }
>(
  'cycles/transferCycleIssues',
  async ({ slug, projectId, cycleId, newCycleId }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.transferIssues(slug, projectId, cycleId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { new_cycle_id: newCycleId },
      });
      await dispatch(fetchCycleDetail({ slug, projectId, cycleId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const addIssuesToCycle = createAsyncThunk<
  void,
  { slug: string; projectId: string; cycleId: string; issues: string[] }
>(
  'cycles/addIssuesToCycle',
  async ({ slug, projectId, cycleId, issues }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.cycleIssues(slug, projectId, cycleId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { issues },
      });
      await dispatch(fetchCycleDetail({ slug, projectId, cycleId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const removeIssueFromCycle = createAsyncThunk<
  void,
  { slug: string; projectId: string; cycleId: string; issueId: string }
>(
  'cycles/removeIssueFromCycle',
  async ({ slug, projectId, cycleId, issueId }, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.removeCycleIssue(slug, projectId, cycleId, issueId),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const cyclesSlice = createSlice({
  name: 'cycles',
  initialState,
  reducers: {
    clearCyclesState(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchCyclesByView.pending, state => {
        state.status = StateEnum.loading;
      })
      .addCase(fetchCyclesByView.fulfilled, (state, action) => {
        const { query, list } = action.payload;
        if (query === 'all') {
          state.favoriteCycles = list.filter(c => c.is_favorite);
          state.allCycles = list.filter(c => !c.is_favorite);
        } else if (query === 'current') {
          state.activeCycles = list;
        } else if (query === 'upcoming') {
          state.upcomingCycles = list;
        } else if (query === 'completed') {
          state.completedCycles = list;
        } else if (query === 'draft') {
          state.draftCycles = list;
        }
        state.status = StateEnum.success;
      })
      .addCase(fetchCyclesByView.rejected, (state, action) => {
        state.status = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch cycles');
      })
      .addCase(fetchCycleDetail.pending, state => {
        state.detailStatus = StateEnum.loading;
        state.issuesStatus = StateEnum.loading;
      })
      .addCase(fetchCycleDetail.fulfilled, (state, action) => {
        state.cycleDetail = action.payload.detail;
        state.cycleIssues = action.payload.issues;
        state.detailStatus = StateEnum.success;
        state.issuesStatus = StateEnum.success;
      })
      .addCase(fetchCycleDetail.rejected, state => {
        state.detailStatus = StateEnum.error;
        state.issuesStatus = StateEnum.error;
      });
  },
});

export const { clearCyclesState } = cyclesSlice.actions;
export default cyclesSlice.reducer;
