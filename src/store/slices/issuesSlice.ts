import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import {
  GroupBY,
  HttpMethod,
  IssueType,
  OrderBY,
  ProjectView,
  StateEnum,
} from '../../types/enums';
import type {
  DisplayProperties,
  IssueFilters,
  IssueItem,
  IssueViewConfig,
} from '../../types/models';
import {
  apiToGroupBy,
  apiToIssueType,
  apiToOrderBy,
  extractList,
  groupByToApi,
  groupIssues,
  issueTypeToApi,
  normalizeIssue,
  orderByToApi,
} from '../../utils/issueNormalizer';
import {
  buildMyIssuesConfigKey,
  isCacheFresh,
  SWR_TTL,
  type MyIssuesTabCache,
  type MyIssuesTabKey,
  type WorkspaceSnapshot,
} from '../../utils/swrCache';

export const defaultDisplayProperties: DisplayProperties = {
  assignee: true,
  estimate: false,
  dueDate: false,
  id: true,
  label: false,
  state: true,
  subIsseCount: false,
  linkCount: false,
  attachmentCount: false,
  priority: false,
  createdOn: false,
  updatedOn: false,
  startDate: false,
};

export const emptyFilters: IssueFilters = {
  assignees: [],
  created_by: [],
  labels: [],
  priority: [],
  state: [],
  target_date: [],
  start_date: [],
  state_group: [],
  subscriber: [],
};

export const defaultIssueViewConfig: IssueViewConfig = {
  projectView: ProjectView.kanban,
  groupBY: GroupBY.state,
  orderBY: OrderBY.lastCreated,
  issueType: IssueType.all,
  showSubIssues: true,
  showEmptyGroups: true,
  displayProperties: defaultDisplayProperties,
  filters: emptyFilters,
};

interface IssuesState {
  // Project issues
  activeIssuesProjectId: string | null;
  rawIssues: IssueItem[];
  groupedIssues: Record<string, IssueItem[]>;
  groupOrdering: string[];
  viewConfig: IssueViewConfig;
  issuesStatus: StateEnum;
  // Archived issues
  archivedIssues: IssueItem[];
  archivedGrouped: Record<string, IssueItem[]>;
  archivedOrdering: string[];
  archivedStatus: StateEnum;
  // My Issues
  myIssuesActiveSlug: string;
  myIssuesRaw: IssueItem[];
  myIssuesGrouped: Record<string, IssueItem[]>;
  myIssuesOrdering: string[];
  myIssuesConfig: IssueViewConfig;
  myIssuesTab: MyIssuesTabKey;
  myIssuesStatus: StateEnum;
  myIssuesStatusByTab: Record<MyIssuesTabKey, StateEnum>;
  myIssuesCacheByTab: Record<MyIssuesTabKey, MyIssuesTabCache | null>;
  myIssuesCacheByWorkspace: Record<
    string,
    Partial<Record<MyIssuesTabKey, MyIssuesTabCache>>
  >;
  // Issue Detail
  issueDetail: IssueItem | null;
  issueActivity: any[];
  issueComments: any[];
  subIssues: IssueItem[];
  searchIssuesResults: IssueItem[];
  issueDetailStatus: StateEnum;
  subIssuesStatus: StateEnum;
  commentsStatus: StateEnum;
  mutationStatus: StateEnum;
  error: string | null;
}

const initialState: IssuesState = {
  activeIssuesProjectId: null,
  rawIssues: [],
  groupedIssues: {},
  groupOrdering: [],
  viewConfig: defaultIssueViewConfig,
  issuesStatus: StateEnum.empty,
  archivedIssues: [],
  archivedGrouped: {},
  archivedOrdering: [],
  archivedStatus: StateEnum.empty,
  myIssuesActiveSlug: '',
  myIssuesRaw: [],
  myIssuesGrouped: {},
  myIssuesOrdering: [],
  myIssuesConfig: {
    ...defaultIssueViewConfig,
    projectView: ProjectView.list,
    groupBY: GroupBY.stateGroups,
  },
  myIssuesTab: 'assigned',
  myIssuesStatus: StateEnum.empty,
  myIssuesStatusByTab: {
    assigned: StateEnum.empty,
    created: StateEnum.empty,
    subscribed: StateEnum.empty,
  },
  myIssuesCacheByTab: {
    assigned: null,
    created: null,
    subscribed: null,
  },
  myIssuesCacheByWorkspace: {},
  issueDetail: null,
  issueActivity: [],
  issueComments: [],
  subIssues: [],
  searchIssuesResults: [],
  issueDetailStatus: StateEnum.empty,
  subIssuesStatus: StateEnum.empty,
  commentsStatus: StateEnum.empty,
  mutationStatus: StateEnum.idle,
  error: null,
};

