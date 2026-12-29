import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage, uploadMultipart } from '../../api/httpClient';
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
import { toIsoDateOnly } from '../../utils/timeManager';
import {
  isCacheFresh,
  SWR_TTL,
  type DashboardCacheEntry,
  type WorkspaceSnapshot,
} from '../../utils/swrCache';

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
  workspaceDepartments: Array<{ id: string; name: string; [key: string]: any }>;
  workspaceInvitationsMembers: any[];
  workspaceIntegrations: any[];
  availableIntegrations: Record<string, any>;
  githubIntegration: any;
  slackIntegration: any;
  role: Role;
  rawRole: number;
  urlAvailable: boolean;
  homeDashboardId: string | null;
  homeDashboardIdsBySlug: Record<string, string>;
  dashboardData: Record<string, any>;
  dashboardFetchedAt: number | null;
  dashboardCacheBySlug: Record<string, DashboardCacheEntry>;
  issuesClosedByMonth: Record<string, any>;
  issuesClosedFetchedAt: Record<number, number>;
  issuesClosedCacheBySlug: Record<string, Record<string, DashboardCacheEntry>>;
  selectedMonth: number;
  membersFetchedAtBySlug: Record<string, number>;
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
  workspaceDepartments: [],
  workspaceInvitationsMembers: [],
  workspaceIntegrations: [],
  availableIntegrations: {},
  githubIntegration: null,
  slackIntegration: null,
  role: Role.none,
  rawRole: 0,
  urlAvailable: false,
  homeDashboardId: null,
  homeDashboardIdsBySlug: {},
  dashboardData: {},
  dashboardFetchedAt: null,
  dashboardCacheBySlug: {},
  issuesClosedByMonth: {},
  issuesClosedFetchedAt: {},
  issuesClosedCacheBySlug: {},
  selectedMonth: new Date().getMonth() + 1,
  membersFetchedAtBySlug: {},
  globalSearchResults: emptySearchResults,
  workspaceState: StateEnum.empty,
  invitationsState: StateEnum.empty,
  membersState: StateEnum.empty,
  dashboardState: StateEnum.empty,
  issuesClosedMonthState: StateEnum.empty,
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
    ...(raw?.role !== undefined && raw?.role !== null
      ? { role: Number(raw.role) }
      : {}),
    ...(raw?.total_members !== undefined && raw?.total_members !== null
      ? { total_members: Number(raw.total_members) }
      : {}),
    ...(raw?.department_name !== undefined && raw?.department_name !== null
      ? { department_name: String(raw.department_name) }
      : {}),
  };
}

export const fetchWorkspaces = createAsyncThunk<
  { workspaces: WorkspaceModel[]; selected: WorkspaceModel },
  { lastWorkspaceId?: string | null; webUrl: string }
