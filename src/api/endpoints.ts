import EnvConfig from 'react-native-config';
import { sessionCache } from '../utils/storage';

const DEFAULT_BASE_API = 'https://timely-dev.wedowebapps.in';

export function getBaseApi(): string {
  const raw =
    sessionCache.baseApiOverride ||
    EnvConfig.BASE_API ||
    DEFAULT_BASE_API;
  return raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

export function resolveAssetUrl(path?: string | null): string | undefined {
  const raw = (path ?? '').trim();
  if (!raw) {
    return undefined;
  }
  if (
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('file://') ||
    raw.startsWith('content://') ||
    raw.startsWith('data:')
  ) {
    return raw;
  }
  const base = getBaseApi();
  return raw.startsWith('/') ? `${base}${raw}` : `${base}/${raw}`;
}

export const APIs = {
  get baseApi() {
    return getBaseApi();
  },

  // Auth & Users
  get signUp() {
    return `${getBaseApi()}/auth/sign-up/`;
  },
  get signIn() {
    return `${getBaseApi()}/auth/sign-in/`;
  },
  get jwtLogin() {
    return `${getBaseApi()}/auth/jwt/login/`;
  },
  get jwtRefresh() {
    return `${getBaseApi()}/auth/jwt/refresh/`;
  },
  get tokenRefresh() {
    return `${getBaseApi()}/api/token/refresh/`;
  },
  get getCsrfToken() {
    return `${getBaseApi()}/auth/get-csrf-token/`;
  },
  get signOut() {
    return `${getBaseApi()}/auth/sign-out/`;
  },
  get generateMagicLink() {
    return `${getBaseApi()}/auth/magic-generate/`;
  },
  get magicValidate() {
    return `${getBaseApi()}/auth/magic-sign-in/`;
  },
  get googleAuth() {
    return `${getBaseApi()}/api/social-auth/`;
  },
  get sendForgotPassCode() {
    return `${getBaseApi()}/auth/forgot-password/`;
  },
  resetPassword(uid: string, token: string) {
    return `${getBaseApi()}/api/reset-password/${uid}/${token}/`;
  },
  get profile() {
    return `${getBaseApi()}/api/users/me/`;
  },
  get userProfile() {
    return `${getBaseApi()}/api/users/me/profile/`;
  },
  get isOnboarded() {
    return `${getBaseApi()}/api/users/me/onboard/`;
  },
  get fileUpload() {
    return `${getBaseApi()}/api/assets/v2/user-assets/`;
  },
  deleteOldUserAsset(assetId: string) {
    return `${getBaseApi()}/api/users/file-assets/${encodeURIComponent(assetId)}/`;
  },
  get generateEmailCode() {
    return `${getBaseApi()}/api/users/me/email/generate-code/`;
  },
  get verifyEmailCode() {
    return `${getBaseApi()}/api/users/me/email/`;
  },
  unsplash(query = '') {
    const trimmed = query.trim();
    return trimmed
      ? `${getBaseApi()}/api/unsplash/?query=${encodeURIComponent(trimmed)}`
      : `${getBaseApi()}/api/unsplash/`;
  },
  myActivities(perPage = 25) {
    return `${getBaseApi()}/api/users/me/activities/?per_page=${perPage}`;
  },
  get configApi() {
    return `${getBaseApi()}/api/instances/`;
  },
  get releaseNotes() {
    return `${getBaseApi()}/api/release-notes/`;
  },

  // Workspaces
  get listWorkspaceInvitation() {
    return `${getBaseApi()}/api/users/me/workspaces/invitations/`;
  },
  get joinWorkspace() {
    return `${getBaseApi()}/api/users/me/workspaces/invitations/`;
  },
  get createWorkspace() {
    return `${getBaseApi()}/api/workspaces/`;
  },
  get listWorkspaces() {
    return `${getBaseApi()}/api/users/me/workspaces/`;
  },
  workspaceSlugCheck(slug: string) {
    return `${getBaseApi()}/api/workspace-slug-check/?slug=${encodeURIComponent(slug)}`;
  },
  retrieveWorkspace(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/`;
  },
  inviteToWorkspace(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/invitations/`;
  },
  pendingInvites(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/invitations/`;
  },
  getWorkspaceMembers(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/members/`;
  },
  workspaceDepartments(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/departments/`;
  },
  inactiveWorkspaceMember(slug: string, userId: string) {
    return `${getBaseApi()}/api/users/me/workspaces/${slug}/inactive/${userId}/`;
  },
  activateWorkspaceMember(slug: string, memberId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/users/restore/${memberId}/`;
  },
  leaveWorkspace(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/members/leave/`;
  },
  retrieveUserRoleOnWorkspace(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/workspace-members/me/`;
  },
  updateMyIssuesView(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/workspace-views/`;
  },
  dashboard(slug: string, month?: number) {
    const base = `${getBaseApi()}/api/users/me/workspaces/${slug}/dashboard/`;
    return month !== undefined ? `${base}?month=${month}` : base;
  },
  homeDashboard(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/dashboard/?dashboard_type=home`;
  },
  dashboardWidgetStats(
    slug: string,
    dashboardId: string,
    params: Record<string, string | undefined>,
  ) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(
        ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
      )
      .join('&');
    return `${getBaseApi()}/api/workspaces/${slug}/dashboard/${dashboardId}/${qs ? `?${qs}` : ''}`;
  },
  activity(slug: string) {
    return `${getBaseApi()}/api/users/workspaces/${slug}/activities/`;
  },
  globalSearch(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/search/`;
  },
  notifications(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/users/notifications/`;
  },
  memberProfile(slug: string, userId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/user-profile/${userId}/`;
  },
  userStats(slug: string, userId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/user-stats/${userId}/`;
  },
  userActivity(slug: string, userId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/user-activity/${userId}/?per_page=15`;
  },
  userIssues(slug: string, userId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/user-issues/${userId}/`;
  },
  myIssues(slug: string, userId: string, orderBy: string, groupBy: string, type: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/user-issues/${userId}/?order_by=${orderBy}&group_by=${groupBy}&type=${type}`;
  },

  // Integrations
  get integrations() {
    return `${getBaseApi()}/api/integrations/`;
  },
  workspaceIntegrations(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/workspace-integrations/`;
  },
  exportIssues(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/export-issues/`;
  },
  githubIntegrations(slug: string, projectId: string, integrationId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/workspace-integrations/${integrationId}/github-repository-sync/`;
  },
  slackIntegrations(slug: string, projectId: string, integrationId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/workspace-integrations/${integrationId}/project-slack-sync/`;
  },

  // Projects
  listProjects(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/`;
  },
  listProjectDetails(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/details/`;
  },
  workspaceProjectStates(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/project-states/`;
  },
  workspaceProjectLabels(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/project-labels/`;
  },
  projectDetail(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/`;
  },
  favouriteProjects(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/user-favorites/`;
  },
  joinProject(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/join/`;
  },
  leaveProject(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/members/leave/`;
  },
  projectIdentifier(slug: string, identifier: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/project-identifiers/?name=${encodeURIComponent(identifier)}`;
  },
  projectMembers(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/members/`;
  },
  inviteToProject(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/members/add/`;
  },
  userIssueView(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/project-members/me/`;
  },
  projectViews(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/project-views/`;
  },
  issueProperties(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issue-properties/`;
  },

  // States, Labels, Estimates
  states(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/states/`;
  },
  issueLabels(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issue-labels/`;
  },
  listEstimates(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/estimates/`;
  },
  ticketTypes(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/ticket-types/`;
  },

  // Issues
  projectIssues(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issues/`;
  },
  archivedIssues(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/archived-issues/`;
  },
  issueDetails(slug: string, projectId: string, issueId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/`;
  },
  subIssues(slug: string, projectId: string, issueId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/sub-issues/`;
  },
  issueAttachments(slug: string, projectId: string, issueId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/issue-attachments/`;
  },
  issueLinks(slug: string, projectId: string, issueId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/issue-links/`;
  },
  searchIssues(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/search-issues/`;
  },

  // Cycles
  cycles(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/cycles/`;
  },
  dateCheck(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/cycles/date-check/`;
  },
  toggleFavoriteCycle(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/user-favorite-cycles/`;
  },
  cycleIssues(slug: string, projectId: string, cycleId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/cycles/${cycleId}/cycle-issues/`;
  },
  removeCycleIssue(slug: string, projectId: string, cycleId: string, issueId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/cycles/${cycleId}/cycle-issues/${issueId}/`;
  },
  transferIssues(slug: string, projectId: string, cycleId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/cycles/${cycleId}/transfer-issues/`;
  },

  // Modules
  listModules(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/modules/`;
  },
  favouriteModules(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/user-favorite-modules/`;
  },
  moduleIssues(slug: string, projectId: string, moduleId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/modules/${moduleId}/issues/`;
  },
  issueModules(slug: string, projectId: string, issueId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/modules/`;
  },
  moduleLinks(slug: string, projectId: string, moduleId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/modules/${moduleId}/module-links/`;
  },

  // Pages
  getPages(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/pages/`;
  },
  favouritePage(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/user-favorite-pages/`;
  },
  pageBlocks(slug: string, projectId: string, pageId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/pages/${pageId}/page-blocks/`;
  },
  pageBlockDetail(slug: string, projectId: string, pageId: string, blockId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/pages/${pageId}/page-blocks/${blockId}/`;
  },

  // Views
  views(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/views/`;
  },
  viewsFavourite(slug: string, projectId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/projects/${projectId}/user-favorite-views/`;
  },

  // Worklogs & Teamspaces
  worklogs(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/worklog/`;
  },
  worklogDetail(slug: string, worklogId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/worklog/${worklogId}/`;
  },
  teamspaces(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/team/`;
  },

  // Chat (Timely / Plane 0.26+)
  chatGroups(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chatgroup/`;
  },
  chatGroupDetails(slug: string, groupId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chatgroup/${groupId}/`;
  },
  chatLastMessages(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/last/messages/`;
  },
  chatMessages(slug: string, groupId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/${groupId}/messages/`;
  },
  chatAttachments(slug: string, groupId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/${groupId}/attachments/`;
  },
  chatGroupLog(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/group-log/`;
  },
  chatPin(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/pin/`;
  },
  chatPinDetail(slug: string, pinId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/pin/${pinId}/`;
  },
  chatMute(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/mute/`;
  },
  chatMuteDetail(slug: string, muteId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat/mute/${muteId}/`;
  },
  chatRequestsReceived(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/received/chat-request/`;
  },
  chatRequestsSent(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/sent/chat-request/`;
  },
  chatRequestCreate(slug: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat-request/`;
  },
  chatRequestAction(slug: string, reqId: string) {
    return `${getBaseApi()}/api/workspaces/${slug}/chat-request/${reqId}/`;
  },
  chatAssetUpload(slug: string) {
    return `${getBaseApi()}/api/assets/v2/workspaces/${slug}/`;
  },
  chatWebSocketUrl(workspaceSlug: string, token?: string | null) {
    const base = getBaseApi();
    const wsBase = base.startsWith('https://')
      ? `wss://${base.slice(8)}`
      : base.startsWith('http://')
      ? `ws://${base.slice(7)}`
      : base;
    const url = `${wsBase}/ws/chat/workspace/${workspaceSlug}/`;
    if (token && token.length > 0 && token !== 'session') {
      return `${url}?token=${encodeURIComponent(token)}`;
    }
    return url;
  },
};
