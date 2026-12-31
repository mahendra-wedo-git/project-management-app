import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { CRUD, HttpMethod, Role, StateEnum } from '../../types/enums';
import type {
  EstimateItem,
  LabelItem,
  ProjectModel,
  StateItem,
  TicketTypeItem,
  WorkspaceMember,
} from '../../types/models';
import {
  extractList,
  normalizeMembers,
  normalizeProject,
  normalizeStatesMap,
  parseRole,
} from '../../utils/issueNormalizer';
import { fetchWorkspaceMembers } from './workspaceSlice';
import {
  isCacheFresh,
  SWR_TTL,
  type ProjectsCacheEntry,
  type WorkspaceSnapshot,
} from '../../utils/swrCache';

interface ProjectsState {
  projectsActiveSlug: string;
  projects: ProjectModel[];
  starredProjects: any[];
  projectsCacheBySlug: Record<string, ProjectsCacheEntry>;
  projectsFetchedAtBySlug: Record<string, number>;
  activeProjectDataId: string | null;
  currentProject: ProjectModel | null;
  projectMembers: WorkspaceMember[];
  statesByGroup: Record<string, StateItem[]>;
  statesMap: Record<string, StateItem>;
  stateOrdering: string[];
  labels: LabelItem[];
  workspaceProjectStates: StateItem[];
  workspaceProjectLabels: LabelItem[];
  estimates: EstimateItem[];
  ticketTypes: TicketTypeItem[];
  projectGithubSync: any;
  projectSlackSync: any;
  role: Role;
  rawRole: number;
  roleByProjectId: Record<string, number>;
  roleLoadedForProjectId: string | null;
  projectsStatus: StateEnum;
  projectDetailStatus: StateEnum;
  actionStatus: StateEnum;
  estimatesStatus: StateEnum;
  statesStatus: StateEnum;
  labelsStatus: StateEnum;
  ticketTypesStatus: StateEnum;
  error: string | null;
}

const initialState: ProjectsState = {
  projectsActiveSlug: '',
  projects: [],
  starredProjects: [],
  projectsCacheBySlug: {},
  projectsFetchedAtBySlug: {},
  activeProjectDataId: null,
  currentProject: null,
  projectMembers: [],
  statesByGroup: {
    backlog: [],
    unstarted: [],
    started: [],
    completed: [],
    cancelled: [],
  },
  statesMap: {},
  stateOrdering: [],
  labels: [],
  workspaceProjectStates: [],
  workspaceProjectLabels: [],
  estimates: [],
  ticketTypes: [],
  projectGithubSync: null,
  projectSlackSync: null,
  role: Role.none,
  rawRole: 0,
  roleByProjectId: {},
  roleLoadedForProjectId: null,
  projectsStatus: StateEnum.empty,
  projectDetailStatus: StateEnum.empty,
  actionStatus: StateEnum.idle,
  estimatesStatus: StateEnum.idle,
  statesStatus: StateEnum.idle,
  labelsStatus: StateEnum.idle,
  ticketTypesStatus: StateEnum.idle,
  error: null,
};

const projectsInFlight = new Map<
  string,
  Promise<{ projects: ProjectModel[]; starred: any[] }>
>();

export function resetProjectsInFlightCaches(): void {
  projectsInFlight.clear();
}

export const fetchProjects = createAsyncThunk<
  { projects: ProjectModel[]; starred: any[] },
  { slug: string; force?: boolean }
