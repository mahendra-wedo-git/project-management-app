import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import chatReducer from './slices/chatSlice';
import configReducer from './slices/configSlice';
import cyclesReducer from './slices/cyclesSlice';
import issuesReducer from './slices/issuesSlice';
import modulesReducer from './slices/modulesSlice';
import notificationsReducer from './slices/notificationsSlice';
import pagesReducer from './slices/pagesSlice';
import profileReducer from './slices/profileSlice';
import projectsReducer from './slices/projectsSlice';
import themeReducer from './slices/themeSlice';
import uiReducer from './slices/uiSlice';
import viewsReducer from './slices/viewsSlice';
import worklogReducer from './slices/worklogSlice';
import workspaceReducer from './slices/workspaceSlice';
import { scheduleSnapshotSave } from '../utils/swrCache';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    config: configReducer,
    theme: themeReducer,
    auth: authReducer,
    profile: profileReducer,
    workspace: workspaceReducer,
    projects: projectsReducer,
    issues: issuesReducer,
    cycles: cyclesReducer,
    modules: modulesReducer,
    pages: pagesReducer,
    views: viewsReducer,
    worklog: worklogReducer,
    notifications: notificationsReducer,
    chat: chatReducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Lightweight debounced AsyncStorage snapshot persistence for instant cold starts
let prevProfileRef = store.getState().profile.userProfile;
let prevActivityRef = store.getState().profile.userActivityByWorkspace;
let prevWorkspaceRef = store.getState().workspace.selectedWorkspace;
let prevWorkspacesRef = store.getState().workspace.workspaces;
let prevDashboardCacheRef = store.getState().workspace.dashboardCacheBySlug;
let prevClosedCacheRef = store.getState().workspace.issuesClosedCacheBySlug;
let prevDashIdsRef = store.getState().workspace.homeDashboardIdsBySlug;
let prevProjectsCacheRef = store.getState().projects.projectsCacheBySlug;
let prevMyIssuesCacheRef = store.getState().issues.myIssuesCacheByWorkspace;
let prevAuthRef = store.getState().auth.isAuthenticated;

store.subscribe(() => {
  const s = store.getState();
  if (!s.auth.isAuthenticated) {
    prevAuthRef = false;
    return;
  }
  const changed =
    s.auth.isAuthenticated !== prevAuthRef ||
    s.profile.userProfile !== prevProfileRef ||
    s.profile.userActivityByWorkspace !== prevActivityRef ||
    s.workspace.selectedWorkspace !== prevWorkspaceRef ||
    s.workspace.workspaces !== prevWorkspacesRef ||
    s.workspace.dashboardCacheBySlug !== prevDashboardCacheRef ||
    s.workspace.issuesClosedCacheBySlug !== prevClosedCacheRef ||
    s.workspace.homeDashboardIdsBySlug !== prevDashIdsRef ||
    s.projects.projectsCacheBySlug !== prevProjectsCacheRef ||
    s.issues.myIssuesCacheByWorkspace !== prevMyIssuesCacheRef;

  if (!changed) {
    return;
  }

  prevAuthRef = s.auth.isAuthenticated;
  prevProfileRef = s.profile.userProfile;
  prevActivityRef = s.profile.userActivityByWorkspace;
  prevWorkspaceRef = s.workspace.selectedWorkspace;
  prevWorkspacesRef = s.workspace.workspaces;
  prevDashboardCacheRef = s.workspace.dashboardCacheBySlug;
  prevClosedCacheRef = s.workspace.issuesClosedCacheBySlug;
  prevDashIdsRef = s.workspace.homeDashboardIdsBySlug;
  prevProjectsCacheRef = s.projects.projectsCacheBySlug;
  prevMyIssuesCacheRef = s.issues.myIssuesCacheByWorkspace;

  scheduleSnapshotSave(store.getState);
});
