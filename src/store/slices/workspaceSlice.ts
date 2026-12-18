import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { CRUD, HttpMethod, Role, StateEnum } from '../../types/enums';
import type {
  GlobalSearchResults,
  WorkspaceMember,
  WorkspaceModel,
} from '../../types/models';
import {
  extractList,
  normalizeMembers,
  parseRole,
} from '../../utils/issueNormalizer';

export const emptyWorkspace: WorkspaceModel = {
  id: '',
  name: '',
  slug: '',
  organization_size: '',
  logo: '',
  url: '',
};

const emptySearchResults: GlobalSearchResults = {
  workspace: [],
  project: [],
  issue: [],
  cycle: [],
  module: [],
  issue_view: [],
  page: [],
};

interface WorkspaceState {
  workspaces: WorkspaceModel[];
  selectedWorkspace: WorkspaceModel;
  workspaceInvitations: any[];
  workspaceMembers: WorkspaceMember[];
  workspaceInvitationsMembers: any[];
  workspaceIntegrations: any[];
  availableIntegrations: Record<string, any>;
  githubIntegration: any;
  slackIntegration: any;
  role: Role;
  urlAvailable: boolean;
  dashboardData: Record<string, any>;
  issuesClosedByMonth: Record<string, any>;
  selectedMonth: number;
  globalSearchResults: GlobalSearchResults;
  workspaceState: StateEnum;
  invitationsState: StateEnum;
  membersState: StateEnum;
  dashboardState: StateEnum;
  issuesClosedMonthState: StateEnum;
  globalSearchState: StateEnum;
  checkSlugState: StateEnum;
  actionState: StateEnum;
  error: string | null;
}

const initialState: WorkspaceState = {
  workspaces: [],
  selectedWorkspace: emptyWorkspace,
  workspaceInvitations: [],
  workspaceMembers: [],
  workspaceInvitationsMembers: [],
  workspaceIntegrations: [],
  availableIntegrations: {},
  githubIntegration: null,
  slackIntegration: null,
  role: Role.none,
  urlAvailable: false,
  dashboardData: {},
  issuesClosedByMonth: {},
  selectedMonth: new Date().getMonth() + 1,
  globalSearchResults: emptySearchResults,
  workspaceState: StateEnum.empty,
  invitationsState: StateEnum.empty,
  membersState: StateEnum.empty,
  dashboardState: StateEnum.loading,
  issuesClosedMonthState: StateEnum.loading,
  globalSearchState: StateEnum.idle,
  checkSlugState: StateEnum.empty,
  actionState: StateEnum.empty,
  error: null,
};

function mapWorkspace(raw: any, webUrl: string): WorkspaceModel {
  const slug = String(raw?.slug ?? '');
  return {
    ...raw,
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    slug,
    organization_size: String(raw?.organization_size ?? raw?.company_size ?? ''),
    logo: String(raw?.logo_url || raw?.logo || ''),
    url: `${webUrl}${slug}`,
  };
}

export const fetchWorkspaces = createAsyncThunk<
  { workspaces: WorkspaceModel[]; selected: WorkspaceModel },
  { lastWorkspaceId?: string | null; webUrl: string }
