import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import { apiRequest } from '../src/api/httpClient';
import issuesReducer, {
  defaultIssueViewConfig,
  fetchMyIssues,
  setMyIssuesTab,
} from '../src/store/slices/issuesSlice';
import workspaceReducer, {
  fetchDashboard,
  selectWorkspaceLocal,
} from '../src/store/slices/workspaceSlice';
import {
  buildMyIssuesConfigKey,
  buildSnapshotFromState,
  clearSnapshot,
  isCacheFresh,
  loadSnapshot,
  SNAPSHOT_MAX_AGE_MS,
  SNAPSHOT_STORAGE_KEY,
  SNAPSHOT_VERSION,
  SWR_TTL,
} from '../src/utils/swrCache';
import { GroupBY, OrderBY, ProjectView } from '../src/types/enums';

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn(() => 'Error'),
}));

describe('SWR cache & tab persistence QA', () => {
  beforeEach(async () => {
    jest.mocked(apiRequest).mockReset();
    await AsyncStorage.clear();
    await clearSnapshot();
  });

  it('evaluates TTL freshness accurately', () => {
    const now = Date.now();
    expect(isCacheFresh(null, SWR_TTL.dashboard)).toBe(false);
    expect(isCacheFresh(0, SWR_TTL.dashboard)).toBe(false);
    expect(isCacheFresh(now - 5_000, SWR_TTL.dashboard)).toBe(true);
    expect(isCacheFresh(now - SWR_TTL.dashboard - 10, SWR_TTL.dashboard)).toBe(false);
  });

  it('produces order-independent config keys for identical filter sets', () => {
    const cfgA = {
      ...defaultIssueViewConfig,
      projectView: ProjectView.list,
      groupBY: GroupBY.stateGroups,
      orderBY: OrderBY.lastCreated,
      filters: {
        ...defaultIssueViewConfig.filters,
        priority: ['high', 'urgent'],
        labels: ['b', 'a'],
      },
    };
    const cfgB = {
      ...cfgA,
      filters: {
        ...cfgA.filters,
        priority: ['urgent', 'high'],
        labels: ['a', 'b'],
      },
    };
    const cfgDifferent = {
      ...cfgA,
      filters: {
        ...cfgA.filters,
        priority: ['low'],
      },
    };

    expect(buildMyIssuesConfigKey(cfgA)).toBe(buildMyIssuesConfigKey(cfgB));
    expect(buildMyIssuesConfigKey(cfgA)).not.toBe(
      buildMyIssuesConfigKey(cfgDifferent),
    );
  });

  it('builds a bounded snapshot, validates userId & expiry, and clears cleanly', async () => {
    const unauthSnap = buildSnapshotFromState({ auth: { isAuthenticated: false } });
    expect(unauthSnap).toBeNull();

    const now = Date.now();
    const manyIssues = Array.from({ length: 240 }, (_, i) => ({
      id: `iss-${i}`,
      name: `Issue ${i}`,
    }));
    const manyActivity = Array.from({ length: 50 }, (_, i) => ({ id: `act-${i}` }));

    const byWs: Record<string, any> = {};
    for (let i = 0; i < 7; i++) {
      byWs[`ws-${i}`] = {
        data: { assigned_issues_count: i },
        fetchedAt: now - (7 - i) * 1000,
      };
    }

    const snap = buildSnapshotFromState({
      auth: { isAuthenticated: true },
      profile: {
        userProfile: { id: 'u-1', is_onboarded: true },
        userActivityByWorkspace: {
          'ws-6': { items: manyActivity, userId: 'u-1', fetchedAt: now },
        },
      },
      workspace: {
        workspaces: [{ id: '6', slug: 'ws-6', name: 'WS 6' }],
        selectedWorkspace: { id: '6', slug: 'ws-6', name: 'WS 6' },
        role: 20,
        rawRole: 20,
        homeDashboardIdsBySlug: { 'ws-6': 'dash-6' },
        dashboardCacheBySlug: byWs,
        issuesClosedCacheBySlug: {},
      },
      projects: { projectsCacheBySlug: {} },
      issues: {
        myIssuesCacheByWorkspace: {
          'ws-6': {
            assigned: {
              rawIssues: manyIssues,
              groupedIssues: { started: manyIssues },
              groupOrdering: ['started'],
              fetchedAt: now,
              configKey: 'k',
            },
          },
        },
      },
    });

    expect(snap).not.toBeNull();
    expect(Object.keys(snap!.byWorkspace)).toHaveLength(5);
    expect(snap!.byWorkspace['ws-6'].userActivity?.items).toHaveLength(30);
    expect(snap!.byWorkspace['ws-6'].myIssuesByTab.assigned?.rawIssues).toHaveLength(200);

    await AsyncStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snap));

    // Matching user loads fine; mismatched user is rejected
    expect((await loadSnapshot('u-1'))?.userId).toBe('u-1');
    expect(await loadSnapshot('other-user')).toBeNull();

    // Expired snapshot (> 7 days) returns null and cleans itself up
    const expired = {
      ...snap!,
      version: SNAPSHOT_VERSION,
      savedAt: now - SNAPSHOT_MAX_AGE_MS - 1000,
    };
    await AsyncStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(expired));
    expect(await loadSnapshot('u-1')).toBeNull();

    // Clear removes snapshot
    await AsyncStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snap));
    await clearSnapshot();
    expect(await loadSnapshot('u-1')).toBeNull();
  });

  it('caches MyIssues separately per tab and skips redundant API calls while fresh', async () => {
    jest.mocked(apiRequest).mockImplementation(async ({ url }: { url: string }) => {
      if (url.includes('assignees=u-1')) {
        return { data: { results: [{ id: 'a-1', name: 'Assigned Task', state_detail: { group: 'started', name: 'In Progress' } }] } } as never;
      }
      if (url.includes('created_by=u-1')) {
        return { data: { results: [{ id: 'c-1', name: 'Created Task', state_detail: { group: 'backlog', name: 'Backlog' } }] } } as never;
      }
      return { data: { results: [] } } as never;
    });

    const store = configureStore({
      reducer: {
        issues: issuesReducer,
        workspace: workspaceReducer,
        projects: () => ({ statesMap: {}, labels: [], projects: [] }),
      },
      middleware: gDM => gDM({ serializableCheck: false }),
    });
    store.dispatch(
      selectWorkspaceLocal({
        id: 'ws-1',
        slug: 'acme',
        name: 'Acme',
        organization_size: '10',
        logo: '',
        url: '',
      }),
    );

    // First load for Assigned hits API
    await store.dispatch(fetchMyIssues({ slug: 'acme', userId: 'u-1', tab: 'assigned' }));
    expect(apiRequest).toHaveBeenCalledTimes(1);
    expect(store.getState().issues.myIssuesRaw).toHaveLength(1);

    // Second load while fresh skips API
    await store.dispatch(fetchMyIssues({ slug: 'acme', userId: 'u-1', tab: 'assigned' }));
    expect(apiRequest).toHaveBeenCalledTimes(1);

    // Switch to Created tab & fetch
    store.dispatch(setMyIssuesTab('created'));
    await store.dispatch(fetchMyIssues({ slug: 'acme', userId: 'u-1', tab: 'created' }));
    expect(apiRequest).toHaveBeenCalledTimes(2);
    expect(store.getState().issues.myIssuesRaw[0].id).toBe('c-1');

    // Switch back to Assigned => instant cached data with 0 API calls
    store.dispatch(setMyIssuesTab('assigned'));
    expect(store.getState().issues.myIssuesRaw[0].id).toBe('a-1');
    await store.dispatch(fetchMyIssues({ slug: 'acme', userId: 'u-1', tab: 'assigned' }));
    expect(apiRequest).toHaveBeenCalledTimes(2);

    // force: true bypasses TTL and refreshes
    await store.dispatch(
      fetchMyIssues({ slug: 'acme', userId: 'u-1', tab: 'assigned', force: true }),
    );
    expect(apiRequest).toHaveBeenCalledTimes(3);
  });

  it('reuses cached homeDashboardId on forced dashboard refresh (skips round-1 homeDashboard call)', async () => {
    const calledUrls: string[] = [];
    jest.mocked(apiRequest).mockImplementation(async ({ url }: { url: string }) => {
      calledUrls.push(url);
      if (url.includes('dashboard_type=home')) {
        return { data: { dashboard: { id: 'dash-99' } } } as never;
      }
      if (url.includes('user-stats')) {
        return {
          data: {
            assigned_issues: 4,
            pending_issues: 2,
            completed_issues: 2,
            state_distribution: [{ state_group: 'started', state_count: 2 }],
          },
        } as never;
      }
      if (url.includes('widget_key=assigned_issues')) {
        return { data: { issues: [], count: 0 } } as never;
      }
      if (url.includes('widget_key=issues_by_state_groups')) {
        return { data: [{ state: 'started', count: 2 }] } as never;
      }
      return { data: {} } as never;
    });

    const store = configureStore({
      reducer: {
        workspace: workspaceReducer,
        profile: () => ({ userProfile: { id: 'u-1' } }),
      },
      middleware: gDM => gDM({ serializableCheck: false }),
    });

    await store.dispatch(fetchDashboard({ slug: 'acme' }));
    expect(calledUrls.some(u => u.includes('dashboard_type=home'))).toBe(true);

    // Fresh repeat skips network completely
    calledUrls.length = 0;
    await store.dispatch(fetchDashboard({ slug: 'acme' }));
    expect(calledUrls).toHaveLength(0);

    // Forced refresh skips homeDashboard discovery call (uses cached dash-99)
    await store.dispatch(fetchDashboard({ slug: 'acme', force: true }));
    expect(calledUrls.some(u => u.includes('dashboard_type=home'))).toBe(false);
    expect(calledUrls.some(u => u.includes('dash-99'))).toBe(true);
  });
});
