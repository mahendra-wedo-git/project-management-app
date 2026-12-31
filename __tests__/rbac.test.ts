import { Role } from '../src/types/enums';
import {
  ROLE_LEVELS,
  canAccessAnyProjectSettings,
  canCreateProject,
  canCreateProjectEntity,
  canCreateWorkspace,
  canDeleteIssue,
  canDeleteView,
  canEditIssue,
  canEditIssueDueDate,
  canEditProject,
  canEditProjectPageContent,
  canEditProjectSettings,
  canEditView,
  canEditWorkspaceSettings,
  canManageProjectPage,
  canRemoveProjectMember,
  canViewProjectSettings,
  canViewWorkspaceSettings,
  isRestrictedIssueStateGroup,
  resolveRoleLevel,
  type ProjectEntityType,
  type ProjectSettingsSection,
  type WorkspaceSettingsSection,
} from '../src/utils/permissions';

describe('Timely Mobile RBAC Permissions Matrix', () => {
  const { ADMIN, MANAGER, TEAM_LEAD, EMPLOYEE, INTERN } = ROLE_LEVELS;

  describe('resolveRoleLevel', () => {
    it('preserves explicit numeric Timely role codes', () => {
      expect(resolveRoleLevel(45, Role.admin)).toBe(ADMIN);
      expect(resolveRoleLevel(40, Role.admin)).toBe(MANAGER);
      expect(resolveRoleLevel(30, Role.member)).toBe(TEAM_LEAD);
      expect(resolveRoleLevel(25, Role.member)).toBe(EMPLOYEE);
      expect(resolveRoleLevel(20, Role.member)).toBe(INTERN);
    });

    it('falls back to ADMIN only when rawRole is missing and legacy role is admin', () => {
      expect(resolveRoleLevel(0, Role.admin)).toBe(ADMIN);
      expect(resolveRoleLevel(0, Role.member)).toBe(0);
      expect(resolveRoleLevel(0, Role.viewer)).toBe(0);
      expect(resolveRoleLevel(0, Role.none)).toBe(0);
    });
  });

  describe('Project Feature Creation Permissions', () => {
    const matrix: Record<ProjectEntityType, Record<number, boolean>> = {
      issue: {
        [ADMIN]: true,
        [MANAGER]: true,
        [TEAM_LEAD]: true,
        [EMPLOYEE]: true,
        [INTERN]: true,
        0: false,
      },
      cycle: {
        [ADMIN]: true,
        [MANAGER]: true,
        [TEAM_LEAD]: true,
        [EMPLOYEE]: false,
        [INTERN]: false,
        0: false,
      },
      module: {
        [ADMIN]: true,
        [MANAGER]: true,
        [TEAM_LEAD]: true,
        [EMPLOYEE]: false,
        [INTERN]: false,
        0: false,
      },
      view: {
        [ADMIN]: true,
        [MANAGER]: true,
        [TEAM_LEAD]: true,
        [EMPLOYEE]: true,
        [INTERN]: false,
        0: false,
      },
      page: {
        [ADMIN]: true,
        [MANAGER]: true,
        [TEAM_LEAD]: true,
        [EMPLOYEE]: true,
        [INTERN]: true,
        0: false,
      },
    };

    for (const [entity, roleMap] of Object.entries(matrix) as Array<
      [ProjectEntityType, Record<number, boolean>]
    >) {
      it(`enforces create permission for ${entity}`, () => {
        for (const [roleCode, expected] of Object.entries(roleMap)) {
          expect(canCreateProjectEntity(Number(roleCode), entity)).toBe(expected);
        }
      });
    }
  });

  describe('Workspace Settings Permissions', () => {
    type Level = 'full' | 'view' | 'none';
    const matrix: Record<WorkspaceSettingsSection, Record<number, Level>> = {
      general: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'view',
        [EMPLOYEE]: 'view',
        [INTERN]: 'none',
      },
      members: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'view',
        [INTERN]: 'none',
      },
      departments: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'none',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      export: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'none',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      integrations: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
    };

    for (const [section, roleMap] of Object.entries(matrix) as Array<
      [WorkspaceSettingsSection, Record<number, Level>]
    >) {
      it(`enforces workspace settings access for ${section}`, () => {
        for (const [roleCode, expected] of Object.entries(roleMap)) {
          const code = Number(roleCode);
          expect(canViewWorkspaceSettings(code, section)).toBe(expected !== 'none');
          expect(canEditWorkspaceSettings(code, section)).toBe(expected === 'full');
        }
      });
    }
  });

  describe('Project Settings Permissions', () => {
    type Level = 'full' | 'view' | 'none';
    const matrix: Record<ProjectSettingsSection, Record<number, Level>> = {
      general: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'view',
        [INTERN]: 'none',
      },
      control: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      members: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'view',
        [INTERN]: 'none',
      },
      features: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      states: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      labels: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      estimates: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      ticket_types: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      integrations: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'full',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
      automations: {
        [ADMIN]: 'full',
        [MANAGER]: 'full',
        [TEAM_LEAD]: 'none',
        [EMPLOYEE]: 'none',
        [INTERN]: 'none',
      },
    };

    for (const [section, roleMap] of Object.entries(matrix) as Array<
      [ProjectSettingsSection, Record<number, Level>]
    >) {
      it(`enforces project settings access for ${section}`, () => {
        for (const [roleCode, expected] of Object.entries(roleMap)) {
          const code = Number(roleCode);
          expect(canViewProjectSettings(code, section)).toBe(expected !== 'none');
          expect(canEditProjectSettings(code, section)).toBe(expected === 'full');
        }
      });
    }

    it('blocks Intern and unknown roles from any project settings', () => {
      expect(canAccessAnyProjectSettings(ADMIN)).toBe(true);
      expect(canAccessAnyProjectSettings(MANAGER)).toBe(true);
      expect(canAccessAnyProjectSettings(TEAM_LEAD)).toBe(true);
      expect(canAccessAnyProjectSettings(EMPLOYEE)).toBe(true);
      expect(canAccessAnyProjectSettings(INTERN)).toBe(false);
      expect(canAccessAnyProjectSettings(0)).toBe(false);
    });
  });

  describe('Workspace Creation Permissions', () => {
    it('allows only workspace Admin when user already belongs to workspaces', () => {
      expect(canCreateWorkspace(ADMIN, 2)).toBe(true);
      expect(canCreateWorkspace(MANAGER, 2)).toBe(false);
      expect(canCreateWorkspace(TEAM_LEAD, 2)).toBe(false);
      expect(canCreateWorkspace(EMPLOYEE, 2)).toBe(false);
      expect(canCreateWorkspace(INTERN, 2)).toBe(false);
      expect(canCreateWorkspace(0, 1)).toBe(false);
    });

    it('allows first-time onboarding users with 0 workspaces to create their initial workspace', () => {
      expect(canCreateWorkspace(0, 0)).toBe(true);
      expect(canCreateWorkspace(EMPLOYEE, 0)).toBe(true);
    });
  });

  describe('Projects Module Defect Regression Guards (PROJ-BUG-01 to 08)', () => {
    it('PROJ-BUG-01: allows creating projects only for Admin, Manager, Team Lead', () => {
      expect(canCreateProject(ADMIN)).toBe(true);
      expect(canCreateProject(MANAGER)).toBe(true);
      expect(canCreateProject(TEAM_LEAD)).toBe(true);
      expect(canCreateProject(EMPLOYEE)).toBe(false);
      expect(canCreateProject(INTERN)).toBe(false);
      expect(canCreateProject(0)).toBe(false);
    });

    it('PROJ-BUG-02: allows inline project edits only for joined leads on unarchived projects', () => {
      expect(canEditProject(ADMIN, null, true)).toBe(true);
      expect(canEditProject(MANAGER, null, true)).toBe(true);
      expect(canEditProject(TEAM_LEAD, null, true)).toBe(true);
      expect(canEditProject(EMPLOYEE, null, true)).toBe(false);
      expect(canEditProject(INTERN, null, true)).toBe(false);
      expect(canEditProject(ADMIN, '2026-01-01T00:00:00Z', true)).toBe(false);
      expect(canEditProject(ADMIN, null, false)).toBe(false);
    });

    it('PROJ-BUG-04: restricts View edit to owner and delete to owner or Admin', () => {
      expect(canEditView('user-1', 'user-1')).toBe(true);
      expect(canEditView('user-1', 'user-2')).toBe(false);
      expect(canEditView(null, 'user-1')).toBe(false);

      expect(canDeleteView('user-1', 'user-1', EMPLOYEE)).toBe(true);
      expect(canDeleteView('user-1', 'user-2', ADMIN)).toBe(true);
      expect(canDeleteView('user-1', 'user-2', MANAGER)).toBe(false);
      expect(canDeleteView('user-1', 'user-2', TEAM_LEAD)).toBe(false);
      expect(canDeleteView('user-1', 'user-2', EMPLOYEE)).toBe(false);
    });

    it('PROJ-BUG-05: enforces archived read-only, restricted columns, delete ownership, and due-date rank', () => {
      expect(isRestrictedIssueStateGroup('completed')).toBe(true);
      expect(isRestrictedIssueStateGroup('Cancelled')).toBe(true);
      expect(isRestrictedIssueStateGroup('testing')).toBe(true);
      expect(isRestrictedIssueStateGroup('done')).toBe(true);
      expect(isRestrictedIssueStateGroup('started')).toBe(false);

      expect(canEditIssue({ projectRole: ADMIN, isArchive: true })).toBe(false);
      expect(
        canEditIssue({ projectRole: INTERN, stateGroup: 'completed' }),
      ).toBe(false);
      expect(
        canEditIssue({
          projectRole: EMPLOYEE,
          stateGroup: 'done',
          departmentName: 'Development',
        }),
      ).toBe(false);
      expect(
        canEditIssue({
          projectRole: EMPLOYEE,
          stateGroup: 'done',
          departmentName: 'QA',
        }),
      ).toBe(true);
      expect(
        canEditIssue({
          projectRole: TEAM_LEAD,
          stateGroup: 'completed',
          departmentName: 'Development',
        }),
      ).toBe(true);

      expect(
        canDeleteIssue({
          projectRole: EMPLOYEE,
          createdBy: 'admin-id',
          currentUserId: 'emp-id',
          stateGroup: 'started',
        }),
      ).toBe(false);
      expect(
        canDeleteIssue({
          projectRole: EMPLOYEE,
          createdBy: 'emp-id',
          currentUserId: 'emp-id',
          stateGroup: 'started',
        }),
      ).toBe(true);
      expect(
        canDeleteIssue({
          projectRole: TEAM_LEAD,
          createdBy: 'admin-id',
          currentUserId: 'tl-id',
          stateGroup: 'started',
        }),
      ).toBe(true);
      expect(
        canDeleteIssue({
          projectRole: ADMIN,
          isArchive: true,
          createdBy: 'admin-id',
          currentUserId: 'admin-id',
        }),
      ).toBe(false);

      expect(
        canEditIssueDueDate({ editorRole: EMPLOYEE, creatorRole: ADMIN }),
      ).toBe(false);
      expect(
        canEditIssueDueDate({ editorRole: ADMIN, creatorRole: EMPLOYEE }),
      ).toBe(true);
      expect(
        canEditIssueDueDate({ editorRole: TEAM_LEAD, creatorRole: TEAM_LEAD }),
      ).toBe(true);
      expect(
        canEditIssueDueDate({
          editorRole: ADMIN,
          creatorRole: EMPLOYEE,
          isArchive: true,
        }),
      ).toBe(false);
    });

    it('PROJ-BUG-06: prevents Team Lead and equal/lower roles from removing members', () => {
      expect(canRemoveProjectMember(TEAM_LEAD, EMPLOYEE, false)).toBe(false);
      expect(canRemoveProjectMember(TEAM_LEAD, ADMIN, false)).toBe(false);
      expect(canRemoveProjectMember(MANAGER, ADMIN, false)).toBe(false);
      expect(canRemoveProjectMember(MANAGER, MANAGER, false)).toBe(false);
      expect(canRemoveProjectMember(MANAGER, TEAM_LEAD, false)).toBe(true);
      expect(canRemoveProjectMember(ADMIN, MANAGER, false)).toBe(true);
      expect(canRemoveProjectMember(ADMIN, ADMIN, false)).toBe(false);
      expect(canRemoveProjectMember(ADMIN, EMPLOYEE, true)).toBe(false);
    });

    it('PROJ-BUG-08: restricts page lock/delete to owner or Admin/Manager and protects locked pages', () => {
      expect(canManageProjectPage('owner-1', 'owner-1', EMPLOYEE)).toBe(true);
      expect(canManageProjectPage('owner-1', 'other-2', EMPLOYEE)).toBe(false);
      expect(canManageProjectPage('owner-1', 'other-2', TEAM_LEAD)).toBe(false);
      expect(canManageProjectPage('owner-1', 'other-2', MANAGER)).toBe(true);
      expect(canManageProjectPage('owner-1', 'other-2', ADMIN)).toBe(true);

      expect(
        canEditProjectPageContent(false, 'owner-1', 'other-2', EMPLOYEE),
      ).toBe(true);
      expect(
        canEditProjectPageContent(true, 'owner-1', 'other-2', EMPLOYEE),
      ).toBe(false);
      expect(
        canEditProjectPageContent(true, 'owner-1', 'owner-1', EMPLOYEE),
      ).toBe(true);
      expect(
        canEditProjectPageContent(true, 'owner-1', 'admin-3', ADMIN),
      ).toBe(true);
    });
  });
});