>(
  'workspace/fetchWorkspaces',
  async ({ lastWorkspaceId, webUrl }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.listWorkspaces,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const list = extractList(res.data).map(w => mapWorkspace(w, webUrl));
      const matched =
        list.find(w => w.id === lastWorkspaceId) ?? list[0] ?? emptyWorkspace;
      return { workspaces: list, selected: matched };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchWorkspaceInvitations = createAsyncThunk<any[]>(
  'workspace/fetchWorkspaceInvitations',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.listWorkspaceInvitation,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const joinWorkspaces = createAsyncThunk<void, string[]>(
  'workspace/joinWorkspaces',
  async (invitations, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.joinWorkspace,
        method: HttpMethod.post,
        hasAuth: true,
        data: { invitations },
      });
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const checkWorkspaceSlug = createAsyncThunk<boolean, string>(
  'workspace/checkWorkspaceSlug',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.workspaceSlugCheck(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return Boolean(res.data?.status);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const createWorkspace = createAsyncThunk<
  WorkspaceModel,
  { name: string; slug: string; organization_size: string; webUrl: string }
>(
  'workspace/createWorkspace',
  async ({ name, slug, organization_size, webUrl }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.createWorkspace,
        method: HttpMethod.post,
        hasAuth: true,
        data: { name, slug, organization_size },
      });
      await apiRequest({
        url: APIs.profile,
        method: HttpMethod.patch,
        hasAuth: true,
        data: { last_workspace_id: res.data.id },
      });
      return mapWorkspace(res.data, webUrl);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const updateWorkspace = createAsyncThunk<
  WorkspaceModel,
  { slug: string; data: Record<string, any>; webUrl: string }
>(
  'workspace/updateWorkspace',
  async ({ slug, data, webUrl }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.retrieveWorkspace(slug),
        method: HttpMethod.patch,
        hasAuth: true,
        data,
      });
      return mapWorkspace(res.data, webUrl);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteWorkspace = createAsyncThunk<string, string>(
  'workspace/deleteWorkspace',
  async (slug, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.retrieveWorkspace(slug),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      return slug;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const leaveWorkspace = createAsyncThunk<string, string>(
  'workspace/leaveWorkspace',
  async (slug, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.leaveWorkspace(slug),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      return slug;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchUserRole = createAsyncThunk<Role, string>(
  'workspace/fetchUserRole',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.retrieveUserRoleOnWorkspace(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return parseRole(res.data?.role);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const workspaceMembersInFlight = new Map<string, Promise<WorkspaceMember[]>>();

export const fetchWorkspaceMembers = createAsyncThunk<
  WorkspaceMember[],
  string
>('workspace/fetchWorkspaceMembers', async (slug, { rejectWithValue }) => {
  const existing = workspaceMembersInFlight.get(slug);
  if (existing) {
    return existing;
  }

  const req = (async () => {
    const all: any[] = [];
    const limit = 100;
    let offset = 0;
    const baseUrl = APIs.getWorkspaceMembers(slug);
    const sep = baseUrl.includes('?') ? '&' : '?';

    for (let page = 0; page < 25; page++) {
      const res = await apiRequest({
        url: `${baseUrl}${sep}limit=${limit}&offset=${offset}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const raw = res.data;
      if (Array.isArray(raw)) {
        all.push(...raw);
        break;
      }
      if (raw && typeof raw === 'object') {
        all.push(...extractList(raw));
        if (raw.next && String(raw.next).length > 0) {
          offset += limit;
          continue;
        }
      }
      break;
    }

    return normalizeMembers(all);
  })();

  workspaceMembersInFlight.set(slug, req);
  try {
    return await req;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  } finally {
    workspaceMembersInFlight.delete(slug);
  }
});

export const inviteToWorkspace = createAsyncThunk<
  void,
  { slug: string; emails: any[] | Array<{ email: string; role: string }> }
>(
  'workspace/inviteToWorkspace',
  async ({ slug, emails }, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.inviteToWorkspace(slug),
        method: HttpMethod.post,
        hasAuth: true,
        data: { emails },
      });
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchPendingInvites = createAsyncThunk<any[], string>(
  'workspace/fetchPendingInvites',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.pendingInvites(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const removePendingInvite = createAsyncThunk<
  string,
  { slug: string; inviteId: string }
>(
  'workspace/removePendingInvite',
  async ({ slug, inviteId }, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.pendingInvites(slug)}${inviteId}/`,
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      return inviteId;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const updateWorkspaceMember = createAsyncThunk<
  void,
  { slug: string; userId: string; data?: Record<string, any>; method: CRUD }
>(
  'workspace/updateWorkspaceMember',
  async ({ slug, userId, data, method }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.getWorkspaceMembers(slug)}${userId}/`,
        method: method === CRUD.update ? HttpMethod.patch : HttpMethod.delete,
        hasAuth: true,
        hasBody: method === CRUD.update,
        data,
      });
      await dispatch(fetchWorkspaceMembers(slug));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchDashboard = createAsyncThunk<
  Record<string, any>,
  { slug: string }
>('workspace/fetchDashboard', async ({ slug }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.dashboard(slug),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return res.data ?? {};
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchIssuesClosedByMonth = createAsyncThunk<
  { data: Record<string, any>; month: number },
  { slug: string; month: number }
>(
  'workspace/fetchIssuesClosedByMonth',
  async ({ slug, month }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.dashboard(slug, month),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return { data: res.data ?? {}, month };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchWorkspaceIntegrations = createAsyncThunk<any[], string>(
  'workspace/fetchWorkspaceIntegrations',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.workspaceIntegrations(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchAvailableIntegrations = createAsyncThunk<
  Record<string, any>,
  string
>(
  'workspace/fetchAvailableIntegrations',
  async (slug, { rejectWithValue }) => {
    try {
      const [availRes, instRes] = await Promise.all([
        apiRequest({
          url: APIs.integrations,
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
        apiRequest({
          url: APIs.workspaceIntegrations(slug),
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
      ]);
      const map: Record<string, any> = {};
      extractList(availRes.data).forEach(el => {
        if (el?.provider) {
          map[el.provider] = { ...el, installed: false };
        }
      });
      extractList(instRes.data).forEach(el => {
        const provider = el?.integration_detail?.provider;
        if (provider && map[provider]) {
          map[provider].installed = true;
        }
      });
      return map;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const performGlobalSearch = createAsyncThunk<
  GlobalSearchResults,
  { slug: string; query: string }
>(
  'workspace/performGlobalSearch',
  async ({ slug, query }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.globalSearch(slug)}?search=${encodeURIComponent(query)}&workspace_search=true`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const r = res.data?.results ?? {};
      return {
        workspace: r.workspace ?? [],
        project: r.project ?? [],
        issue: r.issue ?? [],
        cycle: r.cycle ?? [],
        module: r.module ?? [],
        issue_view: r.issue_view ?? [],
        page: r.page ?? [],
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    selectWorkspaceLocal(state, action: PayloadAction<WorkspaceModel>) {
      state.selectedWorkspace = action.payload;
    },
    clearGlobalSearch(state) {
      state.globalSearchResults = emptySearchResults;
      state.globalSearchState = StateEnum.idle;
    },
    clearWorkspaceState(state) {
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchWorkspaces.pending, state => {
        state.workspaceState = StateEnum.loading;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.workspaces = action.payload.workspaces;
        state.selectedWorkspace = action.payload.selected;
        state.workspaceState = StateEnum.success;
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.workspaceState = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to load workspaces');
      })
      .addCase(fetchWorkspaceInvitations.pending, state => {
        state.invitationsState = StateEnum.loading;
      })
      .addCase(fetchWorkspaceInvitations.fulfilled, (state, action) => {
        state.workspaceInvitations = action.payload;
        state.invitationsState = StateEnum.success;
      })
      .addCase(fetchWorkspaceInvitations.rejected, state => {
        state.invitationsState = StateEnum.error;
      })
      .addCase(checkWorkspaceSlug.pending, state => {
        state.checkSlugState = StateEnum.loading;
      })
      .addCase(checkWorkspaceSlug.fulfilled, (state, action) => {
        state.urlAvailable = action.payload;
        state.checkSlugState = StateEnum.success;
      })
      .addCase(checkWorkspaceSlug.rejected, state => {
        state.checkSlugState = StateEnum.error;
      })
      .addCase(createWorkspace.pending, state => {
        state.actionState = StateEnum.loading;
      })
      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.workspaces.push(action.payload);
        state.selectedWorkspace = action.payload;
        state.actionState = StateEnum.success;
      })
      .addCase(createWorkspace.rejected, (state, action) => {
        state.actionState = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to create workspace');
      })
      .addCase(updateWorkspace.pending, state => {
        state.actionState = StateEnum.loading;
      })
      .addCase(updateWorkspace.fulfilled, (state, action) => {
        state.selectedWorkspace = action.payload;
        state.workspaces = state.workspaces.map(w =>
          w.id === action.payload.id ? action.payload : w,
        );
        state.actionState = StateEnum.success;
      })
      .addCase(updateWorkspace.rejected, state => {
        state.actionState = StateEnum.error;
      })
      .addCase(deleteWorkspace.fulfilled, (state, action) => {
        state.workspaces = state.workspaces.filter(w => w.slug !== action.payload);
        state.selectedWorkspace = state.workspaces[0] ?? emptyWorkspace;
      })
      .addCase(leaveWorkspace.fulfilled, (state, action) => {
        state.workspaces = state.workspaces.filter(w => w.slug !== action.payload);
        state.selectedWorkspace = state.workspaces[0] ?? emptyWorkspace;
      })
      .addCase(fetchUserRole.fulfilled, (state, action) => {
        state.role = action.payload;
      })
      .addCase(fetchWorkspaceMembers.pending, state => {
        state.membersState = StateEnum.loading;
      })
      .addCase(fetchWorkspaceMembers.fulfilled, (state, action) => {
        state.workspaceMembers = action.payload;
        state.membersState = StateEnum.success;
      })
      .addCase(fetchWorkspaceMembers.rejected, state => {
        state.membersState = StateEnum.error;
      })
      .addCase(fetchPendingInvites.fulfilled, (state, action) => {
        state.workspaceInvitationsMembers = action.payload;
      })
      .addCase(removePendingInvite.fulfilled, (state, action) => {
        state.workspaceInvitationsMembers =
          state.workspaceInvitationsMembers.filter(i => i.id !== action.payload);
      })
      .addCase(fetchDashboard.pending, state => {
        state.dashboardState = StateEnum.loading;
      })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        state.dashboardData = action.payload;
        state.dashboardState = StateEnum.success;
      })
      .addCase(fetchDashboard.rejected, state => {
        state.dashboardState = StateEnum.error;
      })
      .addCase(fetchIssuesClosedByMonth.pending, state => {
        state.issuesClosedMonthState = StateEnum.loading;
      })
      .addCase(fetchIssuesClosedByMonth.fulfilled, (state, action) => {
        state.issuesClosedByMonth = action.payload.data;
        state.selectedMonth = action.payload.month;
        state.issuesClosedMonthState = StateEnum.success;
      })
      .addCase(fetchIssuesClosedByMonth.rejected, state => {
        state.issuesClosedMonthState = StateEnum.error;
      })
      .addCase(fetchWorkspaceIntegrations.fulfilled, (state, action) => {
        state.workspaceIntegrations = action.payload;
        state.githubIntegration =
          action.payload.find(
            i => i?.integration_detail?.provider === 'github',
          ) ?? null;
        state.slackIntegration =
          action.payload.find(
            i => i?.integration_detail?.provider === 'slack',
          ) ?? null;
      })
      .addCase(fetchAvailableIntegrations.fulfilled, (state, action) => {
        state.availableIntegrations = action.payload;
      })
      .addCase(performGlobalSearch.pending, state => {
        state.globalSearchState = StateEnum.loading;
      })
      .addCase(performGlobalSearch.fulfilled, (state, action) => {
        state.globalSearchResults = action.payload;
        state.globalSearchState = StateEnum.success;
      })
      .addCase(performGlobalSearch.rejected, state => {
        state.globalSearchState = StateEnum.error;
      });
  },
});

export const {
  selectWorkspaceLocal,
  clearGlobalSearch,
  clearWorkspaceState,
} = workspaceSlice.actions;

export default workspaceSlice.reducer;