function syncActiveMyIssuesTab(state: IssuesState, tab: MyIssuesTabKey): void {
  const cached = state.myIssuesCacheByTab[tab];
  if (cached) {
    state.myIssuesRaw = cached.rawIssues;
    state.myIssuesGrouped = cached.groupedIssues;
    state.myIssuesOrdering = cached.groupOrdering;
    state.myIssuesStatus =
      state.myIssuesStatusByTab[tab] === StateEnum.loading
        ? StateEnum.loading
        : StateEnum.success;
  } else {
    state.myIssuesRaw = [];
    state.myIssuesGrouped = {};
    state.myIssuesOrdering = [];
    state.myIssuesStatus = state.myIssuesStatusByTab[tab] ?? StateEnum.empty;
  }
}

const myIssuesInFlight = new Map<
  string,
  Promise<{
    rawIssues: IssueItem[];
    groupedIssues: Record<string, IssueItem[]>;
    groupOrdering: string[];
    tab: MyIssuesTabKey;
    configKey: string;
    fetchedAt: number;
  }>
>();

export function resetIssuesInFlightCaches(): void {
  myIssuesInFlight.clear();
}

function buildFilterQueryParams(
  orderBy: OrderBY,
  issueType: IssueType,
  filters: IssueFilters,
): string {
  const params = new URLSearchParams();
  params.set('order_by', orderByToApi(orderBy));
  params.set('type', issueTypeToApi(issueType));
  if (filters.assignees.length) params.set('assignees', filters.assignees.join(','));
  if (filters.created_by.length) params.set('created_by', filters.created_by.join(','));
  if (filters.labels.length) params.set('labels', filters.labels.join(','));
  if (filters.priority.length) params.set('priority', filters.priority.join(','));
  if (filters.state.length) params.set('state', filters.state.join(','));
  if (filters.state_group.length) params.set('state_group', filters.state_group.join(','));
  if (filters.subscriber.length) params.set('subscriber', filters.subscriber.join(','));
  if (filters.start_date.length) params.set('start_date', filters.start_date.join(','));
  if (filters.target_date.length) params.set('target_date', filters.target_date.join(','));
  return params.toString();
}

export const fetchProjectViewConfig = createAsyncThunk<
  Partial<IssueViewConfig>,
  { slug: string; projectId: string }
