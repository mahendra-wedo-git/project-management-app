import { GroupBY, IssueType, OrderBY, Role } from '../types/enums';
import type { IssueItem, ProjectModel, StateItem, WorkspaceMember } from '../types/models';

export function parseRole(roleValue: number | string | undefined | null): Role {
  const role = Number(roleValue);
  switch (role) {
    case 45:
    case 40:
      return Role.admin;
    case 30:
    case 25:
    case 20:
    case 15:
      return Role.member;
    case 10:
      return Role.viewer;
    case 5:
      return Role.guest;
    default:
      return Role.none;
  }
}

export function toRoleCode(role: Role): number {
  switch (role) {
    case Role.admin:
      return 20;
    case Role.member:
      return 15;
    case Role.viewer:
      return 10;
    case Role.guest:
      return 5;
    default:
      return 0;
  }
}

export const WORKSPACE_ROLE_LEVELS = {
  ADMIN: 45,
  MANAGER: 40,
  TEAM_LEAD: 30,
  EMPLOYEE: 25,
  INTERN: 20,
} as const;

export const WORKSPACE_ROLE_LABELS: Record<number, string> = {
  [WORKSPACE_ROLE_LEVELS.ADMIN]: 'Admin',
  [WORKSPACE_ROLE_LEVELS.MANAGER]: 'Manager',
  [WORKSPACE_ROLE_LEVELS.TEAM_LEAD]: 'Team Leader',
  [WORKSPACE_ROLE_LEVELS.EMPLOYEE]: 'Employee',
  [WORKSPACE_ROLE_LEVELS.INTERN]: 'Intern',
};

export const WORKSPACE_ROLE_OPTIONS = [
  { value: WORKSPACE_ROLE_LEVELS.ADMIN, label: 'Admin' },
  { value: WORKSPACE_ROLE_LEVELS.MANAGER, label: 'Manager' },
  { value: WORKSPACE_ROLE_LEVELS.TEAM_LEAD, label: 'Team Leader' },
  { value: WORKSPACE_ROLE_LEVELS.EMPLOYEE, label: 'Employee' },
  { value: WORKSPACE_ROLE_LEVELS.INTERN, label: 'Intern' },
] as const;

export function workspaceRoleLabel(
  roleValue: number | string | undefined | null,
): string {
  const num = Number(roleValue);
  if (WORKSPACE_ROLE_LABELS[num]) {
    return WORKSPACE_ROLE_LABELS[num];
  }
  return roleLabel(roleValue);
}

export function roleLabel(roleValue: number | string | undefined | null): string {
  const r = parseRole(roleValue);
  switch (r) {
    case Role.admin:
      return 'Admin';
    case Role.member:
      return 'Member';
    case Role.viewer:
      return 'Viewer';
    case Role.guest:
      return 'Guest';
    default:
      return 'None';
  }
}

export function orderByToApi(orderBy: OrderBY): string {
  switch (orderBy) {
    case OrderBY.manual:
      return 'sort_order';
    case OrderBY.lastCreated:
      return '-created_at';
    case OrderBY.lastUpdated:
      return '-updated_at';
    case OrderBY.priority:
      return 'priority';
    case OrderBY.startDate:
      return 'start_date';
  }
}

export function apiToOrderBy(value?: string | null): OrderBY {
  switch (value) {
    case 'sort_order':
      return OrderBY.manual;
    case '-created_at':
      return OrderBY.lastCreated;
    case '-updated_at':
      return OrderBY.lastUpdated;
    case 'priority':
      return OrderBY.priority;
    case 'start_date':
      return OrderBY.startDate;
    default:
      return OrderBY.lastCreated;
  }
}

export function issueTypeToApi(issueType: IssueType): string {
  switch (issueType) {
    case IssueType.all:
      return 'all';
    case IssueType.activeIssues:
      return 'active';
    case IssueType.backlogIssues:
      return 'backlog';
  }
}

export function apiToIssueType(value?: string | null): IssueType {
  switch (value) {
    case 'active':
      return IssueType.activeIssues;
    case 'backlog':
      return IssueType.backlogIssues;
    default:
      return IssueType.all;
  }
}

export function groupByToApi(groupBy: GroupBY): string {
  switch (groupBy) {
    case GroupBY.state:
      return 'state';
    case GroupBY.stateGroups:
      return 'state_detail.group';
    case GroupBY.priority:
      return 'priority';
    case GroupBY.labels:
      return 'labels';
    case GroupBY.assignees:
      return 'assignees';
    case GroupBY.createdBY:
      return 'created_by';
    case GroupBY.project:
      return 'project';
    case GroupBY.none:
      return 'none';
  }
}

