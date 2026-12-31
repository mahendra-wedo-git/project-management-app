import { Role } from '../types/enums';
import { WORKSPACE_ROLE_LEVELS } from './issueNormalizer';

export const ROLE_LEVELS = WORKSPACE_ROLE_LEVELS;

export type ProjectEntityType = 'issue' | 'cycle' | 'module' | 'view' | 'page';

export type WorkspaceSettingsSection =
  | 'general'
  | 'members'
  | 'departments'
  | 'export'
  | 'integrations';

export type ProjectSettingsSection =
  | 'general'
  | 'control'
  | 'members'
  | 'features'
  | 'states'
  | 'labels'
  | 'estimates'
  | 'ticket_types'
  | 'integrations'
  | 'automations';

const LEAD_ROLES: readonly number[] = [
  ROLE_LEVELS.ADMIN,
  ROLE_LEVELS.MANAGER,
  ROLE_LEVELS.TEAM_LEAD,
];

const ADMIN_MANAGER_ROLES: readonly number[] = [
  ROLE_LEVELS.ADMIN,
  ROLE_LEVELS.MANAGER,
];

const NON_INTERN_ROLES: readonly number[] = [
  ROLE_LEVELS.ADMIN,
  ROLE_LEVELS.MANAGER,
  ROLE_LEVELS.TEAM_LEAD,
  ROLE_LEVELS.EMPLOYEE,
];

const ALL_MEMBER_ROLES: readonly number[] = [
  ROLE_LEVELS.ADMIN,
  ROLE_LEVELS.MANAGER,
  ROLE_LEVELS.TEAM_LEAD,
  ROLE_LEVELS.EMPLOYEE,
  ROLE_LEVELS.INTERN,
];

/**
 * Mirrors timely-fronted/packages/constants/src/user.ts -> PROJECT_CREATE_ROLES
 */
export const PROJECT_CREATE_ROLES: Record<ProjectEntityType, readonly number[]> = {
  issue: ALL_MEMBER_ROLES,
  cycle: LEAD_ROLES,
  module: LEAD_ROLES,
  view: NON_INTERN_ROLES,
  page: ALL_MEMBER_ROLES,
};

/**
 * Mirrors timely-fronted/packages/constants/src/settings/workspace.ts -> WORKSPACE_SETTINGS
 * plus per-page edit checks (Full vs View Only vs No Access).
 */
export const WORKSPACE_SETTINGS_PERMISSIONS: Record<
  WorkspaceSettingsSection,
  { view: readonly number[]; edit: readonly number[] }
> = {
  general: { view: NON_INTERN_ROLES, edit: ADMIN_MANAGER_ROLES },
  members: { view: NON_INTERN_ROLES, edit: LEAD_ROLES },
  departments: { view: ADMIN_MANAGER_ROLES, edit: ADMIN_MANAGER_ROLES },
  export: { view: ADMIN_MANAGER_ROLES, edit: ADMIN_MANAGER_ROLES },
  integrations: { view: LEAD_ROLES, edit: LEAD_ROLES },
};

/**
 * Mirrors timely-fronted/packages/constants/src/settings/project.ts -> PROJECT_SETTINGS
 * plus per-page edit checks (Full vs View Only vs No Access).
 */
export const PROJECT_SETTINGS_PERMISSIONS: Record<
  ProjectSettingsSection,
  { view: readonly number[]; edit: readonly number[] }
> = {
  general: { view: NON_INTERN_ROLES, edit: LEAD_ROLES },
  control: { view: LEAD_ROLES, edit: LEAD_ROLES },
  members: { view: NON_INTERN_ROLES, edit: LEAD_ROLES },
  features: { view: LEAD_ROLES, edit: LEAD_ROLES },
  states: { view: LEAD_ROLES, edit: LEAD_ROLES },
  labels: { view: LEAD_ROLES, edit: LEAD_ROLES },
  estimates: { view: LEAD_ROLES, edit: LEAD_ROLES },
  ticket_types: { view: LEAD_ROLES, edit: LEAD_ROLES },
  integrations: { view: LEAD_ROLES, edit: LEAD_ROLES },
  automations: { view: ADMIN_MANAGER_ROLES, edit: ADMIN_MANAGER_ROLES },
};

/**
 * Returns the numeric Timely role code (45/40/30/25/20).
 * Falls back safely to ADMIN (45) only when rawRole is missing (0) and
 * the legacy coarse Role enum explicitly equals Role.admin.
 */
export function resolveRoleLevel(
  rawRole?: number | string | null,
  legacyRole?: Role | null,
): number {
  const num = Number(rawRole ?? 0);
  if (Number.isFinite(num) && num > 0) {
    return num;
  }
  if (legacyRole === Role.admin) {
    return ROLE_LEVELS.ADMIN;
  }
  return 0;
}

export function canCreateProjectEntity(
  rawRole: number,
  entity: ProjectEntityType,
): boolean {
  return PROJECT_CREATE_ROLES[entity].includes(Number(rawRole));
}

export function canViewWorkspaceSettings(
  rawRole: number,
  section: WorkspaceSettingsSection,
): boolean {
  return WORKSPACE_SETTINGS_PERMISSIONS[section].view.includes(Number(rawRole));
}

export function canEditWorkspaceSettings(
  rawRole: number,
  section: WorkspaceSettingsSection,
): boolean {
  return WORKSPACE_SETTINGS_PERMISSIONS[section].edit.includes(Number(rawRole));
}

export function canViewProjectSettings(
  rawRole: number,
  section: ProjectSettingsSection,
): boolean {
  return PROJECT_SETTINGS_PERMISSIONS[section].view.includes(Number(rawRole));
}

