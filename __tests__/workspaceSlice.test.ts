import { configureStore } from '@reduxjs/toolkit';
import { apiRequest } from '../src/api/httpClient';
import workspaceReducer, {
  fetchDashboard,
  fetchIssuesClosedByMonth,
  fetchWorkspaceInvitations,
  fetchWorkspaces,
  joinWorkspaces,
  selectWorkspaceLocal,
} from '../src/store/slices/workspaceSlice';

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn(),
}));

describe('workspaceSlice', () => {
  beforeEach(() => {
    jest.mocked(apiRequest).mockReset();
  });

  it('prefers logo_url and falls back to legacy logo values', async () => {
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        results: [
          {
            id: 'workspace-1',
            name: 'Workspace One',
            slug: 'workspace-one',
            logo: '',
            logo_url: '/assets/workspace-one.png',
          },
          {
            id: 'workspace-2',
            name: 'Workspace Two',
            slug: 'workspace-two',
            logo: '/assets/workspace-two.png',
          },
        ],
      },
    } as never);

    const store = configureStore({
      reducer: { workspace: workspaceReducer },
    });
    const action = await store.dispatch(
      fetchWorkspaces({ webUrl: 'https://example.test/' }),
    );

    expect(fetchWorkspaces.fulfilled.match(action)).toBe(true);
    if (fetchWorkspaces.fulfilled.match(action)) {
      expect(
        action.payload.workspaces.map(workspace => workspace.logo),
      ).toEqual(['/assets/workspace-one.png', '/assets/workspace-two.png']);
    }
  });

  it('aggregates dynamic dashboard widgets and user stats from timely-frontend endpoints', async () => {
    jest.mocked(apiRequest).mockImplementation(async ({ url }: { url: string }) => {
      if (url.includes('/dashboard/?dashboard_type=home')) {
        return { data: { dashboard: { id: 'dash-1' }, widgets: [] } } as never;
      }
      if (url.includes('/user-stats/user-1/')) {
        return {
          data: {
            assigned_issues: 128,
            pending_issues: 8,
            completed_issues: 119,
            state_distribution: [
              { state_group: 'backlog', state_count: 1 },
              { state_group: 'completed', state_count: 119 },
            ],
          },
        } as never;
      }
      if (url.includes('widget_key=overview_stats')) {
        return {
          data: {
            assigned_issues_count: 128,
            pending_issues_count: 5,
            completed_issues_count: 119,
          },
        } as never;
      }
      if (url.includes('issue_type=overdue')) {
        return {
          data: {
            issues: [
              {
                id: 'issue-1',
                name: 'Overdue Task',
                project_id: 'proj-1',
                sequence_id: 12,
                target_date: '2026-05-11',
              },
              {
                id: 'issue-1',
                name: 'Overdue Task',
                project_id: 'proj-1',
                sequence_id: 12,
                target_date: '2026-05-11',
              },
            ],
            count: 2,
          },
        } as never;
      }
      if (url.includes('issue_type=upcoming')) {
        return { data: { issues: [], count: 1 } } as never;
      }
      if (url.includes('widget_key=issues_by_state_groups')) {
        return {
          data: [
            { state: 'backlog', count: 1 },
            { state: 'cancelled', count: 1 },
            { state: 'completed', count: 119 },
            { state: 'done', count: 1 },
            { state: 'started', count: 6 },
          ],
        } as never;
      }
      return { data: {} } as never;
    });

    const store = configureStore({
      reducer: {
        workspace: workspaceReducer,
        profile: () => ({ userProfile: { id: 'user-1' } }),
      },
    });

    await store.dispatch(fetchDashboard({ slug: 'wedo' }));
    const state = store.getState().workspace;

    expect(state.homeDashboardId).toBe('dash-1');
    expect(state.dashboardData.assigned_issues_count).toBe(128);
    expect(state.dashboardData.pending_issues_count).toBe(8);
    expect(state.dashboardData.completed_issues_count).toBe(119);
    expect(state.dashboardData.issues_due_week_count).toBe(1);
    expect(state.dashboardData.overdue_issues).toHaveLength(1);
    expect(state.dashboardData.state_distribution).toHaveLength(5);
  });

  it('buckets completed issues into Week 1..5 for fetchIssuesClosedByMonth', async () => {
    const year = new Date().getFullYear();
    jest.mocked(apiRequest).mockImplementation(async ({ url }: { url: string }) => {
      if (url.includes('/user-issues/user-1/')) {
        return {
          data: {
            results: [
              { id: '1', completed_at: `${year}-12-02T10:00:00Z` },
              { id: '2', completed_at: `${year}-12-05T10:00:00Z` },
              { id: '3', completed_at: `${year}-12-10T10:00:00Z` },
              { id: '4', completed_at: `${year}-12-29T10:00:00Z` },
            ],
          },
        } as never;
      }
      return { data: {} } as never;
    });

    const store = configureStore({
      reducer: {
        workspace: workspaceReducer,
        profile: () => ({ userProfile: { id: 'user-1' } }),
      },
    });

    await store.dispatch(fetchIssuesClosedByMonth({ slug: 'wedo', month: 12 }));
    const closed = store.getState().workspace.issuesClosedByMonth.completed_issues;
    expect(closed).toEqual([
      { week_in_month: 1, completed_count: 2 },
      { week_in_month: 2, completed_count: 1 },
      { week_in_month: 3, completed_count: 0 },
      { week_in_month: 4, completed_count: 0 },
      { week_in_month: 5, completed_count: 1 },
    ]);
  });

  it('removes accepted invitations on joinWorkspaces and switches selectedWorkspace to the newly joined workspace', async () => {
    const store = configureStore({
      reducer: { workspace: workspaceReducer },
    });

    store.dispatch(
      selectWorkspaceLocal({
        id: 'ws-old',
        name: 'Wedo',
        slug: 'wedo',
        organization_size: '',
        logo: '',
        url: '',
      }),
    );

    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: [
        { id: 'inv-1', workspace: { id: 'ws-new', name: 'WedoTest', slug: 'wedotest' } },
        { id: 'inv-2', workspace: { id: 'ws-other', name: 'Other', slug: 'other' } },
      ],
    } as never);
    await store.dispatch(fetchWorkspaceInvitations());
    expect(store.getState().workspace.workspaceInvitations).toHaveLength(2);

    jest.mocked(apiRequest).mockResolvedValueOnce({ data: {} } as never);
    await store.dispatch(joinWorkspaces(['inv-1']));
    expect(
      store.getState().workspace.workspaceInvitations.map((i: any) => i.id),
    ).toEqual(['inv-2']);

    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: [
        { id: 'ws-old', name: 'Wedo', slug: 'wedo' },
        { id: 'ws-new', name: 'WedoTest', slug: 'wedotest' },
      ],
    } as never);
    await store.dispatch(
      fetchWorkspaces({ lastWorkspaceId: 'ws-new', webUrl: 'https://example.test/' }),
    );
    expect(store.getState().workspace.selectedWorkspace.id).toBe('ws-new');
    expect(store.getState().workspace.selectedWorkspace.name).toBe('WedoTest');
  });
});
