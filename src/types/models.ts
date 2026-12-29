import type { GroupBY, IssueType, OrderBY, ProjectView } from './enums';

export interface CustomThemeColors {
  theme?: string;
  primary: string;
  background: string;
  text: string;
  sidebarBackground: string;
  sidebarText: string;
}

export interface ConfigsModel {
  googleClientId: string | null;
  googleServerClientId: string | null;
  googleIosClientId: string | null;
  reversedGoogleIosClientId: string | null;
  posthogApiKey: string;
  posthogHost: string;
  magicLogin: boolean;
  emailPasswordLogin: boolean;
  hasUnsplashConfigured: boolean;
  hasOpenaiConfigured: boolean;
  fileSizeLimit: number;
  isSmtpConfigured: boolean;
  appBaseUrl: string | null;
  webUrl: string;
  sentryDsn: string | null;
}

export interface OnboardingSteps {
  profile_complete?: boolean;
  workspace_create?: boolean;
  workspace_invite?: boolean;
  workspace_join?: boolean;
  [key: string]: boolean | undefined;
}

export interface UserProfile {
  id: string;
  last_login?: string | null;
  username?: string | null;
  display_name: string;
  mobile_number?: string | null;
  email: string;
  first_name: string;
  last_name: string;
  avatar: string;
  date_joined?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  is_onboarded: boolean;
  user_timezone: string;
  last_workspace_id?: string | null;
  role?: string | null;
  is_bot?: boolean;
  theme?: Record<string, any> | null;
  onboarding_step?: OnboardingSteps | null;
  workspace?: Record<string, any> | null;
  [key: string]: any;
}

export interface UserSettingWorkspace {
  last_workspace_id: string;
  last_workspace_slug: string;
  fallback_workspace_id: string;
  fallback_workspace_slug: string;
  invites: number;
}

export interface UserSettingModel {
  id: string;
  email: string;
  workspace: UserSettingWorkspace;
}

export interface WorkspaceModel {
  id: string;
  name: string;
  slug: string;
  organization_size: string;
  logo: string;
  url: string;
  role?: number;
  total_members?: number;
  department_name?: string | null;
  [key: string]: any;
}

export interface MemberUser {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string;
  email: string;
  avatar: string;
  avatar_url?: string | null;
  is_bot?: boolean;
}

export interface WorkspaceMember {
  id?: string;
  member: MemberUser;
  role: number;
  [key: string]: any;
}