>(
  'projects/fetchProjects',
  async ({ slug }, { getState, rejectWithValue }) => {
    const existing = projectsInFlight.get(slug);
    if (existing) {
      return existing;
    }

    const req = (async () => {
      const state = getState() as { projects: ProjectsState };
      let starred =
        state.projects.projectsActiveSlug === slug
          ? state.projects.starredProjects
          : state.projects.projectsCacheBySlug[slug]?.starred ?? [];
      const [projRes, favRes] = await Promise.all([
        apiRequest({
          url: APIs.listProjectDetails(slug),
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }).catch(() =>
          apiRequest({
            url: APIs.listProjects(slug),
            method: HttpMethod.get,
            hasAuth: true,
            hasBody: false,
          }),
        ),
        starred.length === 0
          ? apiRequest({
              url: `${APIs.favouriteProjects(slug)}?all=true`,
              method: HttpMethod.get,
              hasAuth: true,
              hasBody: false,
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (favRes) {
        starred = extractList(favRes.data).filter(
          e => e && (!e.entity_type || e.entity_type === 'project'),
        );
      }
      const favIds = new Set<string>(
        starred
          .map(e => String(e?.entity_identifier ?? e?.project ?? e?.id ?? ''))
          .filter(Boolean),
      );
      const projects = extractList(projRes.data).map(p =>
        normalizeProject(p, favIds),
      );
      return { projects, starred };
    })();

    projectsInFlight.set(slug, req);
    try {
      return await req;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    } finally {
      projectsInFlight.delete(slug);
    }
  },
  {
    condition: ({ slug, force }, { getState }) => {
      if (!slug) return false;
      if (projectsInFlight.has(slug)) return false;
      if (force) return true;
      const proj = (getState() as { projects?: ProjectsState }).projects;
      if (!proj) return true;
      const cached = proj.projectsCacheBySlug?.[slug];
      if (cached && isCacheFresh(cached.fetchedAt, SWR_TTL.projects)) {
        return false;
      }
      return true;
    },
  },
);

export const toggleFavoriteProject = createAsyncThunk<
  void,
  { slug: string; projectId: string; isFavorite: boolean }
>(
  'projects/toggleFavoriteProject',
  async ({ slug, projectId, isFavorite }, { getState, dispatch, rejectWithValue }) => {
    try {
      const state = getState() as { projects: ProjectsState };
      let url = APIs.favouriteProjects(slug);
      if (isFavorite) {
        const found = state.projects.starredProjects.find(
          f => f?.entity_identifier === projectId || f?.project === projectId,
        );
        const favId = String(found?.id ?? projectId);
        url = `${url}${favId}/`;
      }
      await apiRequest({
        url,
        method: isFavorite ? HttpMethod.delete : HttpMethod.post,
        hasAuth: true,
        hasBody: !isFavorite,
        data: isFavorite
          ? undefined
          : { entity_type: 'project', entity_identifier: projectId },
      });
      await dispatch(fetchProjects({ slug, force: true }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const createProject = createAsyncThunk<
  ProjectModel,
  { slug: string; data: Record<string, any> }
>('projects/createProject', async ({ slug, data }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.listProjects(slug),
      method: HttpMethod.post,
      hasAuth: true,
      data,
    });
    return normalizeProject(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const updateProject = createAsyncThunk<
  ProjectModel,
  { slug: string; projectId: string; data: Record<string, any> }
>(
  'projects/updateProject',
  async ({ slug, projectId, data }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.projectDetail(slug, projectId),
        method: HttpMethod.patch,
        hasAuth: true,
        data,
      });
      return normalizeProject(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteProject = createAsyncThunk<
  string,
  { slug: string; projectId: string }
>(
  'projects/deleteProject',
  async ({ slug, projectId }, { rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.projectDetail(slug, projectId),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      return projectId;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const joinProject = createAsyncThunk<
  string,
  { slug: string; projectId: string }
>('projects/joinProject', async ({ slug, projectId }, { dispatch, rejectWithValue }) => {
  try {
    await apiRequest({
      url: APIs.joinProject(slug),
      method: HttpMethod.post,
      hasAuth: true,
      data: { project_ids: [projectId] },
    });
    await dispatch(fetchProjects({ slug, force: true }));
    return projectId;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const leaveProject = createAsyncThunk<
  string,
  { slug: string; projectId: string }
>('projects/leaveProject', async ({ slug, projectId }, { dispatch, rejectWithValue }) => {
  try {
    await apiRequest({
      url: APIs.leaveProject(slug, projectId),
      method: HttpMethod.delete,
      hasAuth: true,
      hasBody: false,
    });
    await dispatch(fetchProjects({ slug, force: true }));
    return projectId;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchProjectDetail = createAsyncThunk<
  ProjectModel,
  { slug: string; projectId: string }
>(
  'projects/fetchProjectDetail',
  async ({ slug, projectId }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.projectDetail(slug, projectId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return normalizeProject(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchProjectMemberMe = createAsyncThunk<
  { projectId: string; role: Role; rawRole: number },
  { slug: string; projectId: string }
>(
  'projects/fetchProjectMemberMe',
  async ({ slug, projectId }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.userIssueView(slug, projectId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const rawRole = Number(res.data?.role ?? 0) || 0;
      return { projectId, role: parseRole(rawRole), rawRole };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchProjectMembers = createAsyncThunk<
  { projectId: string; members: WorkspaceMember[]; role: Role; rawRole: number },
  { slug: string; projectId: string; currentUserId?: string }
>(
  'projects/fetchProjectMembers',
  async ({ slug, projectId, currentUserId }, { dispatch, getState, rejectWithValue }) => {
    try {
      let state = getState() as {
        workspace: { workspaceMembers: WorkspaceMember[] };
      };
      if (state.workspace.workspaceMembers.length === 0) {
        try {
          await dispatch(fetchWorkspaceMembers(slug)).unwrap();
          state = getState() as {
            workspace: { workspaceMembers: WorkspaceMember[] };
          };
        } catch {
          // Continue even if workspace member lookup fails
        }
      }

      const all: any[] = [];
      const limit = 100;
      let offset = 0;
      const baseUrl = APIs.projectMembers(slug, projectId);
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

      const members = normalizeMembers(all, state.workspace.workspaceMembers);
      let role = Role.none;
      let rawRole = 0;
      if (currentUserId) {
        const me = members.find(m => m.member?.id === currentUserId);
        if (me) {
          rawRole = Number(me.role ?? 0) || 0;
          role = parseRole(rawRole);
        }
      }
      return { projectId, members, role, rawRole };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const inviteToProject = createAsyncThunk<
  void,
  { slug: string; projectId: string; members: Array<{ member_id: string; role: number }> }
>(
  'projects/inviteToProject',
  async ({ slug, projectId, members }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.inviteToProject(slug, projectId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { members },
      });
      await dispatch(fetchProjectMembers({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const updateProjectMember = createAsyncThunk<
  void,
  { slug: string; projectId: string; memberId: string; role?: number; method: CRUD }
>(
  'projects/updateProjectMember',
  async ({ slug, projectId, memberId, role, method }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.projectMembers(slug, projectId)}${memberId}/`,
        method: method === CRUD.update ? HttpMethod.patch : HttpMethod.delete,
        hasAuth: true,
        hasBody: method === CRUD.update,
        data: method === CRUD.update ? { role } : undefined,
      });
      await dispatch(fetchProjectMembers({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchStates = createAsyncThunk<
  {
    statesByGroup: Record<string, StateItem[]>;
    statesMap: Record<string, StateItem>;
    stateOrdering: string[];
  },
  { slug: string; projectId: string }
>('projects/fetchStates', async ({ slug, projectId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.states(slug, projectId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    const statesByGroup = normalizeStatesMap(res.data);
    const statesMap: Record<string, StateItem> = {};
    const stateOrdering: string[] = [];
    Object.values(statesByGroup).forEach(groupList => {
      groupList.forEach(s => {
        if (s?.id) {
          statesMap[s.id] = s;
          stateOrdering.push(s.id);
        }
      });
    });
    return { statesByGroup, statesMap, stateOrdering };
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const mutateState = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    method: CRUD;
    stateId?: string;
    data?: Record<string, any>;
  }
>(
  'projects/mutateState',
  async ({ slug, projectId, method, stateId, data }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.states(slug, projectId);
      const url = stateId ? `${base}${stateId}/` : base;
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
      await dispatch(fetchStates({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchLabels = createAsyncThunk<
  LabelItem[],
  { slug: string; projectId: string }
>('projects/fetchLabels', async ({ slug, projectId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.issueLabels(slug, projectId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return extractList<LabelItem>(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const mutateLabel = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    method: CRUD;
    labelId?: string;
    data?: Record<string, any>;
  }
>(
  'projects/mutateLabel',
  async ({ slug, projectId, method, labelId, data }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.issueLabels(slug, projectId);
      const url = labelId ? `${base}${labelId}/` : base;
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
      await dispatch(fetchLabels({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchEstimates = createAsyncThunk<
  EstimateItem[],
  { slug: string; projectId: string }
>('projects/fetchEstimates', async ({ slug, projectId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.listEstimates(slug, projectId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return extractList<EstimateItem>(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const mutateEstimate = createAsyncThunk<
  void,
  {
    slug: string;
    projectId: string;
    method: CRUD;
    estimateId?: string;
    data?: Record<string, any>;
  }
>(
  'projects/mutateEstimate',
  async ({ slug, projectId, method, estimateId, data }, { dispatch, rejectWithValue }) => {
    try {
      const base = APIs.listEstimates(slug, projectId);
      const url = estimateId ? `${base}${estimateId}/` : base;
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
      await dispatch(fetchEstimates({ slug, projectId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchWorkspaceProjectStates = createAsyncThunk<StateItem[], string>(
  'projects/fetchWorkspaceProjectStates',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.workspaceProjectStates(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList<StateItem>(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchWorkspaceProjectLabels = createAsyncThunk<LabelItem[], string>(
  'projects/fetchWorkspaceProjectLabels',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.workspaceProjectLabels(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList<LabelItem>(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchTicketTypes = createAsyncThunk<
  TicketTypeItem[],
  { slug: string; projectId: string }
>('projects/fetchTicketTypes', async ({ slug, projectId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.ticketTypes(slug, projectId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return extractList<TicketTypeItem>(res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const checkProjectIdentifier = createAsyncThunk<
  boolean,
  { slug: string; identifier: string }
>(
  'projects/checkProjectIdentifier',
  async ({ slug, identifier }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.projectIdentifier(slug, identifier),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return Boolean(res.data?.exists);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    setCurrentProject(state, action: PayloadAction<ProjectModel | null>) {
      state.currentProject = action.payload;
    },
    resetActiveProjectData(state, action: PayloadAction<string>) {
      const nextProjectId = action.payload;
      if (state.activeProjectDataId === nextProjectId) {
        return;
      }
      state.activeProjectDataId = nextProjectId;
      state.currentProject =
        state.projects.find(p => p.id === nextProjectId) ?? null;
      state.projectMembers = [];
      state.statesByGroup = {
        backlog: [],
        unstarted: [],
        started: [],
        completed: [],
        cancelled: [],
      };
      state.statesMap = {};
      state.stateOrdering = [];
      state.labels = [];
      state.estimates = [];
      state.ticketTypes = [];
      state.statesStatus = StateEnum.loading;
      const cachedRole = state.roleByProjectId[nextProjectId] ?? 0;
      state.rawRole = cachedRole;
      state.role = cachedRole > 0 ? parseRole(cachedRole) : Role.none;
      state.roleLoadedForProjectId = cachedRole > 0 ? nextProjectId : null;
    },
    switchProjectsWorkspace(state, action: PayloadAction<string>) {
      const nextSlug = action.payload;
      state.projectsActiveSlug = nextSlug;
      state.activeProjectDataId = null;
      state.currentProject = null;
      state.projectMembers = [];
      state.statesByGroup = {
        backlog: [],
        unstarted: [],
        started: [],
        completed: [],
        cancelled: [],
      };
      state.statesMap = {};
      state.stateOrdering = [];
      state.labels = [];
      state.workspaceProjectStates = [];
      state.workspaceProjectLabels = [];
      state.estimates = [];
      state.ticketTypes = [];
      state.role = Role.none;
      state.rawRole = 0;
      state.roleByProjectId = {};
      state.roleLoadedForProjectId = null;
      const cached = state.projectsCacheBySlug[nextSlug];
      if (cached) {
        state.projects = cached.projects;
        state.starredProjects = cached.starred;
        state.projectsStatus = StateEnum.success;
      } else {
        state.projects = [];
        state.starredProjects = [];
        state.projectsStatus = StateEnum.empty;
      }
    },
    hydrateProjectsSnapshot(
      state,
      action: PayloadAction<{
        selectedSlug: string;
        byWorkspace: Record<string, WorkspaceSnapshot>;
      }>,
    ) {
      const { selectedSlug, byWorkspace } = action.payload;
      Object.entries(byWorkspace).forEach(([slug, snap]) => {
        if (snap.projects && Array.isArray(snap.projects.projects)) {
          state.projectsCacheBySlug[slug] = snap.projects;
          state.projectsFetchedAtBySlug[slug] = snap.projects.fetchedAt;
        }
      });
      if (selectedSlug) {
        state.projectsActiveSlug = selectedSlug;
        const active = state.projectsCacheBySlug[selectedSlug];
        if (active) {
          state.projects = active.projects;
          state.starredProjects = active.starred;
          state.projectsStatus = StateEnum.success;
        }
      }
    },
    clearProjectsState(state) {
      resetProjectsInFlightCaches();
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchProjects.pending, state => {
        if (state.projects.length === 0) {
          state.projectsStatus = StateEnum.loading;
        }
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        const slug = action.meta.arg.slug;
        const now = Date.now();
        state.projectsCacheBySlug[slug] = {
          projects: action.payload.projects,
          starred: action.payload.starred,
          fetchedAt: now,
        };
        state.projectsFetchedAtBySlug[slug] = now;
        if (!state.projectsActiveSlug || state.projectsActiveSlug === slug) {
          state.projectsActiveSlug = slug;
          state.projects = action.payload.projects;
          state.starredProjects = action.payload.starred;
          state.projectsStatus = StateEnum.success;
        }
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.projectsStatus = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to fetch projects');
      })
      .addCase(createProject.pending, state => {
        state.actionStatus = StateEnum.loading;
      })
      .addCase(createProject.fulfilled, (state, action) => {
        state.projects.unshift(action.payload);
        state.actionStatus = StateEnum.success;
      })
      .addCase(createProject.rejected, (state, action) => {
        state.actionStatus = StateEnum.error;
        state.error = String(action.payload ?? 'Failed to create project');
      })
      .addCase(updateProject.fulfilled, (state, action) => {
        if (state.currentProject?.id === action.payload.id) {
          state.currentProject = { ...state.currentProject, ...action.payload };
        }
        state.projects = state.projects.map(p =>
          p.id === action.payload.id ? { ...p, ...action.payload } : p,
        );
      })
      .addCase(deleteProject.fulfilled, (state, action) => {
        state.projects = state.projects.filter(p => p.id !== action.payload);
        if (state.currentProject?.id === action.payload) {
          state.currentProject = null;
        }
      })
      .addCase(fetchProjectDetail.pending, (state, action) => {
        state.projectDetailStatus = StateEnum.loading;
        const nextProjectId = action.meta.arg.projectId;
        if (state.roleLoadedForProjectId !== nextProjectId) {
          const cachedRaw = state.roleByProjectId[nextProjectId] ?? 0;
          state.rawRole = cachedRaw;
          state.role = cachedRaw > 0 ? parseRole(cachedRaw) : Role.none;
          state.roleLoadedForProjectId = cachedRaw > 0 ? nextProjectId : null;
        }
      })
      .addCase(fetchProjectDetail.fulfilled, (state, action) => {
        state.currentProject = action.payload;
        state.projectDetailStatus = StateEnum.success;
      })
      .addCase(fetchProjectDetail.rejected, state => {
        state.projectDetailStatus = StateEnum.error;
      })
      .addCase(fetchProjectMemberMe.fulfilled, (state, action) => {
        const { projectId, role, rawRole } = action.payload;
        if (rawRole > 0) {
          state.roleByProjectId[projectId] = rawRole;
        }
        if (
          !state.currentProject?.id ||
          state.currentProject.id === projectId ||
          state.roleLoadedForProjectId !== state.currentProject.id
        ) {
          state.role = role;
          state.rawRole = rawRole;
          state.roleLoadedForProjectId = projectId;
        }
      })
      .addCase(fetchProjectMembers.fulfilled, (state, action) => {
        const { projectId, members, role, rawRole } = action.payload;
        state.projectMembers = members;
        if (rawRole > 0) {
          state.roleByProjectId[projectId] = rawRole;
          state.role = role;
          state.rawRole = rawRole;
          state.roleLoadedForProjectId = projectId;
        } else if (state.roleLoadedForProjectId !== projectId) {
          state.role = Role.none;
          state.rawRole = 0;
        }
      })
      .addCase(fetchWorkspaceMembers.fulfilled, (state, action) => {
        if (state.projectMembers.length > 0 && action.payload.length > 0) {
          state.projectMembers = normalizeMembers(
            state.projectMembers,
            action.payload,
          );
        }
      })
      .addCase(fetchStates.pending, state => {
        state.statesStatus = StateEnum.loading;
      })
      .addCase(fetchStates.fulfilled, (state, action) => {
        if (
          state.activeProjectDataId &&
          action.meta.arg.projectId !== state.activeProjectDataId
        ) {
          return;
        }
        state.statesByGroup = action.payload.statesByGroup;
        state.statesMap = action.payload.statesMap;
        state.stateOrdering = action.payload.stateOrdering;
        state.statesStatus = StateEnum.success;
      })
      .addCase(fetchStates.rejected, state => {
        state.statesStatus = StateEnum.error;
      })
      .addCase(fetchLabels.pending, state => {
        state.labelsStatus = StateEnum.loading;
      })
      .addCase(fetchLabels.fulfilled, (state, action) => {
        state.labels = action.payload;
        state.labelsStatus = StateEnum.success;
      })
      .addCase(fetchLabels.rejected, state => {
        state.labelsStatus = StateEnum.error;
      })
      .addCase(fetchEstimates.pending, state => {
        state.estimatesStatus = StateEnum.loading;
      })
      .addCase(fetchEstimates.fulfilled, (state, action) => {
        state.estimates = action.payload;
        state.estimatesStatus = StateEnum.success;
      })
      .addCase(fetchEstimates.rejected, state => {
        state.estimatesStatus = StateEnum.error;
      })
      .addCase(fetchWorkspaceProjectStates.fulfilled, (state, action) => {
        state.workspaceProjectStates = action.payload;
      })
      .addCase(fetchWorkspaceProjectLabels.fulfilled, (state, action) => {
        state.workspaceProjectLabels = action.payload;
      })
      .addCase(fetchTicketTypes.pending, state => {
        state.ticketTypesStatus = StateEnum.loading;
      })
      .addCase(fetchTicketTypes.fulfilled, (state, action) => {
        state.ticketTypes = action.payload;
        state.ticketTypesStatus = StateEnum.success;
      })
      .addCase(fetchTicketTypes.rejected, state => {
        state.ticketTypesStatus = StateEnum.error;
      });
  },
});

export const {
  setCurrentProject,
  resetActiveProjectData,
  switchProjectsWorkspace,
  hydrateProjectsSnapshot,
  clearProjectsState,
} = projectsSlice.actions;
export default projectsSlice.reducer;