>('issues/fetchProjectViewConfig', async ({ slug, projectId }) => {
  try {
    const [viewRes, propRes] = await Promise.all([
      apiRequest({
        url: APIs.userIssueView(slug, projectId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      }),
      apiRequest({
        url: APIs.issueProperties(slug, projectId),
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      }).catch(() => null),
    ]);
    const vp = viewRes.data?.view_props ?? {};
    const displayFilters = vp.display_filters ?? {};
    const filters = vp.filters ?? {};
    const dp = propRes?.data?.properties ?? vp.display_properties ?? {};

    const layoutStr = String(displayFilters.layout ?? 'kanban');
    const projectView =
      layoutStr === 'list'
        ? ProjectView.list
        : layoutStr === 'calendar'
        ? ProjectView.calendar
        : layoutStr === 'spreadsheet' || layoutStr === 'gantt_chart'
        ? ProjectView.spreadsheet
        : ProjectView.kanban;

    return {
      projectView,
      groupBY: apiToGroupBy(displayFilters.group_by),
      orderBY: apiToOrderBy(displayFilters.order_by),
      issueType: apiToIssueType(displayFilters.type),
      showSubIssues: displayFilters.sub_issue ?? true,
      showEmptyGroups: displayFilters.show_empty_groups ?? true,
      displayProperties: {
        ...defaultDisplayProperties,
        assignee: dp.assignee ?? defaultDisplayProperties.assignee,
        dueDate: dp.due_date ?? defaultDisplayProperties.dueDate,
        id: dp.key ?? defaultDisplayProperties.id,
        label: dp.labels ?? defaultDisplayProperties.label,
        state: dp.state ?? defaultDisplayProperties.state,
        estimate: dp.estimate ?? defaultDisplayProperties.estimate,
        subIsseCount: dp.sub_issue_count ?? defaultDisplayProperties.subIsseCount,
        linkCount: dp.link ?? defaultDisplayProperties.linkCount,
        attachmentCount: dp.attachment_count ?? defaultDisplayProperties.attachmentCount,
        priority: dp.priority ?? defaultDisplayProperties.priority,
        createdOn: dp.created_on ?? defaultDisplayProperties.createdOn,
        updatedOn: dp.updated_on ?? defaultDisplayProperties.updatedOn,
        startDate: dp.start_date ?? defaultDisplayProperties.startDate,
      },
      filters: {
        assignees: filters.assignees ?? [],
        created_by: filters.created_by ?? [],
        labels: filters.labels ?? [],
        priority: filters.priority ?? [],
        state: filters.state ?? [],
        target_date: filters.target_date ?? [],
        start_date: filters.start_date ?? [],
        state_group: filters.state_group ?? [],
        subscriber: filters.subscriber ?? [],
      },
    };
  } catch {
    return {};
  }
});

export const saveProjectViewConfig = createAsyncThunk<
  void,
  { slug: string; projectId: string; config: IssueViewConfig }
>('issues/saveProjectViewConfig', async ({ slug, projectId, config }) => {
  try {
    await apiRequest({
      url: APIs.projectViews(slug, projectId),
      method: HttpMethod.post,
      hasAuth: true,
      data: {
        view_props: {
          display_filters: {
            layout: config.projectView,
            group_by: groupByToApi(config.groupBY),
            order_by: orderByToApi(config.orderBY),
            type: issueTypeToApi(config.issueType),
            sub_issue: config.showSubIssues,
            show_empty_groups: config.showEmptyGroups,
          },
          filters: config.filters,
        },
      },
    });
  } catch {}
});

export const saveIssueDisplayProperties = createAsyncThunk<
  void,
  { slug: string; projectId: string; displayProperties: DisplayProperties }
>('issues/saveIssueDisplayProperties', async ({ slug, projectId, displayProperties }) => {
  try {
    await apiRequest({
      url: APIs.issueProperties(slug, projectId),
      method: HttpMethod.post,
      hasAuth: true,
      data: {
        properties: {
          assignee: displayProperties.assignee,
          due_date: displayProperties.dueDate,
          key: displayProperties.id,
          labels: displayProperties.label,
          state: displayProperties.state,
          estimate: displayProperties.estimate,
          sub_issue_count: displayProperties.subIsseCount,
          link: displayProperties.linkCount,
          attachment_count: displayProperties.attachmentCount,
          priority: displayProperties.priority,
          created_on: displayProperties.createdOn,
          updated_on: displayProperties.updatedOn,
          start_date: displayProperties.startDate,
        },
      },
    });
  } catch {}
});

export const fetchIssues = createAsyncThunk<
  {
    rawIssues: IssueItem[];
    groupedIssues: Record<string, IssueItem[]>;
    groupOrdering: string[];
  },
  { slug: string; projectId: string; archived?: boolean }
>(
  'issues/fetchIssues',
  async ({ slug, projectId, archived = false }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as any;
      const cfg: IssueViewConfig = state.issues.viewConfig;
      const qs = buildFilterQueryParams(cfg.orderBY, cfg.issueType, cfg.filters);
      const base = archived
        ? APIs.archivedIssues(slug, projectId)
        : APIs.projectIssues(slug, projectId);
      const res = await apiRequest({
        url: `${base}?${qs}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });

      const list = extractList(res.data).map(raw =>
        normalizeIssue(raw, {
          statesMap: state.projects.statesMap,
          membersList: state.projects.projectMembers,
          labelsList: state.projects.labels,
          projectsList: state.projects.projects,
          currentProject: state.projects.currentProject,
          workspaceSlug: slug,
          workspaceId: state.workspace.selectedWorkspace?.id,
        }),
      );

      const filtered = cfg.showSubIssues
        ? list
        : list.filter(i => !i.parent);

      const { grouped, ordering } = groupIssues(filtered, {
        groupBy: cfg.groupBY,
        stateOrdering: state.projects.stateOrdering,
        showEmptyGroups: cfg.showEmptyGroups,
        labelsList: state.projects.labels,
        membersList: state.projects.projectMembers,
      });

      return {
        rawIssues: filtered,
        groupedIssues: grouped,
        groupOrdering: ordering,
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchMyIssues = createAsyncThunk<
  {
    rawIssues: IssueItem[];
    groupedIssues: Record<string, IssueItem[]>;
    groupOrdering: string[];
    tab: MyIssuesTabKey;
    configKey: string;
    fetchedAt: number;
  },
  {
    slug: string;
    userId: string;
    tab?: MyIssuesTabKey;
    force?: boolean;
  }
>(
  'issues/fetchMyIssues',
  async ({ slug, userId, tab }, { getState, rejectWithValue }) => {
    const state = getState() as any;
    const cfg: IssueViewConfig = state.issues.myIssuesConfig;
    const activeTab: MyIssuesTabKey = tab ?? state.issues.myIssuesTab;
    const configKey = buildMyIssuesConfigKey(cfg);
    const flightKey = `${slug}|${userId}|${activeTab}|${configKey}`;
    const existing = myIssuesInFlight.get(flightKey);
    if (existing) {
      return existing;
    }

    const req = (async () => {
      const filters: IssueFilters = {
        ...cfg.filters,
        assignees: activeTab === 'assigned' ? [userId] : cfg.filters.assignees,
        created_by: activeTab === 'created' ? [userId] : cfg.filters.created_by,
        subscriber: activeTab === 'subscribed' ? [userId] : cfg.filters.subscriber,
      };
      const qs = buildFilterQueryParams(cfg.orderBY, cfg.issueType, filters);
      const res = await apiRequest({
        url: `${APIs.userIssues(slug, userId)}?${qs}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      const latestState = getState() as any;
      const list = extractList(res.data).map(raw =>
        normalizeIssue(raw, {
          statesMap: latestState.projects.statesMap,
          membersList: latestState.workspace.workspaceMembers,
          labelsList: latestState.projects.labels,
          projectsList: latestState.projects.projects,
          workspaceSlug: slug,
          workspaceId: latestState.workspace.selectedWorkspace?.id,
        }),
      );
      const { grouped, ordering } = groupIssues(list, {
        groupBy: cfg.groupBY,
        stateOrdering: [],
        showEmptyGroups: cfg.showEmptyGroups,
        labelsList: latestState.projects.labels,
        membersList: latestState.workspace.workspaceMembers,
      });
      return {
        rawIssues: list,
        groupedIssues: grouped,
        groupOrdering: ordering,
        tab: activeTab,
        configKey,
        fetchedAt: Date.now(),
      };
    })();

    myIssuesInFlight.set(flightKey, req);
    try {
      return await req;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    } finally {
      myIssuesInFlight.delete(flightKey);
    }
  },
  {
    condition: ({ slug, userId, tab, force }, { getState }) => {
      if (!slug || !userId) return false;
      const issuesState = (getState() as { issues: IssuesState }).issues;
      const activeTab: MyIssuesTabKey = tab ?? issuesState.myIssuesTab;
      const configKey = buildMyIssuesConfigKey(issuesState.myIssuesConfig);
      const flightKey = `${slug}|${userId}|${activeTab}|${configKey}`;
      if (myIssuesInFlight.has(flightKey)) return false;
      if (force) return true;
      const cached =
        issuesState.myIssuesCacheByWorkspace?.[slug]?.[activeTab] ??
        (issuesState.myIssuesActiveSlug === slug
          ? issuesState.myIssuesCacheByTab[activeTab]
          : null);
      if (
        cached &&
        cached.configKey === configKey &&
        isCacheFresh(cached.fetchedAt, SWR_TTL.myIssues)
      ) {
        return false;
      }
      return true;
    },
  },
);

export const createIssue = createAsyncThunk<
  IssueItem,
  { slug: string; projectId: string; data: Record<string, any> }
>('issues/createIssue', async ({ slug, projectId, data }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.projectIssues(slug, projectId),
      method: HttpMethod.post,
      hasAuth: true,
      data,
    });
    return res.data;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchIssueDetail = createAsyncThunk<
  IssueItem,
  { slug: string; projectId: string; issueId: string }
>(
  'issues/fetchIssueDetail',
  async ({ slug, projectId, issueId }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as any;
      const res = await apiRequest({
        url: `${APIs.issueDetails(slug, projectId, issueId)}?expand=issue_reactions,issue_attachments,issue_link,parent`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return normalizeIssue(res.data, {
        statesMap: state.projects.statesMap,
        membersList: state.projects.projectMembers,
        labelsList: state.projects.labels,
        projectsList: state.projects.projects,
        currentProject: state.projects.currentProject,
        workspaceSlug: slug,
        workspaceId: state.workspace.selectedWorkspace?.id,
      });
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const updateIssue = createAsyncThunk<
  IssueItem,
  {
    slug: string;
    projectId: string;
    issueId: string;
    data: Record<string, any>;
  }
>(
  'issues/updateIssue',
  async ({ slug, projectId, issueId, data }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as any;
      const res = await apiRequest({
        url: `${APIs.issueDetails(slug, projectId, issueId)}?expand=issue_reactions,issue_attachments,issue_link,parent`,
        method: HttpMethod.patch,
        hasAuth: true,
        data,
      });

      const currentDetail =
        state.issues.issueDetail?.id === issueId
          ? state.issues.issueDetail
          : state.issues.rawIssues?.find((i: any) => i.id === issueId) ??
            state.issues.myIssuesRaw?.find((i: any) => i.id === issueId) ??
            {};

      const rawResp =
        res.data && typeof res.data === 'object' ? { ...res.data } : {};

      // Merge existing issue fields + explicit patch payload so a partial PATCH
      // response never clears unrelated fields (description, assignees, dates, etc.)
      const merged: Record<string, any> = {
        ...currentDetail,
        updated_at: rawResp.updated_at ?? currentDetail.updated_at,
        completed_at: rawResp.completed_at ?? currentDetail.completed_at,
        ...data,
      };

      if ('state' in data || 'state_id' in data) {
        const nextState = data.state ?? data.state_id;
        merged.state = nextState;
        merged.state_id = nextState;
        delete merged.state_detail;
      }
      if ('assignees' in data || 'assignee_ids' in data) {
        const nextAssignees = data.assignees ?? data.assignee_ids ?? [];
        merged.assignees = nextAssignees;
        merged.assignee_ids = nextAssignees;
        delete merged.assignee_details;
      }
      if ('labels' in data || 'label_ids' in data) {
        const nextLabels = data.labels ?? data.label_ids ?? [];
        merged.labels = nextLabels;
        merged.label_ids = nextLabels;
        delete merged.label_details;
      }
      if ('parent_id' in data || 'parent' in data) {
        const nextParentId =
          data.parent_id !== undefined ? data.parent_id : data.parent;
        merged.parent = nextParentId ?? null;
        merged.parent_id = nextParentId ?? null;
        if (!nextParentId) {
          merged.parent_detail = null;
        } else if (rawResp.parent && typeof rawResp.parent === 'object') {
          merged.parent_detail = rawResp.parent;
        } else {
          const candidate =
            state.issues.searchIssuesResults?.find(
              (c: any) => c.id === nextParentId,
            ) ??
            state.issues.rawIssues?.find((c: any) => c.id === nextParentId);
          if (candidate) {
            merged.parent_detail = candidate;
          }
        }
      }

      return normalizeIssue(merged, {
        statesMap: state.projects.statesMap,
        membersList: state.projects.projectMembers,
        labelsList: state.projects.labels,
        projectsList: state.projects.projects,
        currentProject: state.projects.currentProject,
        workspaceSlug: slug,
        workspaceId: state.workspace.selectedWorkspace?.id,
      });
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteIssue = createAsyncThunk<
  string,
  { slug: string; projectId: string; issueId: string }
>('issues/deleteIssue', async ({ slug, projectId, issueId }, { rejectWithValue }) => {
  try {
    await apiRequest({
      url: APIs.issueDetails(slug, projectId, issueId),
      method: HttpMethod.delete,
      hasAuth: true,
      hasBody: false,
    });
    return issueId;
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const fetchIssueActivityAndComments = createAsyncThunk<
  { activity: any[]; comments: any[]; issueId: string },
  { slug: string; projectId: string; issueId: string }
>(
  'issues/fetchIssueActivityAndComments',
  async ({ slug, projectId, issueId }, { rejectWithValue }) => {
    try {
      const historyUrl = `${APIs.issueDetails(slug, projectId, issueId)}history/`;
      const [actResult, comResult] = await Promise.allSettled([
        apiRequest({
          url: historyUrl,
          params: { activity_type: 'issue-property' },
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
        apiRequest({
          url: historyUrl,
          params: { activity_type: 'issue-comment' },
          method: HttpMethod.get,
          hasAuth: true,
          hasBody: false,
        }),
      ]);

      if (actResult.status === 'rejected' && comResult.status === 'rejected') {
        return rejectWithValue(extractErrorMessage(actResult.reason));
      }

      const rawActivity =
        actResult.status === 'fulfilled' ? extractList(actResult.value.data) : [];
      const rawComments =
        comResult.status === 'fulfilled' ? extractList(comResult.value.data) : [];

      const activity = rawActivity.filter(
        (item: any) =>
          item &&
          typeof item === 'object' &&
          item.field !== 'comment' &&
          !item.comment_html,
      );

      const comments = rawComments.map((item: any) => ({
        ...item,
        comment_html:
          item?.comment_html || item?.comment_stripped || item?.comment || '',
      }));

      return { activity, comments, issueId };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const addIssueComment = createAsyncThunk<
  any,
  { slug: string; projectId: string; issueId: string; comment_html: string }
>(
  'issues/addIssueComment',
  async ({ slug, projectId, issueId, comment_html }, { dispatch, rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.issueDetails(slug, projectId, issueId)}comments/`,
        method: HttpMethod.post,
        hasAuth: true,
        data: { comment_html },
      });
      await dispatch(fetchIssueActivityAndComments({ slug, projectId, issueId }));
      return res.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const fetchSubIssues = createAsyncThunk<
  IssueItem[],
  { slug: string; projectId: string; issueId: string }
>('issues/fetchSubIssues', async ({ slug, projectId, issueId }, { rejectWithValue }) => {
  try {
    const res = await apiRequest({
      url: APIs.subIssues(slug, projectId, issueId),
      method: HttpMethod.get,
      hasAuth: true,
      hasBody: false,
    });
    return extractList<IssueItem>(res.data?.sub_issues ?? res.data);
  } catch (err) {
    return rejectWithValue(extractErrorMessage(err));
  }
});

export const addSubIssues = createAsyncThunk<
  void,
  { slug: string; projectId: string; issueId: string; sub_issue_ids: string[] }
>(
  'issues/addSubIssues',
  async ({ slug, projectId, issueId, sub_issue_ids }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.subIssues(slug, projectId, issueId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { sub_issue_ids },
      });
      await dispatch(fetchSubIssues({ slug, projectId, issueId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const searchProjectIssues = createAsyncThunk<
  IssueItem[],
  { slug: string; projectId: string; query: string }
>(
  'issues/searchProjectIssues',
  async ({ slug, projectId, query }, { rejectWithValue }) => {
    try {
      const res = await apiRequest({
        url: `${APIs.searchIssues(slug, projectId)}?search=${encodeURIComponent(query)}`,
        method: HttpMethod.get,
        hasAuth: true,
        hasBody: false,
      });
      return extractList<IssueItem>(res.data);
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const addIssueLink = createAsyncThunk<
  void,
  { slug: string; projectId: string; issueId: string; title: string; url: string }
>(
  'issues/addIssueLink',
  async ({ slug, projectId, issueId, title, url }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: APIs.issueLinks(slug, projectId, issueId),
        method: HttpMethod.post,
        hasAuth: true,
        data: { title, url },
      });
      await dispatch(fetchIssueDetail({ slug, projectId, issueId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

export const deleteIssueLink = createAsyncThunk<
  void,
  { slug: string; projectId: string; issueId: string; linkId: string }
>(
  'issues/deleteIssueLink',
  async ({ slug, projectId, issueId, linkId }, { dispatch, rejectWithValue }) => {
    try {
      await apiRequest({
        url: `${APIs.issueLinks(slug, projectId, issueId)}${linkId}/`,
        method: HttpMethod.delete,
        hasAuth: true,
        hasBody: false,
      });
      await dispatch(fetchIssueDetail({ slug, projectId, issueId }));
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const issuesSlice = createSlice({
  name: 'issues',
  initialState,
  reducers: {
    setViewConfig(state, action: PayloadAction<Partial<IssueViewConfig>>) {
      state.viewConfig = { ...state.viewConfig, ...action.payload };
    },
    setMyIssuesConfig(state, action: PayloadAction<Partial<IssueViewConfig>>) {
      state.myIssuesConfig = { ...state.myIssuesConfig, ...action.payload };
    },
    setMyIssuesTab(state, action: PayloadAction<MyIssuesTabKey>) {
      state.myIssuesTab = action.payload;
      syncActiveMyIssuesTab(state, action.payload);
    },
    switchMyIssuesWorkspace(state, action: PayloadAction<string>) {
      const nextSlug = action.payload;
      state.rawIssues = [];
      state.groupedIssues = {};
      state.groupOrdering = [];
      state.archivedIssues = [];
      state.archivedGrouped = {};
      state.archivedOrdering = [];
      state.issuesStatus = StateEnum.empty;
      state.archivedStatus = StateEnum.empty;
      state.myIssuesActiveSlug = nextSlug;
      const wsTabs = state.myIssuesCacheByWorkspace[nextSlug] ?? {};
      (['assigned', 'created', 'subscribed'] as MyIssuesTabKey[]).forEach(t => {
        const entry = wsTabs[t] ?? null;
        state.myIssuesCacheByTab[t] = entry;
        state.myIssuesStatusByTab[t] = entry
          ? StateEnum.success
          : StateEnum.empty;
      });
      syncActiveMyIssuesTab(state, state.myIssuesTab);
    },
    hydrateMyIssuesSnapshot(
      state,
      action: PayloadAction<{
        selectedSlug: string;
        byWorkspace: Record<string, WorkspaceSnapshot>;
      }>,
    ) {
      const { selectedSlug, byWorkspace } = action.payload;
      Object.entries(byWorkspace).forEach(([slug, snap]) => {
        if (snap.myIssuesByTab && Object.keys(snap.myIssuesByTab).length > 0) {
          state.myIssuesCacheByWorkspace[slug] = {
            ...(state.myIssuesCacheByWorkspace[slug] ?? {}),
            ...snap.myIssuesByTab,
          };
        }
      });
      if (selectedSlug) {
        state.myIssuesActiveSlug = selectedSlug;
        const activeTabs = state.myIssuesCacheByWorkspace[selectedSlug] ?? {};
        (['assigned', 'created', 'subscribed'] as MyIssuesTabKey[]).forEach(t => {
          const entry = activeTabs[t] ?? null;
          if (entry) {
            state.myIssuesCacheByTab[t] = entry;
            state.myIssuesStatusByTab[t] = StateEnum.success;
          }
        });
        syncActiveMyIssuesTab(state, state.myIssuesTab);
      }
    },
    moveIssueLocally(
      state,
      action: PayloadAction<{
        issueId: string;
        fromGroup: string;
        toGroup: string;
      }>,
    ) {
      const { issueId, fromGroup, toGroup } = action.payload;
      const sourceList = state.groupedIssues[fromGroup] ?? [];
      const item = sourceList.find(i => i.id === issueId);
      if (!item) return;
      state.groupedIssues[fromGroup] = sourceList.filter(i => i.id !== issueId);
      state.groupedIssues[toGroup] = [
        ...(state.groupedIssues[toGroup] ?? []),
        item,
      ];
    },
    resetProjectIssues(state, action: PayloadAction<string>) {
      const nextProjectId = action.payload;
      if (state.activeIssuesProjectId === nextProjectId) {
        return;
      }
      state.activeIssuesProjectId = nextProjectId;
      state.rawIssues = [];
      state.groupedIssues = {};
      state.groupOrdering = [];
      state.issuesStatus = StateEnum.loading;
      state.archivedIssues = [];
      state.archivedGrouped = {};
      state.archivedOrdering = [];
      state.archivedStatus = StateEnum.idle;
    },
    clearIssuesState(state) {
      resetIssuesInFlightCaches();
      Object.assign(state, initialState);
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchProjectViewConfig.fulfilled, (state, action) => {
        state.viewConfig = { ...state.viewConfig, ...action.payload };
      })
      .addCase(fetchIssues.pending, (state, action) => {
        if (action.meta.arg.archived) {
          state.archivedStatus = StateEnum.loading;
        } else {
          state.issuesStatus = StateEnum.loading;
        }
      })
      .addCase(fetchIssues.fulfilled, (state, action) => {
        if (
          state.activeIssuesProjectId &&
          action.meta.arg.projectId !== state.activeIssuesProjectId
        ) {
          return;
        }
        if (action.meta.arg.archived) {
          state.archivedIssues = action.payload.rawIssues;
          state.archivedGrouped = action.payload.groupedIssues;
          state.archivedOrdering = action.payload.groupOrdering;
          state.archivedStatus = StateEnum.success;
        } else {
          state.rawIssues = action.payload.rawIssues;
          state.groupedIssues = action.payload.groupedIssues;
          state.groupOrdering = action.payload.groupOrdering;
          state.issuesStatus = StateEnum.success;
        }
      })
      .addCase(fetchIssues.rejected, (state, action) => {
        if (action.meta.arg.archived) {
          state.archivedStatus = StateEnum.error;
        } else {
          state.issuesStatus = StateEnum.error;
        }
        state.error = String(action.payload ?? 'Failed to fetch issues');
      })
      .addCase(fetchMyIssues.pending, (state, action) => {
        const tab = action.meta.arg.tab ?? state.myIssuesTab;
        const slug = action.meta.arg.slug;
        state.myIssuesStatusByTab[tab] = StateEnum.loading;
        if (state.myIssuesActiveSlug === slug && tab === state.myIssuesTab) {
          state.myIssuesStatus = StateEnum.loading;
        }
      })
      .addCase(fetchMyIssues.fulfilled, (state, action) => {
        const {
          rawIssues,
          groupedIssues,
          groupOrdering,
          tab,
          configKey,
          fetchedAt,
        } = action.payload;
        const slug = action.meta.arg.slug;
        const entry: MyIssuesTabCache = {
          rawIssues,
          groupedIssues,
          groupOrdering,
          configKey,
          fetchedAt,
        };
        if (!state.myIssuesCacheByWorkspace[slug]) {
          state.myIssuesCacheByWorkspace[slug] = {};
        }
        state.myIssuesCacheByWorkspace[slug][tab] = entry;
        if (!state.myIssuesActiveSlug || state.myIssuesActiveSlug === slug) {
          state.myIssuesActiveSlug = slug;
          state.myIssuesCacheByTab[tab] = entry;
          state.myIssuesStatusByTab[tab] = StateEnum.success;
          if (tab === state.myIssuesTab) {
            state.myIssuesRaw = rawIssues;
            state.myIssuesGrouped = groupedIssues;
            state.myIssuesOrdering = groupOrdering;
            state.myIssuesStatus = StateEnum.success;
          }
        }
      })
      .addCase(fetchMyIssues.rejected, (state, action) => {
        const tab = action.meta.arg.tab ?? state.myIssuesTab;
        const slug = action.meta.arg.slug;
        state.myIssuesStatusByTab[tab] = StateEnum.error;
        if (state.myIssuesActiveSlug === slug && tab === state.myIssuesTab) {
          state.myIssuesStatus = StateEnum.error;
        }
      })
      .addCase(createIssue.fulfilled, (state, action) => {
        // Mark cached MyIssues tabs stale so the next visit quietly revalidates
        const slug = action.meta.arg.slug;
        (['assigned', 'created', 'subscribed'] as MyIssuesTabKey[]).forEach(t => {
          const cached = state.myIssuesCacheByWorkspace[slug]?.[t];
          if (cached) {
            cached.fetchedAt = 0;
          }
          if (
            state.myIssuesActiveSlug === slug &&
            state.myIssuesCacheByTab[t]
          ) {
            state.myIssuesCacheByTab[t]!.fetchedAt = 0;
          }
        });
      })
      .addCase(fetchIssueDetail.pending, (state, action) => {
        if (state.issueDetail?.id !== action.meta.arg.issueId) {
          state.issueDetail = null;
        }
        state.issueDetailStatus = StateEnum.loading;
      })
      .addCase(fetchIssueDetail.fulfilled, (state, action) => {
        state.issueDetail = action.payload;
        state.issueDetailStatus = StateEnum.success;
      })
      .addCase(fetchIssueDetail.rejected, state => {
        state.issueDetailStatus = StateEnum.error;
      })
      .addCase(updateIssue.fulfilled, (state, action) => {
        const patchKeys = action.meta.arg?.data ?? {};
        const prev = state.issueDetail;
        if (prev && prev.id === action.payload.id) {
          const next: any = { ...prev };
          if ('name' in patchKeys) next.name = action.payload.name;
          if ('description_html' in patchKeys) {
            next.description_html = action.payload.description_html;
            next.description_stripped = action.payload.description_stripped;
          }
          if ('priority' in patchKeys) next.priority = action.payload.priority;
          if ('state' in patchKeys || 'state_id' in patchKeys) {
            next.state = action.payload.state;
            next.state_id = action.payload.state_id;
            next.state_detail = action.payload.state_detail;
          }
          if ('assignees' in patchKeys || 'assignee_ids' in patchKeys) {
            next.assignees = action.payload.assignees;
            next.assignee_ids = action.payload.assignee_ids;
            next.assignee_details = action.payload.assignee_details;
          }
          if ('labels' in patchKeys || 'label_ids' in patchKeys) {
            next.labels = action.payload.labels;
            next.label_ids = action.payload.label_ids;
            next.label_details = action.payload.label_details;
          }
          if ('start_date' in patchKeys) next.start_date = action.payload.start_date;
          if ('target_date' in patchKeys) next.target_date = action.payload.target_date;
          if ('estimate_point' in patchKeys) next.estimate_point = action.payload.estimate_point;
          if ('ticket_type_id' in patchKeys || 'type_id' in patchKeys) {
            next.ticket_type_id = action.payload.ticket_type_id;
            next.type_id = action.payload.type_id;
          }
          if ('parent_id' in patchKeys || 'parent' in patchKeys) {
            next.parent = action.payload.parent;
            next.parent_id = action.payload.parent_id;
            next.parent_detail = action.payload.parent_detail;
          }
          if (action.payload.updated_at) next.updated_at = action.payload.updated_at;
          state.issueDetail = next;
        } else {
          state.issueDetail = action.payload;
        }
        const latestDetail = state.issueDetail ?? action.payload;
        state.rawIssues = state.rawIssues.map(i =>
          i.id === action.payload.id ? { ...i, ...latestDetail } : i,
        );
        state.myIssuesRaw = state.myIssuesRaw.map(i =>
          i.id === action.payload.id ? { ...i, ...latestDetail } : i,
        );
        Object.keys(state.groupedIssues).forEach(k => {
          state.groupedIssues[k] = state.groupedIssues[k].map(i =>
            i.id === action.payload.id ? { ...i, ...latestDetail } : i,
          );
        });
        Object.keys(state.myIssuesGrouped).forEach(k => {
          state.myIssuesGrouped[k] = state.myIssuesGrouped[k].map(i =>
            i.id === action.payload.id ? { ...i, ...latestDetail } : i,
          );
        });
        (['assigned', 'created', 'subscribed'] as MyIssuesTabKey[]).forEach(t => {
          const cached = state.myIssuesCacheByTab[t];
          if (!cached) return;
          cached.rawIssues = cached.rawIssues.map(i =>
            i.id === action.payload.id ? { ...i, ...latestDetail } : i,
          );
          Object.keys(cached.groupedIssues).forEach(k => {
            cached.groupedIssues[k] = cached.groupedIssues[k].map(i =>
              i.id === action.payload.id ? { ...i, ...latestDetail } : i,
            );
          });
        });
      })
      .addCase(deleteIssue.fulfilled, (state, action) => {
        const deletedId = action.payload;
        state.rawIssues = state.rawIssues.filter(i => i.id !== deletedId);
        state.myIssuesRaw = state.myIssuesRaw.filter(i => i.id !== deletedId);
        Object.keys(state.groupedIssues).forEach(k => {
          state.groupedIssues[k] = state.groupedIssues[k].filter(
            i => i.id !== deletedId,
          );
        });
        Object.keys(state.myIssuesGrouped).forEach(k => {
          state.myIssuesGrouped[k] = state.myIssuesGrouped[k].filter(
            i => i.id !== deletedId,
          );
        });
        (['assigned', 'created', 'subscribed'] as MyIssuesTabKey[]).forEach(t => {
          const cached = state.myIssuesCacheByTab[t];
          if (!cached) return;
          cached.rawIssues = cached.rawIssues.filter(i => i.id !== deletedId);
          Object.keys(cached.groupedIssues).forEach(k => {
            cached.groupedIssues[k] = cached.groupedIssues[k].filter(
              i => i.id !== deletedId,
            );
          });
        });
        if (state.issueDetail?.id === deletedId) {
          state.issueDetail = null;
        }
      })
      .addCase(fetchIssueActivityAndComments.pending, state => {
        state.commentsStatus = StateEnum.loading;
      })
      .addCase(fetchIssueActivityAndComments.fulfilled, (state, action) => {
        state.issueActivity = action.payload.activity;
        state.issueComments = action.payload.comments;
        state.commentsStatus = StateEnum.success;
      })
      .addCase(fetchIssueActivityAndComments.rejected, state => {
        state.commentsStatus = StateEnum.error;
      })
      .addCase(addIssueComment.fulfilled, (state, action) => {
        const created = action.payload;
        if (created?.id && !state.issueComments.some((c: any) => c?.id === created.id)) {
          state.issueComments = [
            ...state.issueComments,
            {
              ...created,
              comment_html:
                created.comment_html ||
                created.comment_stripped ||
                created.comment ||
                '',
            },
          ];
        }
      })
      .addCase(fetchSubIssues.fulfilled, (state, action) => {
        state.subIssues = action.payload;
        state.subIssuesStatus = StateEnum.success;
      })
      .addCase(searchProjectIssues.fulfilled, (state, action) => {
        state.searchIssuesResults = action.payload;
      });
  },
});

export const {
  setViewConfig,
  setMyIssuesConfig,
  setMyIssuesTab,
  switchMyIssuesWorkspace,
  hydrateMyIssuesSnapshot,
  moveIssueLocally,
  resetProjectIssues,
  clearIssuesState,
} = issuesSlice.actions;

export default issuesSlice.reducer;