export interface ProjectModel {
  id: string;
  name: string;
  identifier: string;
  description?: string;
  description_html?: string;
  network?: number;
  cover_image?: string | null;
  emoji?: string | null;
  icon_prop?: { name?: string; color?: string } | null;
  logo_props?: Record<string, any> | null;
  is_favorite?: boolean;
  is_member?: boolean;
  archive_in?: number;
  close_in?: number;
  module_view?: boolean;
  cycle_view?: boolean;
  issue_views_view?: boolean;
  page_view?: boolean;
  inbox_view?: boolean;
  estimate?: string | null;
  default_assignee?: any;
  project_lead?: any;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

export interface StateItem {
  id: string;
  name: string;
  group: string;
  color: string;
  description?: string;
  sequence?: number;
  default?: boolean;
  [key: string]: any;
}

export interface LabelItem {
  id: string;
  name: string;
  color: string;
  description?: string;
  parent?: string | null;
  [key: string]: any;
}

export interface EstimatePoint {
  id?: string;
  key: number;
  value: string;
  description?: string;
}

export interface EstimateItem {
  id: string;
  name: string;
  description?: string;
  type?: string;
  points: EstimatePoint[];
  [key: string]: any;
}

export interface TicketTypeItem {
  id: string;
  name: string;
  description?: string;
  is_default?: boolean;
  is_active?: boolean;
  is_required?: boolean;
  logo_props?: Record<string, any> | null;
  [key: string]: any;
}

export interface IssueItem {
  id: string;
  name: string;
  sequence_id: number;
  description_html?: string;
  description_stripped?: string;
  priority: string;
  state: string;
  state_id?: string;
  state_detail?: StateItem;
  assignees: string[];
  assignee_ids?: string[];
  assignee_details?: MemberUser[];
  labels: string[];
  label_ids?: string[];
  label_details?: LabelItem[];
  project: string;
  project_id?: string;
  project_detail?: {
    id: string;
    name: string;
    identifier: string;
  };
  workspace_detail?: {
    id: string;
    slug: string;
  };
  start_date?: string | null;
  target_date?: string | null;
  estimate_point?: string | number | null;
  ticket_type_id?: string | null;
  type_id?: string | null;
  cycle_id?: string | null;
  module_ids?: string[];
  parent?: string | null;
  parent_id?: string | null;
  parent_detail?: Partial<IssueItem> | null;
  issue_attachments?: any[];
  sub_issues_count?: number;
  link_count?: number;
  attachment_count?: number;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
  archived_at?: string | null;
  sort_order?: number;
  [key: string]: any;
}

export interface DisplayProperties {
  assignee: boolean;
  dueDate: boolean;
  id: boolean;
  label: boolean;
  state: boolean;
  estimate: boolean;
  subIsseCount: boolean;
  linkCount: boolean;
  attachmentCount: boolean;
  priority: boolean;
  createdOn: boolean;
  updatedOn: boolean;
  startDate: boolean;
}

export interface IssueFilters {
  assignees: string[];
  created_by: string[];
  labels: string[];
  priority: string[];
  state: string[];
  target_date: string[];
  start_date: string[];
  state_group: string[];
  subscriber: string[];
}

export interface IssueViewConfig {
  projectView: ProjectView;
  groupBY: GroupBY;
  orderBY: OrderBY;
  issueType: IssueType;
  showSubIssues: boolean;
  showEmptyGroups: boolean;
  displayProperties: DisplayProperties;
  filters: IssueFilters;
}

export interface CycleItem {
  id: string;
  name: string;
  description?: string;
  start_date?: string | null;
  end_date?: string | null;
  is_favorite?: boolean;
  total_issues?: number;
  completed_issues?: number;
  started_issues?: number;
  unstarted_issues?: number;
  backlog_issues?: number;
  cancelled_issues?: number;
  assignees?: MemberUser[];
  owned_by?: MemberUser;
  [key: string]: any;
}

export interface ModuleItem {
  id: string;
  name: string;
  description?: string;
  status?: string;
  start_date?: string | null;
  target_date?: string | null;
  is_favorite?: boolean;
  total_issues?: number;
  completed_issues?: number;
  started_issues?: number;
  unstarted_issues?: number;
  backlog_issues?: number;
  cancelled_issues?: number;
  lead_detail?: MemberUser | null;
  members_detail?: MemberUser[];
  [key: string]: any;
}

export interface PageItem {
  id: string;
  name: string;
  access?: number;
  is_favorite?: boolean;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
  color?: string;
  description_html?: string;
  [key: string]: any;
}

export interface PageBlockItem {
  id: string;
  name: string;
  description_html?: string;
  description_stripped?: string;
  completed_at?: string | null;
  issue?: string | null;
  issue_detail?: IssueItem | null;
  sort_order?: number;
  [key: string]: any;
}

export interface ViewItem {
  id: string;
  name: string;
  description?: string;
  is_favorite?: boolean;
  query_data?: Record<string, any>;
  filters?: Record<string, any>;
  display_filters?: Record<string, any>;
  display_properties?: Record<string, any>;
  [key: string]: any;
}

export interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  read_at?: string | null;
  archived_at?: string | null;
  snoozed_till?: string | null;
  created_at?: string;
  data?: Record<string, any>;
  triggered_by_details?: MemberUser | null;
  entity_identifier?: string;
  entity_name?: string;
  project?: string;
  [key: string]: any;
}

export interface ChatGroupReadStatus {
  user: string;
  lastReadMessage?: string | null;
  updatedAt?: string | null;
}

export interface ChatGroup {
  id: string;
  name?: string | null;
  groupName?: string | null;
  groupAvatar?: string | null;
  isPrivate: boolean;
  members: string[];
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  isPinned: boolean;
  pinId?: string | null;
  isMuted: boolean;
  muteId?: string | null;
  workspace?: string | null;
  isIntegration: boolean;
  integrationType?: string | null;
  readStatus?: ChatGroupReadStatus[];
}

export interface ChatReaction {
  id: string;
  emoji: string;
  user: string;
  message?: string | null;
  group?: string | null;
  createdAt?: string | null;
}

export interface GroupAttachment {
  id: string;
  asset?: string | null;
  assetUrl?: string | null;
  localUri?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  sender?: string | null;
  createdAt?: string | null;
  messageId?: string | null;
}

export interface ChatMessageLite {
  id: string;
  sender: string;
  content: string;
  attachments: GroupAttachment[];
  createdAt?: string | null;
  isDeleted: boolean;
}

export interface MessageReadStatus {
  id: string;
  user: string;
  message?: string | null;
  isRead: boolean;
  readAt?: string | null;
}