export function apiToGroupBy(value?: string | null): GroupBY {
  switch (value) {
    case 'state':
      return GroupBY.state;
    case 'state_detail.group':
      return GroupBY.stateGroups;
    case 'priority':
      return GroupBY.priority;
    case 'labels':
      return GroupBY.labels;
    case 'assignees':
      return GroupBY.assignees;
    case 'created_by':
      return GroupBY.createdBY;
    case 'project':
      return GroupBY.project;
    case 'none':
      return GroupBY.none;
    default:
      return GroupBY.state;
  }
}

export function priorityScore(priority?: string | null): number {
  switch ((priority ?? '').toLowerCase()) {
    case 'urgent':
      return 0;
    case 'high':
      return 1;
    case 'medium':
      return 2;
    case 'low':
      return 3;
    default:
      return 4;
  }
}

export function normalizeStateGroup(group: string): string {
  const g = group.toLowerCase();
  if (g === 'done') return 'completed';
  if (g === 'in_progress') return 'started';
  return g;
}

export function extractList<T = any>(data: any): T[] {
  if (Array.isArray(data)) return [...data];
  if (data && typeof data === 'object') {
    if (Array.isArray(data.results)) return [...data.results];
    if (data.results && typeof data.results === 'object') {
      const flat: T[] = [];
      Object.values(data.results).forEach(val => {
        if (Array.isArray(val)) flat.push(...val);
      });
      return flat;
    }
    const flat: T[] = [];
    Object.values(data).forEach(val => {
      if (Array.isArray(val)) flat.push(...val);
    });
    return flat;
  }
  return [];
}

export function stripGroupBy(url: string): string {
  return url
    .replace(/&group_by=[^&]*/g, '')
    .replace(/\?group_by=[^&]*&?/g, '?');
}

export function normalizeIssue(
  raw: any,
  opts: {
    statesMap?: Record<string, StateItem>;
    membersList?: WorkspaceMember[];
    labelsList?: any[];
    projectsList?: ProjectModel[];
    currentProject?: Partial<ProjectModel> | null;
    workspaceSlug?: string;
    workspaceId?: string;
  } = {},
): IssueItem {
  const issue: any = raw && typeof raw === 'object' ? { ...raw } : {};

  const stateId = issue.state ?? issue.state_id;
  if (stateId != null) {
    issue.state = stateId;
    issue.state_id = stateId;
  }
  if (!issue.state_detail) {
    if (opts.statesMap && stateId && opts.statesMap[stateId]) {
      issue.state_detail = { ...opts.statesMap[stateId] };
    } else {
      const group = normalizeStateGroup(String(issue.state__group ?? 'backlog'));
      issue.state_detail = {
        id: stateId ?? '',
        name: group.charAt(0).toUpperCase() + group.slice(1),
        group,
        color: '#A3A3A3',
      };
    }
  }

  const assigneeIds: string[] = Array.isArray(issue.assignees ?? issue.assignee_ids)
    ? [...(issue.assignees ?? issue.assignee_ids)]
    : [];
  issue.assignees = assigneeIds;
  issue.assignee_ids = assigneeIds;
  if (!issue.assignee_details) {
    const details: any[] = [];
    if (opts.membersList) {
      for (const id of assigneeIds) {
        for (const m of opts.membersList) {
          const member = (m as any)?.member ?? m;
          if (member && member.id === id) {
            details.push({ ...member });
            break;
          }
        }
      }
    }
    issue.assignee_details = details;
  }

  const labelIds: string[] = Array.isArray(issue.labels ?? issue.label_ids)
    ? [...(issue.labels ?? issue.label_ids)]
    : [];
  issue.labels = labelIds;
  issue.label_ids = labelIds;
  if (!issue.label_details) {
    const details: any[] = [];
    if (opts.labelsList) {
      for (const id of labelIds) {
        const found = opts.labelsList.find(l => l && l.id === id);
        if (found) details.push({ ...found });
      }
    }
    issue.label_details = details;
  }

  const projectId = issue.project ?? issue.project_id;
  if (projectId != null) {
    issue.project = projectId;
    issue.project_id = projectId;
  }
  if (!issue.project_detail) {
    let matchedProj: any = null;
    if (opts.currentProject && opts.currentProject.id === projectId) {
      matchedProj = opts.currentProject;
    } else if (opts.projectsList) {
      matchedProj = opts.projectsList.find(p => p && p.id === projectId);
    }
    issue.project_detail = {
      id: projectId ?? '',
      name: matchedProj?.name ?? '',
      identifier: issue.project_identifier ?? matchedProj?.identifier ?? '',
    };
  }

  if (!issue.workspace_detail) {
    issue.workspace_detail = {
      id: opts.workspaceId ?? '',
      slug: opts.workspaceSlug ?? '',
    };
  }

  // Normalize ticket type ID
  const ticketTypeId =
    issue.ticket_type_id ??
    issue.type_id ??
    (issue.ticket_type && typeof issue.ticket_type === 'object'
      ? issue.ticket_type.id
      : issue.ticket_type) ??
    null;
  issue.ticket_type_id = ticketTypeId;

  // Normalize cycle ID
  const cycleId =
    issue.cycle_id ??
    (issue.cycle && typeof issue.cycle === 'object'
      ? issue.cycle.id
      : issue.cycle) ??
    null;
  issue.cycle_id = cycleId;

  // Normalize module IDs
  const rawModuleIds = issue.module_ids ?? issue.modules;
  if (Array.isArray(rawModuleIds)) {
    issue.module_ids = rawModuleIds.map((m: any) =>
      m && typeof m === 'object' ? String(m.id ?? '') : String(m),
    );
  } else {
    issue.module_ids = [];
  }

  // Normalize parent & parent_detail (supports ?expand=parent)
  if (issue.parent && typeof issue.parent === 'object') {
    issue.parent_detail = issue.parent;
    issue.parent = issue.parent.id ?? null;
    issue.parent_id = issue.parent;
  } else {
    const pId = issue.parent_id ?? issue.parent ?? null;
    issue.parent = pId;
    issue.parent_id = pId;
  }

  // Normalize attachments (supports ?expand=issue_attachments)
  if (!issue.issue_attachment && Array.isArray(issue.issue_attachments)) {
    issue.issue_attachment = issue.issue_attachments;
  }

  return issue as IssueItem;
}

