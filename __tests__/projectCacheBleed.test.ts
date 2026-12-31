jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: (err: any) => String(err?.message ?? err),
}));

import projectsReducer, {
  fetchStates,
  resetActiveProjectData,
} from '../src/store/slices/projectsSlice';
import issuesReducer, {
  fetchIssues,
  resetProjectIssues,
} from '../src/store/slices/issuesSlice';
import { StateEnum } from '../src/types/enums';

describe('Cross-project cache bleed prevention (PROJ-BUG-07)', () => {
  it('clears stale statesMap and ignores late fetchStates response from previous project', () => {
    const start = projectsReducer(undefined, { type: '@@INIT' });
    const withProjA = projectsReducer(start, resetActiveProjectData('proj-a'));
    const loadedA = projectsReducer(
      withProjA,
      fetchStates.fulfilled(
        {
          statesByGroup: {
            backlog: [],
            unstarted: [],
            started: [{ id: 'state-a', name: 'In Progress', group: 'started' } as any],
            completed: [],
            cancelled: [],
          },
          statesMap: {
            'state-a': { id: 'state-a', name: 'In Progress', group: 'started' } as any,
          },
          stateOrdering: ['state-a'],
        },
        'req-a',
        { slug: 'wedo', projectId: 'proj-a' },
      ),
    );
    expect(loadedA.statesMap['state-a']?.name).toBe('In Progress');

    const switchedB = projectsReducer(loadedA, resetActiveProjectData('proj-b'));
    expect(switchedB.activeProjectDataId).toBe('proj-b');
    expect(switchedB.statesMap).toEqual({});
    expect(switchedB.statesStatus).toBe(StateEnum.loading);

    // Late response for proj-a must be ignored
    const afterStaleA = projectsReducer(
      switchedB,
      fetchStates.fulfilled(
        {
          statesByGroup: {
            backlog: [],
            unstarted: [],
            started: [{ id: 'state-a', name: 'Stale', group: 'started' } as any],
            completed: [],
            cancelled: [],
          },
          statesMap: {
            'state-a': { id: 'state-a', name: 'Stale', group: 'started' } as any,
          },
          stateOrdering: ['state-a'],
        },
        'req-a-late',
        { slug: 'wedo', projectId: 'proj-a' },
      ),
    );
    expect(afterStaleA.statesMap).toEqual({});
  });

  it('clears stale issues and ignores late fetchIssues response from previous project', () => {
    const start = issuesReducer(undefined, { type: '@@INIT' });
    const withProjA = issuesReducer(start, resetProjectIssues('proj-a'));
    const loadedA = issuesReducer(
      withProjA,
      fetchIssues.fulfilled(
        {
          rawIssues: [{ id: 'iss-1', name: 'Issue A' } as any],
          groupedIssues: { 'state-a': [{ id: 'iss-1', name: 'Issue A' } as any] },
          groupOrdering: ['state-a'],
        },
        'req-a',
        { slug: 'wedo', projectId: 'proj-a' },
      ),
    );
    expect(loadedA.rawIssues).toHaveLength(1);

    const switchedB = issuesReducer(loadedA, resetProjectIssues('proj-b'));
    expect(switchedB.activeIssuesProjectId).toBe('proj-b');
    expect(switchedB.rawIssues).toEqual([]);
    expect(switchedB.groupOrdering).toEqual([]);
    expect(switchedB.issuesStatus).toBe(StateEnum.loading);

    const afterStaleA = issuesReducer(
      switchedB,
      fetchIssues.fulfilled(
        {
          rawIssues: [{ id: 'iss-1', name: 'Stale A' } as any],
          groupedIssues: { 'state-a': [{ id: 'iss-1', name: 'Stale A' } as any] },
          groupOrdering: ['state-a'],
        },
        'req-a-late',
        { slug: 'wedo', projectId: 'proj-a' },
      ),
    );
    expect(afterStaleA.rawIssues).toEqual([]);
    expect(afterStaleA.groupOrdering).toEqual([]);
  });
});
