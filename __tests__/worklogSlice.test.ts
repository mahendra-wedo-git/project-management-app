import { configureStore } from '@reduxjs/toolkit';
import { apiRequest } from '../src/api/httpClient';
import worklogReducer, {
  clearWorklogState,
  createWorklog,
  deleteWorklog,
  fetchIssueWorklogs,
  fetchTeamspaces,
  fetchWorklogById,
  fetchWorklogs,
  resetWorklogFilters,
  setWorklogDateRange,
  setWorklogOrderBy,
  toggleWorklogDisplayProperty,
  toggleWorklogFilterValue,
  updateWorklog,
} from '../src/store/slices/worklogSlice';
import { StateEnum } from '../src/types/enums';

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn((err: any) => err?.message || 'Error'),
}));

function makeStore() {
  return configureStore({
    reducer: {
      worklog: worklogReducer,
    },
  });
}

describe('worklogSlice', () => {
  beforeEach(() => {
    jest.mocked(apiRequest).mockReset();
  });

  it('fetches worklogs with cursor pagination, filters, and deduplication', async () => {
    const store = makeStore();
    store.dispatch(toggleWorklogFilterValue({ key: 'worklog_type', value: 'development' }));
    store.dispatch(toggleWorklogFilterValue({ key: 'project', value: 'proj-1' }));
    store.dispatch(setWorklogDateRange({ start_date: '2026-12-01', end_date: '2026-12-24' }));
    store.dispatch(setWorklogOrderBy('-date'));

    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        total_count: 2,
        total_pages: 2,
        next_page_results: true,
        total_worked_hours: { total_hours: 150 },
        results: [
          { id: 'wl-1', title: 'First log', hours: 1, minutes: 30, worklog_type: 'development' },
        ],
      },
    } as never);

    await store.dispatch(fetchWorklogs({ slug: 'acme', page: 0 }));

    expect(apiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining('/api/workspaces/acme/worklog/'),
        params: expect.objectContaining({
          per_page: 20,
          cursor: '20:0:1',
          order_by: '-date',
          worklog_type: 'development',
          project: 'proj-1',
          start_date: '2026-12-01',
          end_date: '2026-12-24',
        }),
      }),
    );

    let state = store.getState().worklog;
    expect(state.worklogs).toHaveLength(1);
    expect(state.totalCount).toBe(2);
    expect(state.totalWorkedMinutes).toBe(150);
    expect(state.nextPageResults).toBe(true);

    // Load page 2 with one duplicate and one new item
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        total_count: 2,
        total_pages: 2,
        next_page_results: false,
        total_worked_hours: { total_hours: 150 },
        results: [
          { id: 'wl-1', title: 'First log', hours: 1, minutes: 30 },
          { id: 'wl-2', title: 'Second log', hours: 1, minutes: 0 },
        ],
      },
    } as never);

    await store.dispatch(fetchWorklogs({ slug: 'acme', page: 1, append: true }));
    state = store.getState().worklog;
    expect(state.worklogs.map(w => w.id)).toEqual(['wl-1', 'wl-2']);
    expect(state.nextPageResults).toBe(false);
    expect(state.isFetchingMore).toBe(false);
  });

  it('fetches issue worklogs without pagination params', async () => {
    const store = makeStore();
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        results: [{ id: 'wl-10', issue: 'iss-1', hours: 2, minutes: 0 }],
      },
    } as never);

    await store.dispatch(
      fetchIssueWorklogs({
        slug: 'acme',
        issueId: 'iss-1',
        types: ['development', 'testing'],
        subTicketIds: ['iss-2'],
      }),
    );

    expect(apiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        params: {
          issue: 'iss-1,iss-2',
          worklog_type: 'development,testing',
        },
      }),
    );
    expect(store.getState().worklog.loadedIssueId).toBe('iss-1');
    expect(store.getState().worklog.issueWorklogs).toHaveLength(1);
  });

  it('syncs totals on create, optimistic update, rollback on failure, and delete', async () => {
    const store = makeStore();

    // Create
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        id: 'wl-1',
        title: 'Created worklog entry',
        hours: 2,
        minutes: 0,
        issue: 'iss-1',
      },
    } as never);

    await store.dispatch(
      createWorklog({ slug: 'acme', data: { hours: 2, minutes: 0, issue: 'iss-1' } }),
    );
    expect(store.getState().worklog.worklogs).toHaveLength(1);
    expect(store.getState().worklog.totalCount).toBe(1);
    expect(store.getState().worklog.totalWorkedMinutes).toBe(120);

    // Fetch detail
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        id: 'wl-1',
        title: 'Created worklog entry',
        hours: 2,
        minutes: 0,
      },
    } as never);
    await store.dispatch(fetchWorklogById({ slug: 'acme', worklogId: 'wl-1' }));
    expect(store.getState().worklog.worklogDetail?.id).toBe('wl-1');

    // Update success
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        id: 'wl-1',
        title: 'Updated worklog entry',
        hours: 3,
        minutes: 30,
      },
    } as never);
    await store.dispatch(
      updateWorklog({
        slug: 'acme',
        worklogId: 'wl-1',
        data: { hours: 3, minutes: 30, title: 'Updated worklog entry' },
      }),
    );
    expect(store.getState().worklog.totalWorkedMinutes).toBe(210);
    expect(store.getState().worklog.worklogDetail?.title).toBe('Updated worklog entry');

    // Update failure rolls back
    const snapshot = store.getState().worklog.worklogs[0];
    jest.mocked(apiRequest).mockRejectedValueOnce(new Error('Network error'));
    await store.dispatch(
      updateWorklog({
        slug: 'acme',
        worklogId: 'wl-1',
        data: { hours: 10, minutes: 0 },
        previous: snapshot,
      }),
    );
    expect(store.getState().worklog.totalWorkedMinutes).toBe(210);
    expect(store.getState().worklog.worklogs[0].hours).toBe(3);

    // Delete
    jest.mocked(apiRequest).mockResolvedValueOnce({ data: undefined } as never);
    await store.dispatch(deleteWorklog({ slug: 'acme', worklogId: 'wl-1' }));
    expect(store.getState().worklog.worklogs).toHaveLength(0);
    expect(store.getState().worklog.totalCount).toBe(0);
    expect(store.getState().worklog.totalWorkedMinutes).toBe(0);
    expect(store.getState().worklog.worklogDetail).toBeNull();
  });

  it('fetches teamspaces, toggles display properties, resets filters, and clears state', async () => {
    const store = makeStore();
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: [{ id: 'team-1', name: 'Mobile Engineering' }],
    } as never);

    await store.dispatch(fetchTeamspaces('acme'));
    expect(store.getState().worklog.teamspaces).toEqual([
      { id: 'team-1', name: 'Mobile Engineering' },
    ]);

    expect(store.getState().worklog.displayProperties.project).toBe(true);
    store.dispatch(toggleWorklogDisplayProperty('project'));
    expect(store.getState().worklog.displayProperties.project).toBe(false);

    store.dispatch(toggleWorklogFilterValue({ key: 'teams', value: 'team-1' }));
    store.dispatch(resetWorklogFilters());
    expect(store.getState().worklog.filters.teams).toEqual([]);

    store.dispatch(clearWorklogState());
    expect(store.getState().worklog.status).toBe(StateEnum.idle);
    expect(store.getState().worklog.teamspaces).toEqual([]);
    expect(store.getState().worklog.displayProperties.project).toBe(true);
  });

  it('ignores stale fetchIssueWorklogs and fetchWorklogById responses', async () => {
    const store = makeStore();

    // 1. Stale fetchWorklogById
    let resolveDetailA!: (v: any) => void;
    const detailPromiseA = new Promise(resolve => {
      resolveDetailA = resolve;
    });
    jest
      .mocked(apiRequest)
      .mockReturnValueOnce(detailPromiseA as any)
      .mockResolvedValueOnce({
        data: { id: 'wl-b', title: 'Fresh Detail B', hours: 2, minutes: 0 },
      } as never);

    const pDetailA = store.dispatch(
      fetchWorklogById({ slug: 'acme', worklogId: 'wl-a' }),
    );
    await store.dispatch(
      fetchWorklogById({ slug: 'acme', worklogId: 'wl-b' }),
    );
    expect(store.getState().worklog.worklogDetail?.id).toBe('wl-b');

    resolveDetailA({
      data: { id: 'wl-a', title: 'Stale Detail A', hours: 1, minutes: 0 },
    });
    await pDetailA;
    expect(store.getState().worklog.worklogDetail?.id).toBe('wl-b');

    // 2. Stale fetchIssueWorklogs
    let resolveIssueA!: (v: any) => void;
    const issuePromiseA = new Promise(resolve => {
      resolveIssueA = resolve;
    });
    jest
      .mocked(apiRequest)
      .mockReturnValueOnce(issuePromiseA as any)
      .mockResolvedValueOnce({
        data: { results: [{ id: 'wl-ib', title: 'Issue B Entry' }] },
      } as never);

    const pIssueA = store.dispatch(
      fetchIssueWorklogs({ slug: 'acme', issueId: 'iss-a' }),
    );
    await store.dispatch(
      fetchIssueWorklogs({ slug: 'acme', issueId: 'iss-b' }),
    );
    expect(store.getState().worklog.loadedIssueId).toBe('iss-b');
    expect(store.getState().worklog.issueWorklogs[0]?.id).toBe('wl-ib');

    resolveIssueA({
      data: { results: [{ id: 'wl-ia', title: 'Stale Issue A Entry' }] },
    });
    await pIssueA;
    expect(store.getState().worklog.loadedIssueId).toBe('iss-b');
    expect(store.getState().worklog.issueWorklogs[0]?.id).toBe('wl-ib');
  });
});