export function groupIssues(
  issues: IssueItem[],
  opts: {
    groupBy: GroupBY;
    stateOrdering: string[];
    showEmptyGroups?: boolean;
    labelsList?: any[];
    membersList?: WorkspaceMember[];
  },
): { grouped: Record<string, IssueItem[]>; ordering: string[] } {
  const showEmptyGroups = opts.showEmptyGroups ?? true;
  const grouped: Record<string, IssueItem[]> = {};
  let ordering = [...opts.stateOrdering];

  if (opts.groupBy === GroupBY.none) {
    ordering = ['All Issues'];
    grouped['All Issues'] = [...issues];
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.state) {
    for (const id of ordering) {
      grouped[String(id)] = [];
    }
    for (const issue of issues) {
      const key = String(issue.state ?? issue.state_id ?? '');
      if (!key) continue;
      if (!grouped[key]) {
        grouped[key] = [];
        ordering.push(key);
      }
      grouped[key].push(issue);
    }
    if (!showEmptyGroups) {
      ordering = ordering.filter(id => (grouped[id]?.length ?? 0) > 0);
      Object.keys(grouped).forEach(k => {
        if (grouped[k].length === 0) delete grouped[k];
      });
    }
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.stateGroups) {
    const groups = ['backlog', 'unstarted', 'started', 'completed', 'cancelled'];
    ordering = [...groups];
    groups.forEach(g => {
      grouped[g] = [];
    });
    for (const issue of issues) {
      const g = normalizeStateGroup(
        String(issue.state_detail?.group ?? issue.state__group ?? 'backlog'),
      );
      if (!grouped[g]) {
        grouped[g] = [];
        ordering.push(g);
      }
      grouped[g].push(issue);
    }
    if (!showEmptyGroups) {
      ordering = ordering.filter(g => (grouped[g]?.length ?? 0) > 0);
      Object.keys(grouped).forEach(k => {
        if (grouped[k].length === 0) delete grouped[k];
      });
    }
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.priority) {
    const priorities = ['urgent', 'high', 'medium', 'low', 'none'];
    ordering = [...priorities];
    priorities.forEach(p => {
      grouped[p] = [];
    });
    for (const issue of issues) {
      const p = String(issue.priority ?? 'none').toLowerCase();
      const key = priorities.includes(p) ? p : 'none';
      grouped[key].push(issue);
    }
    if (!showEmptyGroups) {
      ordering = ordering.filter(p => (grouped[p]?.length ?? 0) > 0);
      Object.keys(grouped).forEach(k => {
        if (grouped[k].length === 0) delete grouped[k];
      });
    }
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.labels) {
    ordering = [];
    opts.labelsList?.forEach(l => {
      if (l?.id) {
        const id = String(l.id);
        ordering.push(id);
        grouped[id] = [];
      }
    });
    grouped.None = [];
    ordering.push('None');
    for (const issue of issues) {
      const lbls = issue.labels ?? issue.label_ids ?? [];
      if (!lbls.length) {
        grouped.None.push(issue);
      } else {
        for (const id of lbls) {
          const k = String(id);
          if (!grouped[k]) {
            grouped[k] = [];
            ordering.push(k);
          }
          grouped[k].push(issue);
        }
      }
    }
    if (!showEmptyGroups) {
      ordering = ordering.filter(k => (grouped[k]?.length ?? 0) > 0);
      Object.keys(grouped).forEach(k => {
        if (grouped[k].length === 0) delete grouped[k];
      });
    }
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.assignees) {
    ordering = [];
    opts.membersList?.forEach(m => {
      const member = (m as any)?.member ?? m;
      if (member?.id) {
        const id = String(member.id);
        if (!grouped[id]) {
          ordering.push(id);
          grouped[id] = [];
        }
      }
    });
    grouped.None = [];
    ordering.push('None');
    for (const issue of issues) {
      const assignees = issue.assignees ?? issue.assignee_ids ?? [];
      if (!assignees.length) {
        grouped.None.push(issue);
      } else {
        for (const id of assignees) {
          const k = String(id);
          if (!grouped[k]) {
            grouped[k] = [];
            ordering.push(k);
          }
          grouped[k].push(issue);
        }
      }
    }
    if (!showEmptyGroups) {
      ordering = ordering.filter(k => (grouped[k]?.length ?? 0) > 0);
      Object.keys(grouped).forEach(k => {
        if (grouped[k].length === 0) delete grouped[k];
      });
    }
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.createdBY) {
    ordering = [];
    for (const issue of issues) {
      const k = String(issue.created_by ?? 'None');
      if (!grouped[k]) {
        grouped[k] = [];
        ordering.push(k);
      }
      grouped[k].push(issue);
    }
    return { grouped, ordering };
  }

  if (opts.groupBy === GroupBY.project) {
    ordering = [];
    for (const issue of issues) {
      const k = String(issue.project ?? issue.project_id ?? '');
      if (!k) continue;
      if (!grouped[k]) {
        grouped[k] = [];
        ordering.push(k);
      }
      grouped[k].push(issue);
    }
    return { grouped, ordering };
  }

  ordering = ['All Issues'];
  grouped['All Issues'] = [...issues];
  return { grouped, ordering };
}

