import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { CRUD, HttpMethod, StateEnum } from '../../types/enums';
import type { IssueItem, ModuleItem } from '../../types/models';
import { extractList, normalizeIssue } from '../../utils/issueNormalizer';

export const MODULE_STATUSES = [
  { name: 'Backlog', value: 'backlog', color: 'rgba(94, 106, 210, 1)' },
  { name: 'Planned', value: 'planned', color: 'rgba(38, 181, 206, 1)' },
  { name: 'In Progress', value: 'in-progress', color: 'rgba(242, 201, 76, 1)' },
  { name: 'Paused', value: 'paused', color: 'rgba(255, 105, 0, 1)' },
  { name: 'Completed', value: 'completed', color: 'rgba(76, 183, 130, 1)' },
  { name: 'Cancelled', value: 'cancelled', color: 'rgba(204, 29, 16, 1)' },
] as const;

interface ModulesState {
  modules: ModuleItem[];
  favoriteModules: ModuleItem[];
  moduleDetail: ModuleItem | null;
  moduleIssues: IssueItem[];
  status: StateEnum;
  detailStatus: StateEnum;
  error: string | null;
}

const initialState: ModulesState = {
  modules: [],
  favoriteModules: [],
  moduleDetail: null,
  moduleIssues: [],
  status: StateEnum.empty,
  detailStatus: StateEnum.empty,
  error: null,
};

export const fetchModules = createAsyncThunk<
  ModuleItem[],
  { slug: string; projectId: string }
>('modules/fetchModules', async ({ slug, projectId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.listModules(slug, projectId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return extractList<ModuleItem>(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const mutateModule = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    method: CRUD;
    moduleId?: string;
    data?: Record<string, any>;
  }
>(
  'modules/mutateModule',
  async ({ slug, projectId, method, moduleId, data }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.listModules(slug, projectId);
      const url = moduleId ? `${base}${moduleId}/` : base;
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
      await dispatch(fetchModules({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const toggleFavoriteModule = createAsyncThunk<
  void,
  { slug: string; projectId: string; moduleId: string; isFavorite: boolean }
>(
  'modules/toggleFavoriteModule',
  async ({ slug, projectId, moduleId, isFavorite }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.favouriteModules(slug, projectId);
      await apiRequest({
        url: isFavorite ? `${base}${moduleId}/` : base,
        method: isFavorite ? HttpMethod.delete : HttpMethod.post,
        hasAuth: true,
        hasBody: !isFavorite,
        data: isFavorite ? undefined : { module: moduleId },
      });
      await dispatch(fetchModules({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchModuleDetail = createAsyncThunk<
  { detail: ModuleItem; issues: IssueItem[] },
  { slug: string; projectId: string; moduleId: string }
>(
  'modules/fetchModuleDetail',
  async ({ slug, projectId, moduleId }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as any;
      const [detailRes, issuesRes] = await Promise.all([
        apiRequest({
          url: `${APIs.listModules(slug, projectId)}${moduleId}/`,
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
        apiRequest({
          url: APIs.moduleIssues(slug, projectId, moduleId),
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

export const addIssuesToModule = createAsyncThunk<
  void,
  { slug: string; projectId: string; moduleId: string; issues: string[] }
>(
  'modules/addIssuesToModule',
  async ({ slug, projectId, moduleId, issues }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.moduleIssues(slug, projectId, moduleId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { issues },
      });
      await dispatch(fetchModuleDetail({ slug, projectId, moduleId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const changeIssueModules = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    issueId: string;
    modules: string[];
    removedModules: string[];
  }
>(
  'modules/changeIssueModules',
  async (
    { slug, projectId, issueId, modules, removedModules },
    { rejectWithValue },
  ) => {
    try {
      await apiRequest({
        url: APIs.issueModules(slug, projectId, issueId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { modules, removed_modules: removedModules },
      });
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const addModuleLink = createAsyncThunk<
  void,
  { slug: string; projectId: string; moduleId: string; title: string; url: string }
>(
  'modules/addModuleLink',
  async ({ slug, projectId, moduleId, title, url }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.moduleLinks(slug, projectId, moduleId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { title, url },
      });
      await dispatch(fetchModuleDetail({ slug, projectId, moduleId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const modulesSlice = createSlice({
  name: 'modules',
  initialState,
  reducers: {
    clearModulesState(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchModules.pending, state => {
        state.status = StateEnum.loading;
      })
      .addCase(fetchModules.fulfilled, (state, action) => {
        state.favoriteModules = action.payload.filter(m => m.is_favorite);
        state.modules = action.payload.filter(m => !m.is_favorite);
        state.status = StateEnum.success;
      })
      .addCase(fetchModules.rejected, (state, action) => {
        state.status = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch modules');
      })
      .addCase(fetchModuleDetail.pending, state => {
        state.detailStatus = StateEnum.loading;
      })
      .addCase(fetchModuleDetail.fulfilled, (state, action) => {
        state.moduleDetail = action.payload.detail;
        state.moduleIssues = action.payload.issues;
        state.detailStatus = StateEnum.success;
      })
      .addCase(fetchModuleDetail.rejected, state => {
        state.detailStatus = StateEnum.error;
      });
  },
});

export const { clearModulesState } = modulesSlice.actions;
export default modulesSlice.reducer;