>(
  'workspace/fetchWorkspaces',
  async ({ lastWorkspaceId, webUrl }, { getState, rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.listWorkspaces,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const list = extractList(res.data).map(w => mapWorkspace(w, webUrl));
      const state = getState() as { workspace?: WorkspaceState };
      const currentSelectedId = state.workspace?.selectedWorkspace?.id;
      const targetId = lastWorkspaceId || currentSelectedId;
      const matched =
        (targetId ? list.find(w => w.id === targetId) : undefined) ??
        (currentSelectedId
          ? list.find(w => w.id === currentSelectedId)
          : undefined) ??
        list[0] ??
        emptyWorkspace;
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

export const uploadWorkspaceLogo = createAsyncThunk<
  WorkspaceModel,
  {
    slug: string;
    workspaceId: string;
    webUrl: string;
    file: { uri: string; name: string; type: string };
  }
>(
  'workspace/uploadWorkspaceLogo',
  async ({ slug, workspaceId, webUrl, file }, { rejectWithValue }) => {
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        name: file.name,
        type: file.type,
      } as any);
      formData.append('entity_identifier', workspaceId);
      formData.append('entity_type', 'WORKSPACE_LOGO');

      const uploadUrl = APIs.chatAssetUpload(slug);
      const res = await uploadMultipart({ url: uploadUrl, formData });
      const assetId = res.data?.asset_id;
      if (assetId) {
        await apiRequest({
          url: `${uploadUrl}${encodeURIComponent(String(assetId))}/`,
          method: HttpMethod.patch,
          hasAuth: true,
          hasBody: false,
        });
      }
      const logoUrl = String(
        res.data?.asset_url ?? res.data?.asset ?? res.data?.url ?? '',
      );
      const patchRes = await apiRequest({
        url: APIs.retrieveWorkspace(slug),
        method: HttpMethod.patch,
        hasAuth: true,
        data: { logo_url: logoUrl },
      });
      return mapWorkspace(patchRes.data, webUrl);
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

export const fetchUserRole = createAsyncThunk<
  { role: Role; rawRole: number },
  string
>(
  'workspace/fetchUserRole',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.retrieveUserRoleOnWorkspace(slug),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return {
        role: parseRole(res.data?.role),
        rawRole: Number(res.data?.role ?? 0) || 0,
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const workspaceMembersInFlight = new Map<string, Promise<WorkspaceMember[]>>();
const dashboardInFlight = new Map<string, Promise<Record<string, any>>>();
const issuesClosedInFlight = new Map<
  string,
  Promise<{ data: Record<string, any>; month: number }>
>();

export function resetWorkspaceInFlightCaches(): void {
  workspaceMembersInFlight.clear();
  dashboardInFlight.clear();
  issuesClosedInFlight.clear();
}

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
}, {
  condition: (slug, { getState }) => {
    if (!slug) return false;
    if (workspaceMembersInFlight.has(slug)) return false;
    const ws = (getState() as { workspace?: WorkspaceState }).workspace;
    if (!ws) return true;
    const hasMembers =
      ws.selectedWorkspace?.slug === slug && ws.workspaceMembers.length > 0;
    if (
      hasMembers &&
      isCacheFresh(ws.membersFetchedAtBySlug?.[slug], SWR_TTL.workspaceMembers)
    ) {
      return false;
    }
    return true;
  },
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

export const updatePendingInvite = createAsyncThunk<
  any,
  { slug: string; inviteId: string; data: Record<string, any> }
>(
  'workspace/updatePendingInvite',
  async ({ slug, inviteId, data }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.pendingInvites(slug)}${inviteId}/`,
        method: HttpMethod.patch,
        hasAuth: true,
        data,
      });
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchWorkspaceDepartments = createAsyncThunk<
  Array<{ id: string; name: string; [key: string]: any }>,
  string
>(
  'workspace/fetchWorkspaceDepartments',
  async (slug, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.workspaceDepartments(slug),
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

export const fetchWorkspaceMembersDirectory = createAsyncThunk<
  WorkspaceMember[],
  { slug: string; includeSuspended?: boolean; search?: string; roles?: string }
>(
  'workspace/fetchWorkspaceMembersDirectory',
  async (
    { slug, includeSuspended = false, search = '', roles = '' },
    { rejectWithValue },
  ) => {
    try {
      const all: any[] = [];
      const limit = 100;
      let offset = 0;
      const baseUrl = APIs.getWorkspaceMembers(slug);
      const sep = baseUrl.includes('?') ? '&' : '?';

      for (let page = 0; page < 25; page++) {
        const params: string[] = [
          `limit=${limit}`,
          `offset=${offset}`,
          'exclude_bots=true',
        ];
        if (includeSuspended) params.push('include_suspended=true');
        if (search.trim()) {
          params.push(`search=${encodeURIComponent(search.trim())}`);
        }
        if (roles.trim()) {
          params.push(`roles=${encodeURIComponent(roles.trim())}`);
        }
        const res = await apiRequest({
          url: `${baseUrl}${sep}${params.join('&')}`,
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
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const inactiveWorkspaceMember = createAsyncThunk<
  string,
  { slug: string; userId: string }
>(
  'workspace/inactiveWorkspaceMember',
  async ({ slug, userId }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.inactiveWorkspaceMember(slug, userId),
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      await dispatch(fetchWorkspaceMembers(slug));
      return userId;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const activateWorkspaceMember = createAsyncThunk<
  string,
  { slug: string; membershipId: string }
>(
  'workspace/activateWorkspaceMember',
  async ({ slug, membershipId }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.activateWorkspaceMember(slug, membershipId),
        method: HttpMethod.post,
        hasAuth: true,
        hasBody: false,
      });
      await dispatch(fetchWorkspaceMembers(slug));
      return membershipId;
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

function getWeekDateRange(): { start: string; end: string; today: string } {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return {
    start: toIsoDateOnly(start),
    end: toIsoDateOnly(end),
    today: toIsoDateOnly(now),
  };
}

function getIssueStateGroup(issue: any): string {
  return String(
    issue?.state_detail?.group ?? issue?.state_group ?? '',
  ).toLowerCase();
}

function extractDateOnly(value?: string | null): string {
  if (!value) {
    return '';
  }
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

function buildWeeklyCompletedCounts(issues: any[], month: number): Array<{
  week_in_month: number;
  completed_count: number;
}> {
  const counts = [0, 0, 0, 0, 0];
  const currentYear = new Date().getFullYear();

  for (const issue of issues) {
    const group = getIssueStateGroup(issue);
    const completedRaw = issue?.completed_at;
    const isCompleted =
      Boolean(completedRaw) || group === 'completed' || group === 'done';
    if (!isCompleted) {
      continue;
    }
    const dateVal = completedRaw || issue?.updated_at;
    if (!dateVal) {
      continue;
    }
    const parsed = new Date(dateVal);
    if (Number.isNaN(parsed.getTime())) {
      continue;
    }
    if (parsed.getFullYear() !== currentYear || parsed.getMonth() + 1 !== month) {
      continue;
    }
    const weekIdx = Math.min(4, Math.floor((parsed.getDate() - 1) / 7));
    counts[weekIdx] += 1;
  }

  return counts.map((completed_count, idx) => ({
    week_in_month: idx + 1,
    completed_count,
  }));
}

function deduplicateIssues(issues: any[]): any[] {
  const seen = new Set<string>();
  const result: any[] = [];
  for (const issue of issues) {
    if (!issue || typeof issue !== 'object') {
      continue;
    }
    const key = issue.id
      ? String(issue.id)
      : `${issue.project_id ?? issue.project ?? ''}-${issue.sequence_id ?? ''}-${issue.name ?? ''}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(issue);
  }
  return result;
}

export const fetchDashboard = createAsyncThunk<
  Record<string, any>,
  { slug: string; force?: boolean }
>(
  'workspace/fetchDashboard',
  async ({ slug }, { getState, rejectWithValue }) => {
    const existing = dashboardInFlight.get(slug);
    if (existing) {
      return existing;
    }

    const req = (async () => {
      const state = getState() as any;
      const userId = String(state?.profile?.userProfile?.id ?? '');
      const { start: weekStart, end: weekEnd, today } = getWeekDateRange();

      const safeGet = async (url: string) => {
        try {
          const res = await apiRequest({
            url,
            method: HttpMethod.get,
            hasAuth: true,
            hasBody: false,
          });
          return res.data;
        } catch {
          return null;
        }
      };

      const fetchWidgets = async (dashId: string) =>
        Promise.all([
          safeGet(
            APIs.dashboardWidgetStats(slug, dashId, {
              widget_key: 'overview_stats',
            }),
          ),
          safeGet(
            APIs.dashboardWidgetStats(slug, dashId, {
              widget_key: 'assigned_issues',
              issue_type: 'overdue',
            }),
          ),
          safeGet(
            APIs.dashboardWidgetStats(slug, dashId, {
              widget_key: 'assigned_issues',
              issue_type: 'upcoming',
              target_date: `${weekStart};after,${weekEnd};before`,
            }),
          ),
          safeGet(
            APIs.dashboardWidgetStats(slug, dashId, {
              widget_key: 'issues_by_state_groups',
            }),
          ),
        ]);

      let dashboardId: string | null =
        state?.workspace?.homeDashboardIdsBySlug?.[slug] ??
        (state?.workspace?.selectedWorkspace?.slug === slug
          ? state?.workspace?.homeDashboardId ?? null
          : null);

      let userStatsRes: any = null;
      let overviewRes: any = null;
      let overdueRes: any = null;
      let dueWeekRes: any = null;
      let stateGroupRes: any = null;

      if (dashboardId) {
        // Fast path: cached homeDashboardId lets us fetch everything in ONE parallel round
        [userStatsRes, [overviewRes, overdueRes, dueWeekRes, stateGroupRes]] =
          await Promise.all([
            userId
              ? safeGet(APIs.userStats(slug, userId))
              : Promise.resolve(null),
            fetchWidgets(dashboardId),
          ]);
      } else {
        // Cold path: fetch dashboardId + userStats first, then widgets
        const [homeRes, statsRes] = await Promise.all([
          safeGet(APIs.homeDashboard(slug)),
          userId
            ? safeGet(APIs.userStats(slug, userId))
            : Promise.resolve(null),
        ]);
        userStatsRes = statsRes;
        dashboardId = homeRes?.dashboard?.id
          ? String(homeRes.dashboard.id)
          : null;
        if (dashboardId) {
          [overviewRes, overdueRes, dueWeekRes, stateGroupRes] =
            await fetchWidgets(dashboardId);
        }
      }

      const widgetOverdue = Array.isArray(overdueRes?.issues)
        ? overdueRes.issues
        : null;
      const widgetStateDist = Array.isArray(stateGroupRes)
        ? stateGroupRes.map((item: any) => ({
            state_group: item?.state ?? item?.state_group ?? 'state',
            name: item?.state ?? item?.state_group ?? 'State',
            state_count: Number(item?.count ?? item?.state_count ?? 0),
          }))
        : null;
      const userStatsDist = Array.isArray(userStatsRes?.state_distribution)
        ? userStatsRes.state_distribution
        : null;

      const hasWidgetCounts =
        overviewRes?.assigned_issues_count !== undefined ||
        userStatsRes?.assigned_issues !== undefined;
      const hasStateDist = Boolean(
        (widgetStateDist && widgetStateDist.some((s: any) => s.state_count > 0)) ||
          (userStatsDist && userStatsDist.length > 0),
      );
      const hasOverduePayload = widgetOverdue !== null;
      const hasDueWeekPayload =
        dueWeekRes?.count !== undefined || Array.isArray(dueWeekRes?.issues);

      // Only hit legacy dashboard / heavy 200-issue fallback when widget data is incomplete
      const needsFallback =
        !dashboardId ||
        !hasWidgetCounts ||
        !hasStateDist ||
        !hasOverduePayload ||
        !hasDueWeekPayload;

      let legacyRes: any = null;
      let userIssuesRes: any = null;
      if (needsFallback) {
        [legacyRes, userIssuesRes] = await Promise.all([
          safeGet(APIs.dashboard(slug)),
          userId && (!hasOverduePayload || !hasDueWeekPayload)
            ? safeGet(
                `${APIs.userIssues(slug, userId)}?assignees=${encodeURIComponent(userId)}&per_page=200`,
              )
            : Promise.resolve(null),
        ]);
      }

      const assignedIssues = extractList<any>(userIssuesRes);
      const derivedOverdue = assignedIssues
        .filter(issue => {
          const due = extractDateOnly(issue?.target_date);
          const grp = getIssueStateGroup(issue);
          return (
            Boolean(due) &&
            due < today &&
            grp !== 'completed' &&
            grp !== 'done' &&
            grp !== 'cancelled'
          );
        })
        .sort((a, b) =>
          extractDateOnly(a?.target_date).localeCompare(
            extractDateOnly(b?.target_date),
          ),
        );

      const derivedDueThisWeek = assignedIssues.filter(issue => {
        const due = extractDateOnly(issue?.target_date);
        const grp = getIssueStateGroup(issue);
        return (
          Boolean(due) &&
          due >= weekStart &&
          due <= weekEnd &&
          grp !== 'completed' &&
          grp !== 'done' &&
          grp !== 'cancelled'
        );
      }).length;

      const rawOverdueIssues =
        widgetOverdue && widgetOverdue.length > 0
          ? widgetOverdue
          : Array.isArray(legacyRes?.overdue_issues) &&
            legacyRes.overdue_issues.length > 0
          ? legacyRes.overdue_issues
          : derivedOverdue;
      const overdueIssues = deduplicateIssues(rawOverdueIssues);

      const legacyDist = Array.isArray(legacyRes?.state_distribution)
        ? legacyRes.state_distribution
        : [];

      const stateDistribution =
        widgetStateDist && widgetStateDist.some((s: any) => s.state_count > 0)
          ? widgetStateDist
          : userStatsDist && userStatsDist.length > 0
          ? userStatsDist
          : widgetStateDist ?? legacyDist;

      const assignedIssuesCount =
        overviewRes?.assigned_issues_count ??
        userStatsRes?.assigned_issues ??
        legacyRes?.assigned_issues_count ??
        assignedIssues.length;

      const pendingIssuesCount =
        userStatsRes?.pending_issues ??
        overviewRes?.pending_issues_count ??
        legacyRes?.pending_issues_count ??
        0;

      const completedIssuesCount =
        userStatsRes?.completed_issues ??
        overviewRes?.completed_issues_count ??
        legacyRes?.completed_issues_count ??
        0;

      const dueWeekCount =
        dueWeekRes?.count ??
        (Array.isArray(dueWeekRes?.issues)
          ? dueWeekRes.issues.length
          : undefined) ??
        legacyRes?.issues_due_week_count ??
        derivedDueThisWeek;

      return {
        ...(legacyRes ?? {}),
        home_dashboard_id: dashboardId,
        assigned_issues_count: Number(assignedIssuesCount ?? 0),
        pending_issues_count: Number(pendingIssuesCount ?? 0),
        completed_issues_count: Number(completedIssuesCount ?? 0),
        issues_due_week_count: Number(dueWeekCount ?? 0),
        overdue_issues: overdueIssues,
        state_distribution: stateDistribution,
      };
    })();

    dashboardInFlight.set(slug, req);
    try {
      return await req;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    } finally {
      dashboardInFlight.delete(slug);
    }
  },
  {
    condition: ({ slug, force }, { getState }) => {
      if (!slug) return false;
      if (dashboardInFlight.has(slug)) return false;
      if (force) return true;
      const ws = (getState() as { workspace?: WorkspaceState }).workspace;
      if (!ws) return true;
      const entry = ws.dashboardCacheBySlug?.[slug];
      if (
        entry &&
        Object.keys(entry.data).length > 0 &&
        isCacheFresh(entry.fetchedAt, SWR_TTL.dashboard)
      ) {
        return false;
      }
      return true;
    },
  },
);

export const fetchIssuesClosedByMonth = createAsyncThunk<
  { data: Record<string, any>; month: number },
  { slug: string; month: number; force?: boolean }
>(
  'workspace/fetchIssuesClosedByMonth',
  async ({ slug, month }, { getState, rejectWithValue }) => {
    const key = `${slug}|${month}`;
    const existing = issuesClosedInFlight.get(key);
    if (existing) {
      return existing;
    }

    const req = (async () => {
      const state = getState() as any;
      const userId = String(state?.profile?.userProfile?.id ?? '');
      const homeDashboardId =
        state?.workspace?.homeDashboardIdsBySlug?.[slug] ??
        state?.workspace?.homeDashboardId ??
        null;

      const safeGet = async (url: string) => {
        try {
          const res = await apiRequest({
            url,
            method: HttpMethod.get,
            hasAuth: true,
            hasBody: false,
          });
          return res.data;
        } catch {
          return null;
        }
      };

      // Try lightweight legacy endpoint first; only fetch 200 completed issues if empty
      const [legacyRes, widgetCompletedRes] = await Promise.all([
        safeGet(APIs.dashboard(slug, month)),
        homeDashboardId
          ? safeGet(
              APIs.dashboardWidgetStats(slug, homeDashboardId, {
                widget_key: 'assigned_issues',
                issue_type: 'completed',
              }),
            )
          : Promise.resolve(null),
      ]);

      const legacyCompleted = legacyRes?.completed_issues;
      if (Array.isArray(legacyCompleted) && legacyCompleted.length > 0) {
        return { data: legacyRes, month };
      }

      const userIssuesRes = userId
        ? await safeGet(
            `${APIs.userIssues(slug, userId)}?assignees=${encodeURIComponent(userId)}&state_group=completed&per_page=200`,
          )
        : null;

      const mergedMap = new Map<string, any>();
      for (const issue of [
        ...extractList<any>(userIssuesRes),
        ...(Array.isArray(widgetCompletedRes?.issues)
          ? widgetCompletedRes.issues
          : []),
      ]) {
        const issueKey = String(issue?.id ?? mergedMap.size);
        if (!mergedMap.has(issueKey)) {
          mergedMap.set(issueKey, issue);
        }
      }

      const weeklyCounts = buildWeeklyCompletedCounts(
        Array.from(mergedMap.values()),
        month,
      );

      return {
        data: { completed_issues: weeklyCounts },
        month,
      };
    })();

    issuesClosedInFlight.set(key, req);
    try {
      return await req;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    } finally {
      issuesClosedInFlight.delete(key);
    }
  },
  {
    condition: ({ slug, month, force }, { getState }) => {
      if (!slug) return false;
      const key = `${slug}|${month}`;
      if (issuesClosedInFlight.has(key)) return false;
      if (force) return true;
      const ws = (getState() as { workspace?: WorkspaceState }).workspace;
      if (!ws) return true;
      const entry = ws.issuesClosedCacheBySlug?.[slug]?.[String(month)];
      if (entry?.data && isCacheFresh(entry.fetchedAt, SWR_TTL.issuesClosed)) {
        return false;
      }
      return true;
    },
  },
);

export interface WorkspaceExportItem {
  id: string;
  provider: 'csv' | 'xlsx' | 'json' | string;
  status: 'processing' | 'completed' | 'failed' | 'expired' | string;
  url?: string;
  created_at: string;
  initiated_by_detail?: {
    display_name?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
  [key: string]: any;
}

export interface WorkspaceExportListResponse {
  results: WorkspaceExportItem[];
  next_cursor?: string;
  prev_cursor?: string;
  next_page_results?: boolean;
  prev_page_results?: boolean;
  total_results?: number;
  count?: number;
}

export const fetchWorkspaceExports = createAsyncThunk<
  WorkspaceExportListResponse,
  { slug: string; cursor?: string; perPage?: number }
>(
  'workspace/fetchWorkspaceExports',
  async ({ slug, cursor = '10:0:0', perPage = 10 }, { rejectWithValue }) => {
    try {
      const qs = `per_page=${encodeURIComponent(String(perPage))}&cursor=${encodeURIComponent(cursor)}`;
      const res = await apiRequest({
        url: `${APIs.exportIssues(slug)}?${qs}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const data = res.data;
      if (data && typeof data === 'object' && Array.isArray(data.results)) {
        return data as WorkspaceExportListResponse;
      }
      return { results: extractList<WorkspaceExportItem>(data) };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const createWorkspaceExport = createAsyncThunk<
  any,
  {
    slug: string;
    provider: 'csv' | 'xlsx' | 'json';
    project: string[];
    multiple: boolean;
  }
>(
  'workspace/createWorkspaceExport',
  async ({ slug, provider, project, multiple }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: APIs.exportIssues(slug),
        method: HttpMethod.post,
        hasAuth: true,
        data: { provider, project, multiple },
      });
      return res.data;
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
      const next = action.payload;
      const slugChanged = next.slug !== state.selectedWorkspace.slug;
      state.selectedWorkspace = next;
      if (slugChanged) {
        const cachedDash = state.dashboardCacheBySlug[next.slug];
        state.homeDashboardId = state.homeDashboardIdsBySlug[next.slug] ?? null;
        if (cachedDash) {
          state.dashboardData = cachedDash.data;
          state.dashboardFetchedAt = cachedDash.fetchedAt;
          state.dashboardState = StateEnum.success;
        } else {
          state.dashboardData = {};
          state.dashboardFetchedAt = null;
          state.dashboardState = StateEnum.empty;
        }

        const cachedClosedMap = state.issuesClosedCacheBySlug[next.slug] ?? {};
        const monthEntry = cachedClosedMap[String(state.selectedMonth)];
        const fetchedMap: Record<number, number> = {};
        Object.keys(cachedClosedMap).forEach(k => {
          fetchedMap[Number(k)] = cachedClosedMap[k].fetchedAt;
        });
        state.issuesClosedFetchedAt = fetchedMap;
        if (monthEntry) {
          state.issuesClosedByMonth = monthEntry.data;
          state.issuesClosedMonthState = StateEnum.success;
        } else {
          state.issuesClosedByMonth = {};
          state.issuesClosedMonthState = StateEnum.empty;
        }
        state.workspaceMembers = [];
      }
    },
    setSelectedMonthLocal(state, action: PayloadAction<number>) {
      const nextMonth = action.payload;
      state.selectedMonth = nextMonth;
      const slug = state.selectedWorkspace.slug;
      const cached = state.issuesClosedCacheBySlug[slug]?.[String(nextMonth)];
      if (cached) {
        state.issuesClosedByMonth = cached.data;
        state.issuesClosedMonthState = StateEnum.success;
      } else {
        state.issuesClosedByMonth = {};
        state.issuesClosedMonthState = StateEnum.empty;
      }
    },
    hydrateWorkspaceSnapshot(
      state,
      action: PayloadAction<{
        workspaces: WorkspaceModel[];
        selectedWorkspace: WorkspaceModel | null;
        role: Role;
        rawRole: number;
        byWorkspace: Record<string, WorkspaceSnapshot>;
      }>,
    ) {
      const { workspaces, selectedWorkspace, role, rawRole, byWorkspace } =
        action.payload;
      if (workspaces.length > 0) {
        state.workspaces = workspaces;
        state.workspaceState = StateEnum.success;
      }
      if (selectedWorkspace?.slug) {
        state.selectedWorkspace = selectedWorkspace;
      }
      if (role !== Role.none) {
        state.role = role;
        state.rawRole = rawRole;
      }
      Object.entries(byWorkspace).forEach(([slug, snap]) => {
        if (snap.homeDashboardId) {
          state.homeDashboardIdsBySlug[slug] = snap.homeDashboardId;
        }
        if (snap.dashboard?.data) {
          state.dashboardCacheBySlug[slug] = snap.dashboard;
        }
        if (
          snap.issuesClosedByMonth &&
          Object.keys(snap.issuesClosedByMonth).length > 0
        ) {
          state.issuesClosedCacheBySlug[slug] = {
            ...(state.issuesClosedCacheBySlug[slug] ?? {}),
            ...snap.issuesClosedByMonth,
          };
        }
      });

      const activeSlug = state.selectedWorkspace.slug;
      if (activeSlug) {
        if (state.homeDashboardIdsBySlug[activeSlug]) {
          state.homeDashboardId = state.homeDashboardIdsBySlug[activeSlug];
        }
        const activeDash = state.dashboardCacheBySlug[activeSlug];
        if (activeDash?.data) {
          state.dashboardData = activeDash.data;
          state.dashboardFetchedAt = activeDash.fetchedAt;
          state.dashboardState = StateEnum.success;
        }
        const activeClosedMap = state.issuesClosedCacheBySlug[activeSlug] ?? {};
        const monthEntry = activeClosedMap[String(state.selectedMonth)];
        const fetchedMap: Record<number, number> = {};
        Object.keys(activeClosedMap).forEach(k => {
          fetchedMap[Number(k)] = activeClosedMap[k].fetchedAt;
        });
        state.issuesClosedFetchedAt = fetchedMap;
        if (monthEntry?.data) {
          state.issuesClosedByMonth = monthEntry.data;
          state.issuesClosedMonthState = StateEnum.success;
        }
      }
    },
    clearGlobalSearch(state) {
      state.globalSearchResults = emptySearchResults;
      state.globalSearchState = StateEnum.idle;
    },
    clearWorkspaceState(state) {
      resetWorkspaceInFlightCaches();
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
      .addCase(joinWorkspaces.fulfilled, (state, action) => {
        const accepted = new Set(action.meta.arg);
        state.workspaceInvitations = state.workspaceInvitations.filter(
          inv => !accepted.has(String(inv?.id ?? '')),
        );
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
      .addCase(uploadWorkspaceLogo.fulfilled, (state, action) => {
        state.selectedWorkspace = action.payload;
        state.workspaces = state.workspaces.map(w =>
          w.id === action.payload.id ? action.payload : w,
        );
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
        state.role = action.payload.role;
        state.rawRole = action.payload.rawRole;
      })
      .addCase(fetchWorkspaceMembers.pending, state => {
        state.membersState = StateEnum.loading;
      })
      .addCase(fetchWorkspaceMembers.fulfilled, (state, action) => {
        state.workspaceMembers = action.payload;
        state.membersFetchedAtBySlug[action.meta.arg] = Date.now();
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
      .addCase(updatePendingInvite.fulfilled, (state, action) => {
        if (action.payload?.id) {
          state.workspaceInvitationsMembers =
            state.workspaceInvitationsMembers.map(inv =>
              inv.id === action.payload.id ? { ...inv, ...action.payload } : inv,
            );
        }
      })
      .addCase(fetchWorkspaceDepartments.fulfilled, (state, action) => {
        state.workspaceDepartments = action.payload;
      })
      .addCase(fetchDashboard.pending, state => {
        state.dashboardState = StateEnum.loading;
      })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        const slug = action.meta.arg.slug;
        const now = Date.now();
        state.dashboardCacheBySlug[slug] = {
          data: action.payload,
          fetchedAt: now,
        };
        if (action.payload?.home_dashboard_id) {
          const dashId = String(action.payload.home_dashboard_id);
          state.homeDashboardIdsBySlug[slug] = dashId;
          if (!state.selectedWorkspace.slug || state.selectedWorkspace.slug === slug) {
            state.homeDashboardId = dashId;
          }
        }
        if (!state.selectedWorkspace.slug || state.selectedWorkspace.slug === slug) {
          state.dashboardData = action.payload;
          state.dashboardFetchedAt = now;
          state.dashboardState = StateEnum.success;
        }
      })
      .addCase(fetchDashboard.rejected, state => {
        state.dashboardState = StateEnum.error;
      })
      .addCase(fetchIssuesClosedByMonth.pending, state => {
        state.issuesClosedMonthState = StateEnum.loading;
      })
      .addCase(fetchIssuesClosedByMonth.fulfilled, (state, action) => {
        const slug = action.meta.arg.slug;
        const month = action.payload.month;
        const now = Date.now();
        if (!state.issuesClosedCacheBySlug[slug]) {
          state.issuesClosedCacheBySlug[slug] = {};
        }
        state.issuesClosedCacheBySlug[slug][String(month)] = {
          data: action.payload.data,
          fetchedAt: now,
        };
        if (!state.selectedWorkspace.slug || state.selectedWorkspace.slug === slug) {
          state.issuesClosedFetchedAt[month] = now;
          if (state.selectedMonth === month) {
            state.issuesClosedByMonth = action.payload.data;
            state.issuesClosedMonthState = StateEnum.success;
          }
        }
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
  setSelectedMonthLocal,
  hydrateWorkspaceSnapshot,
  clearGlobalSearch,
  clearWorkspaceState,
} = workspaceSlice.actions;

export default workspaceSlice.reducer;