export function canEditProjectSettings(
  rawRole: number,
  section: ProjectSettingsSection,
): boolean {
  return PROJECT_SETTINGS_PERMISSIONS[section].edit.includes(Number(rawRole));
}

export function canAccessAnyProjectSettings(rawRole: number): boolean {
  return (
    Object.keys(PROJECT_SETTINGS_PERMISSIONS) as ProjectSettingsSection[]
  ).some(section => canViewProjectSettings(rawRole, section));
}

/**
 * Mirrors timely-fronted/core/components/workspace/sidebar/workspace-menu-root.tsx
 * and dropdown.tsx -> allowPermissions([EUserPermissions.ADMIN], WORKSPACE).
 * Allows first-time onboarding users (0 workspaces) to create their initial workspace.
 */
export function canCreateWorkspace(
  rawWorkspaceRole: number,
  workspaceCount: number = 1,
): boolean {
  if (workspaceCount === 0) return true;
  return Number(rawWorkspaceRole) === ROLE_LEVELS.ADMIN;
}

/**
 * Mirrors timely-fronted/core/components/project/header.tsx -> isAuthorizedUser
 */
export function canCreateProject(rawWorkspaceRole: number): boolean {
  return LEAD_ROLES.includes(Number(rawWorkspaceRole));
}

/**
 * Mirrors timely-fronted/core/components/project/workflow-properties.tsx -> useCanEditProject
 */
export function canEditProject(
  projectRole: number,
  archivedAt?: string | null,
  isMember?: boolean,
): boolean {
  return (
    !archivedAt &&
    isMember !== false &&
    LEAD_ROLES.includes(Number(projectRole))
  );
}

/**
 * Mirrors timely-fronted/core/components/views/quick-actions.tsx
 */
export function canEditView(
  viewOwnedBy?: string | null,
  currentUserId?: string | null,
): boolean {
  return Boolean(viewOwnedBy && currentUserId && viewOwnedBy === currentUserId);
}

export function canDeleteView(
  viewOwnedBy?: string | null,
  currentUserId?: string | null,
  projectRole?: number,
): boolean {
  if (canEditView(viewOwnedBy, currentUserId)) return true;
  return Number(projectRole ?? 0) === ROLE_LEVELS.ADMIN;
}

/**
 * Page ownership, lock, and admin/manager override checks.
 */
export function canManageProjectPage(
  pageOwnedBy?: string | null,
  currentUserId?: string | null,
  projectRole?: number,
): boolean {
  if (pageOwnedBy && currentUserId && pageOwnedBy === currentUserId) return true;
  return ADMIN_MANAGER_ROLES.includes(Number(projectRole ?? 0));
}

export function canEditProjectPageContent(
  isLocked: boolean,
  pageOwnedBy?: string | null,
  currentUserId?: string | null,
  projectRole?: number,
): boolean {
  if (!canCreateProjectEntity(Number(projectRole ?? 0), 'page')) return false;
  if (!isLocked) return true;
  return canManageProjectPage(pageOwnedBy, currentUserId, projectRole);
}

/**
 * Mirrors timely-fronted/core/components/project/settings/member-columns.tsx
 * Role badges are read-only; only Admin/Manager may remove strictly lower-ranked members.
 */
export function canRemoveProjectMember(
  actorRole: number,
  targetRole: number,
  isSelf: boolean,
): boolean {
  if (isSelf) return false;
  if (!ADMIN_MANAGER_ROLES.includes(Number(actorRole))) return false;
  return Number(actorRole) > Number(targetRole);
}

/**
 * Mirrors timely-fronted/core/components/issues/issue-detail/root.tsx
 */
export function isRestrictedIssueStateGroup(
  stateGroup?: string | null,
): boolean {
  return ['cancelled', 'completed', 'testing', 'done'].includes(
    String(stateGroup ?? '').toLowerCase(),
  );
}

export function canEditIssue(params: {
  projectRole: number;
  isArchive?: boolean;
  stateGroup?: string | null;
  departmentName?: string | null;
}): boolean {
  if (params.isArchive) return false;
  const role = Number(params.projectRole ?? 0);
  if (role <= 0) return false;
  if (isRestrictedIssueStateGroup(params.stateGroup)) {
    if (role === ROLE_LEVELS.INTERN) return false;
    const isDev =
      String(params.departmentName ?? '').toLowerCase() === 'development';
    if (role === ROLE_LEVELS.EMPLOYEE && isDev) return false;
  }
  return true;
}

export function canDeleteIssue(params: {
  projectRole: number;
  isArchive?: boolean;
  createdBy?: string | null;
  currentUserId?: string | null;
  stateGroup?: string | null;
  departmentName?: string | null;
}): boolean {
  if (
    !canEditIssue({
      projectRole: params.projectRole,
      isArchive: params.isArchive,
      stateGroup: params.stateGroup,
      departmentName: params.departmentName,
    })
  ) {
    return false;
  }
  const role = Number(params.projectRole ?? 0);
  if (LEAD_ROLES.includes(role)) return true;
  return Boolean(
    params.createdBy &&
      params.currentUserId &&
      params.createdBy === params.currentUserId,
  );
}

export function canEditIssueDueDate(params: {
  editorRole?: number | null;
  creatorRole?: number | null;
  isArchive?: boolean;
}): boolean {
  if (params.isArchive) return false;
  const editor = Number(params.editorRole ?? 0);
  const creator = Number(params.creatorRole ?? 0);
  if (editor <= 0) return false;
  if (creator <= 0) return true;
  return editor >= creator;
}
