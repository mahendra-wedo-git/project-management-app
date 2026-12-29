export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  SignIn: undefined;
  SignInSelfHosted: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  ResetPassword: { email?: string } | undefined;
  SetupProfile: undefined;
  SetupWorkspace: undefined;
  InviteCoWorkers: undefined;
  JoinWorkspaces: { fromOnboard?: boolean } | undefined;
  HomeTabs: undefined;

  // Main Stack Screens
  ProjectDetail: { projectId: string; initialTab?: number };
  CreateProject: undefined;
  CreateIssue: {
    projectId?: string;
    cycleId?: string;
    moduleId?: string;
    parentId?: string;
    fromMyIssues?: boolean;
  } | undefined;
  IssueDetail: {
    projectId: string;
    issueId: string;
    title?: string;
    isArchive?: boolean;
  };
  ArchivedIssues: { projectId: string };
  CreateCycle: { projectId: string; cycleId?: string };
  CycleDetail: { projectId: string; cycleId: string; cycleName?: string };
  CreateModule: { projectId: string; moduleId?: string };
  ModuleDetail: { projectId: string; moduleId: string; moduleName?: string };
  CreatePage: { projectId: string };
  PageDetail: { projectId: string; pageId: string; title?: string };
  CreateView: { projectId: string; viewId?: string };
  ViewDetail: { projectId: string; viewId: string; title?: string };

  // Project Settings
  ProjectSettings: { projectId: string };
  ProjectSettingsGeneral: { projectId: string };
  ProjectSettingsControl: { projectId: string };
  ProjectSettingsFeatures: { projectId: string };
  ProjectSettingsStates: { projectId: string };
  CreateState: { projectId: string; stateId?: string };
  ProjectSettingsLabels: { projectId: string };
  CreateLabel: { projectId: string; labelId?: string };
  ProjectSettingsEstimates: { projectId: string };
  ProjectSettingsIntegrations: { projectId: string };
  ProjectSettingsAutomations: { projectId: string };

  // Chat
  ChatDetail: { groupId: string };
  ChatInfo: { groupId: string };

  // Worklog
  WorklogList: undefined;
  WorklogDetail: { worklogId: string };

  // Profile / Workspace / Settings
  ProfileDetail: undefined;
  ManageAccount: undefined;
  UserProfile: { userId?: string; slug?: string };
  MemberProfile: { userId: string };
  WorkspaceGeneral: undefined;
  WorkspaceMembers: undefined;
  InviteMembers: undefined;
  WorkspaceInvites: undefined;
  Activity: undefined;
  BillingPlans: undefined;
  Integrations: undefined;
  Exports: undefined;
  ImportExport: undefined;
  JiraImport: undefined;
  ThemePreferences: undefined;
  CustomTheme: undefined;
  NotificationExtra: { tab: 'unread' | 'archived' | 'snoozed' };
};

export type HomeTabParamList = {
  Home: undefined;
  Projects: undefined;
  Issues: undefined;
  Chat: undefined;
  Inbox: undefined;
  Settings: undefined;
};