function firstNonEmpty(...values: Array<any>): string {
  for (const val of values) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.length > 0) return trimmed;
    }
  }
  return '';
}

function firstRealName(...values: Array<any>): string {
  for (const val of values) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.length > 0 && trimmed.toLowerCase() !== 'member') {
        return trimmed;
      }
    }
  }
  return '';
}

export function getMemberDisplayLabel(member: any): string {
  if (!member || typeof member !== 'object') return 'Member';
  const full = `${firstNonEmpty(member.first_name)} ${firstNonEmpty(member.last_name)}`.trim();
  return (
    firstRealName(member.display_name, full, member.email, member.username) ||
    'Member'
  );
}

export function normalizeMembers(
  rawData: any,
  workspaceMembers?: WorkspaceMember[],
): WorkspaceMember[] {
  const items = extractList(rawData);
  const lookup: Record<string, any> = {};
  workspaceMembers?.forEach(wm => {
    const rawM = (wm as any)?.member;
    const m =
      rawM && typeof rawM === 'object'
        ? rawM
        : typeof rawM === 'string'
        ? { ...(wm as any), id: rawM }
        : (wm as any)?.user && typeof (wm as any).user === 'object'
        ? (wm as any).user
        : wm;
    const id = firstNonEmpty(m?.id, (wm as any)?.member_id, (wm as any)?.user_id);
    if (id) {
      lookup[id] = { ...m, id };
    }
  });

  return items.map(entry => {
    if (!entry || typeof entry !== 'object') return entry;
    const copy: any = { ...entry };
    const rawMember = copy.member ?? copy.user_detail ?? copy.user;
    const rawId =
      rawMember && typeof rawMember === 'object'
        ? firstNonEmpty(rawMember.id, copy.member_id, copy.user_id)
        : firstNonEmpty(
            typeof rawMember === 'string' ? rawMember : '',
            copy.member_id,
            copy.user_id,
            copy.id,
          );
    const matched = rawId ? lookup[rawId] : undefined;
    const objMember =
      rawMember && typeof rawMember === 'object' ? rawMember : {};

    const firstName = firstNonEmpty(
      objMember.first_name,
      copy.member__first_name,
      copy.first_name,
      matched?.first_name,
    );
    const lastName = firstNonEmpty(
      objMember.last_name,
      copy.member__last_name,
      copy.last_name,
      matched?.last_name,
    );
    const full = `${firstName} ${lastName}`.trim();
    const email = firstNonEmpty(
      objMember.email,
      copy.member__email,
      copy.email,
      matched?.email,
    );
    const displayName =
      firstRealName(
        objMember.display_name,
        copy.member__display_name,
        copy.display_name,
        matched?.display_name,
        full,
        email,
        objMember.username,
        matched?.username,
      ) || 'Member';
    const avatar = firstNonEmpty(
      objMember.avatar_url,
      objMember.avatar,
      copy.member__avatar_url,
      copy.member__avatar,
      copy.avatar_url,
      copy.avatar,
      matched?.avatar_url,
      matched?.avatar,
    );

    copy.member = {
      ...(matched ?? {}),
      ...(objMember ?? {}),
      id: rawId || firstNonEmpty(copy.id),
      first_name: firstName,
      last_name: lastName,
      display_name: displayName,
      email,
      avatar,
      avatar_url: avatar,
    };
    return copy as WorkspaceMember;
  });
}

