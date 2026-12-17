import {
  apiToGroupBy,
  groupByToApi,
  groupIssues,
  normalizeIssue,
  normalizeStatesMap,
} from '../src/utils/issueNormalizer';
import { GroupBY } from '../src/types/enums';

describe('issueNormalizer', () => {
  it('maps groupBy values symmetrically', () => {
    expect(groupByToApi(GroupBY.stateGroups)).toBe('state_detail.group');
    expect(apiToGroupBy('state_detail.group')).toBe(GroupBY.stateGroups);
    expect(groupByToApi(GroupBY.priority)).toBe('priority');
    expect(apiToGroupBy('priority')).toBe(GroupBY.priority);
  });

  it('normalizes states map and issues and groups by state', () => {
    const statesByGroup = normalizeStatesMap([
      { id: 's1', name: 'Backlog', group: 'backlog', color: '#888' },
      { id: 's2', name: 'In Progress', group: 'started', color: '#F59E0B' },
    ]);
    expect(statesByGroup.backlog).toHaveLength(1);
    expect(statesByGroup.started).toHaveLength(1);

    const issue = normalizeIssue(
      {
        id: 'i1',
        name: 'Fix login bug',
        sequence_id: 42,
        state: 's2',
        priority: 'high',
        project: 'p1',
      },
      {
        statesMap: {
          s1: statesByGroup.backlog[0],
          s2: statesByGroup.started[0],
        },
        membersList: [],
        labelsList: [],
        projectsList: [{ id: 'p1', name: 'Mobile', identifier: 'MOB' }],
      },
    );

    expect(issue.state_detail?.name).toBe('In Progress');
    expect(issue.project_detail?.identifier).toBe('MOB');

    const { grouped, ordering } = groupIssues([issue], {
      groupBy: GroupBY.state,
      stateOrdering: ['s1', 's2'],
      showEmptyGroups: true,
    });
    expect(ordering).toEqual(['s1', 's2']);
    expect(grouped.s2).toHaveLength(1);
    expect(grouped.s1).toHaveLength(0);
  });
});
