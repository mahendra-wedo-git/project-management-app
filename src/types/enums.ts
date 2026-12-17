export enum StateEnum {
  error = 'error',
  success = 'success',
  failed = 'failed',
  loading = 'loading',
  empty = 'empty',
  incomplete = 'incomplete',
  pending = 'pending',
  restricted = 'restricted',
  idle = 'idle',
}

export enum PageFilters {
  all = 'all',
  recent = 'recent',
  favourites = 'favourites',
  createdByMe = 'createdByMe',
  createdByOthers = 'createdByOthers',
}

export enum HttpMethod {
  get = 'GET',
  post = 'POST',
  put = 'PUT',
  patch = 'PATCH',
  delete = 'DELETE',
}

export enum ProjectView {
  kanban = 'kanban',
  list = 'list',
  calendar = 'calendar',
  spreadsheet = 'spreadsheet',
}

export enum GroupBY {
  state = 'state',
  priority = 'priority',
  labels = 'labels',
  assignees = 'assignees',
  createdBY = 'createdBY',
  project = 'project',
  none = 'none',
  stateGroups = 'stateGroups',
}

export enum OrderBY {
  manual = 'manual',
  lastCreated = 'lastCreated',
  lastUpdated = 'lastUpdated',
  priority = 'priority',
  startDate = 'startDate',
}

export enum IssueType {
  all = 'all',
  activeIssues = 'activeIssues',
  backlogIssues = 'backlogIssues',
}

export enum CRUD {
  create = 'create',
  read = 'read',
  update = 'update',
  delete = 'delete',
}

export enum IssueCategory {
  issues = 'issues',
  cycleIssues = 'cycleIssues',
  moduleIssues = 'moduleIssues',
  myIssues = 'myIssues',
  views = 'views',
  archivedIssues = 'archivedIssues',
}

export enum IssueDetailCategory {
  parent = 'parent',
  blocked = 'blocked',
  blocking = 'blocking',
  subIssue = 'subIssue',
  addCycleIssue = 'addCycleIssue',
  addModuleIssue = 'addModuleIssue',
}

export enum PreviousScreen {
  projectDetail = 'projectDetail',
  myIssues = 'myIssues',
  cycleDetail = 'cycleDetail',
  moduleDetail = 'moduleDetail',
  views = 'views',
  notification = 'notification',
  globalSearch = 'globalSearch',
  userProfile = 'userProfile',
}

export enum Role {
  admin = 'admin',
  member = 'member',
  viewer = 'viewer',
  guest = 'guest',
  none = 'none',
}

export enum ThemeModeOption {
  light = 'light',
  dark = 'dark',
  lightHighContrast = 'lightHighContrast',
  darkHighContrast = 'darkHighContrast',
  custom = 'custom',
  systemPreferences = 'systemPreferences',
}

export enum ToastType {
  default = 'default',
  success = 'success',
  failure = 'failure',
  warning = 'warning',
}

export type TextVariant =
  | 'H1'
  | 'H2'
  | 'H3'
  | 'H4'
  | 'H5'
  | 'H6'
  | 'Large'
  | 'Medium'
  | 'Small'
  | 'XSmall'
  | 'overline';

export type FontWeightName =
  | 'Regular'
  | 'Medium'
  | 'Semibold'
  | 'Bold'
  | 'ExtraBold';