export function normalizeProject(
  raw: any,
  favoriteIds?: Set<string>,
): ProjectModel {
  const proj: any = raw && typeof raw === 'object' ? { ...raw } : {};
  proj.is_member = proj.is_member ?? true;
  proj.archive_in = proj.archive_in ?? 0;
  proj.close_in = proj.close_in ?? 0;
  proj.cover_image = proj.cover_image_url || proj.cover_image || null;
  proj.cover_image_url = proj.cover_image_url || proj.cover_image || null;
  proj.members = Array.isArray(proj.members) ? proj.members : [];
  proj.label_ids = Array.isArray(proj.label_ids)
    ? proj.label_ids
    : Array.isArray(proj.labels)
    ? proj.labels
    : [];
  proj.labels = proj.label_ids;
  if (favoriteIds && proj.id) {
    proj.is_favorite = favoriteIds.has(String(proj.id));
  } else {
    proj.is_favorite = proj.is_favorite ?? false;
  }
  const logoProps = proj.logo_props;
  if (logoProps && typeof logoProps === 'object') {
    if (logoProps.in_use === 'emoji' && logoProps.emoji) {
      proj.emoji = proj.emoji ?? String(logoProps.emoji.value ?? '');
    } else if (logoProps.in_use === 'icon' && logoProps.icon) {
      proj.icon_prop = proj.icon_prop ?? { ...logoProps.icon };
    }
  }
  return proj as ProjectModel;
}

export function normalizeStatesMap(
  rawData: any,
): Record<string, StateItem[]> {
  const grouped: Record<string, StateItem[]> = {
    backlog: [],
    unstarted: [],
    started: [],
    completed: [],
    cancelled: [],
  };

  if (
    rawData &&
    typeof rawData === 'object' &&
    !Array.isArray(rawData) &&
    !Array.isArray(rawData.results)
  ) {
    for (const [k, v] of Object.entries(rawData)) {
      if (Array.isArray(v)) {
        const key = normalizeStateGroup(k);
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(...(v as StateItem[]));
      }
    }
    return grouped;
  }

  const list = extractList<StateItem>(rawData);
  list.sort((a, b) => (Number(a?.sequence ?? 0) - Number(b?.sequence ?? 0)));
  for (const item of list) {
    if (item && typeof item === 'object') {
      const group = normalizeStateGroup(String(item.group ?? 'backlog'));
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push({ ...item });
    }
  }
  return grouped;
}