export interface ChatMessage {
  id: string;
  group: string;
  sender: string;
  content: string;
  attachments: GroupAttachment[];
  replyTo?: ChatMessageLite | null;
  replyToId?: string | null;
  isForwarded: boolean;
  forwardedFrom?: ChatMessageLite | null;
  forwardedFromId?: string | null;
  isEdited: boolean;
  isDeleted: boolean;
  isPinned: boolean;
  reactions: ChatReaction[];
  readStatus: MessageReadStatus[];
  createdAt?: string | null;
  updatedAt?: string | null;
  clientMessageId?: string | null;
  isOptimistic: boolean;
}

export interface LastMessageItem {
  groupId: string;
  isLastActive: boolean;
  lastMessage?: ChatMessage | null;
  unreadCount: number;
}

export interface ChatGroupLog {
  id: string;
  group: string;
  actor?: string | null;
  targetUser?: string | null;
  action?: string | null;
  description?: string | null;
  createdAt?: string | null;
}

export interface ChatRequest {
  id: string;
  sender: string;
  receiver: string;
  status: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface GlobalSearchResults {
  workspace: Array<{ id: string; name: string; slug: string }>;
  project: Array<{ id: string; name: string; identifier: string; workspace__slug: string }>;
  issue: Array<{
    id: string;
    name: string;
    sequence_id: number;
    project__identifier: string;
    project_id: string;
    workspace__slug: string;
  }>;
  cycle: Array<{
    id: string;
    name: string;
    project_id: string;
    project__identifier: string;
    workspace__slug: string;
  }>;
  module: Array<{
    id: string;
    name: string;
    project_id: string;
    project__identifier: string;
    workspace__slug: string;
  }>;
  issue_view: Array<{
    id: string;
    name: string;
    project_id: string;
    project__identifier: string;
    workspace__slug: string;
  }>;
  page: Array<{
    id: string;
    name: string;
    project_id: string;
    project__identifier: string;
    workspace__slug: string;
  }>;
}

export interface UserStatsModel {
  state_distribution: Array<Record<string, any>>;
  priority_distribution: Array<Record<string, any>>;
  created_issues: number;
  assigned_issues: number;
  completed_issues: number;
  pending_issues: number;
  subscribed_issues: number;
  present_cycles: Array<Record<string, any>>;
  upcoming_cycles: Array<Record<string, any>>;
}

export interface WorklogUser {
  id: string;
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
  avatar_url?: string | null;
  is_bot?: boolean;
  display_name?: string;
}

export interface WorklogProjectDetails {
  id: string;
  name: string;
  logo_props?: Record<string, any> | null;
}

export interface WorklogItem {
  id: string;
  project?: string | null;
  project_details?: WorklogProjectDetails | null;
  project_name?: string | null;
  issue?: string | null;
  issue_name?: string | null;
  issue_identifier?: string | null;
  issue_project_id?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  date?: string | null;
  description?: string | null;
  title?: string | null;
  created_at?: string;
  updated_at?: string;
  is_approved?: boolean;
  key?: boolean;
  estimate?: boolean;
  user?: WorklogUser | null;
  user_name?: string | null;
  on_leave?: boolean;
  hours?: number;
  minutes?: number;
  created_by?: string | null;
  updated_by?: string | null;
  worklog_type?: string | null;
  workspace?: string | null;
  is_draft?: boolean;
  total_hours?: string | number | null;
  identifier?: number;
  [key: string]: any;
}

export type WorklogSpreadsheetProperty =
  | 'worklog_type'
  | 'project'
  | 'issue'
  | 'total_hours'
  | 'date'
  | 'created_at'
  | 'updated_at'
  | 'user';

export type WorklogDisplayProperties = Partial<
  Record<WorklogSpreadsheetProperty, boolean>
>;

export type WorklogLayoutType = 'list' | 'spreadsheet';

export type WorklogTimeDisplayMode =
  | 'auto'
  | 'hours'
  | 'days'
  | 'weeks'
  | 'months';

export interface WorklogFiltersState {
  project: string[];
  user: string[];
  teams: string[];
  worklog_type: string[];
  start_date: string;
  end_date: string;
}

export interface WorklogGetResponse {
  total_count?: number;
  grouped_by?: string;
  sub_grouped_by?: string;
  next_cursor?: string;
  prev_cursor?: string;
  next_page_results?: boolean;
  prev_page_results?: boolean;
  count?: number;
  total_pages?: number;
  total_results?: number;
  extra_stats?: any;
  results: WorklogItem[];
  total_worked_hours?: {
    total_hours: number;
  };
}

export interface TicketWorklogFilters {
  types: string[];
  sub_tickets: string[];
}

export interface TeamspaceItem {
  id: string;
  name: string;
  description?: string | null;
  logo_props?: Record<string, any> | null;
  [key: string]: any;
}
