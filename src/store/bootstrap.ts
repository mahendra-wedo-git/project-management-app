import type { AppDispatch, RootState } from './store';
import { chatSocketService } from '../api/chatSocketService';
import { fetchConfig, fetchReleaseNotes } from './slices/configSlice';
import { bootstrapAuth, signOutUser } from './slices/authSlice';
import {
  clearProfile,
  fetchProfile,
  fetchProfileSetting,
} from './slices/profileSlice';
import {
  clearWorkspaceState,
  fetchDashboard,
  fetchUserRole,
  fetchWorkspaceIntegrations,
  fetchWorkspaceInvitations,
  fetchWorkspaceMembers,
  fetchWorkspaces,
} from './slices/workspaceSlice';
import { clearProjectsState, fetchProjects } from './slices/projectsSlice';
import { clearIssuesState, fetchMyIssues } from './slices/issuesSlice';
import { clearCyclesState } from './slices/cyclesSlice';
import { clearModulesState } from './slices/modulesSlice';
import { clearPagesState } from './slices/pagesSlice';
import { clearViewsState } from './slices/viewsSlice';
import { clearWorklogState } from './slices/worklogSlice';
import {
  clearNotificationsState,
  fetchAllNotifications,
} from './slices/notificationsSlice';
import { clearChatState } from './slices/chatSlice';
import { loadStoredTheme } from './slices/themeSlice';
import { resetUi, showToast } from './slices/uiSlice';
import { ToastType } from '../types/enums';

export async function resolveAppDependencies(
  dispatch: AppDispatch,
  getState: () => RootState,
): Promise<void> {
  await dispatch(loadStoredTheme());
  await dispatch(fetchConfig());
  const isAuthed = await dispatch(bootstrapAuth()).unwrap();
  if (!isAuthed) {
    return;
  }

  const profileRes = await dispatch(fetchProfile());
  if (fetchProfile.rejected.match(profileRes)) {
    dispatch(
      showToast({
        message:
          'Something went wrong while fetching your data, Please try again.',
        type: ToastType.failure,
      }),
    );
    return;
  }

  const profile = profileRes.payload;
  await dispatch(fetchWorkspaceInvitations());
  if (!profile.is_onboarded) {
    // Still check if user already has workspaces
    const settingRes = await dispatch(fetchProfileSetting());
    const lastId = fetchProfileSetting.fulfilled.match(settingRes)
      ? settingRes.payload.workspace.last_workspace_id
      : profile.last_workspace_id;
    const webUrl = getState().config.data.webUrl;
    const wsRes = await dispatch(
      fetchWorkspaces({ lastWorkspaceId: lastId, webUrl }),
    );
    if (
      fetchWorkspaces.fulfilled.match(wsRes) &&
      wsRes.payload.workspaces.length > 0 &&
      wsRes.payload.selected.slug
    ) {
      await dispatch(fetchUserRole(wsRes.payload.selected.slug));
      dispatch(fetchWorkspaceMembers(wsRes.payload.selected.slug));
    }
    return;
  }

  const settingRes = await dispatch(fetchProfileSetting());
  const lastWorkspaceId = fetchProfileSetting.fulfilled.match(settingRes)
    ? settingRes.payload.workspace.last_workspace_id
    : profile.last_workspace_id;
  const webUrl = getState().config.data.webUrl;

  const wsAction = await dispatch(
    fetchWorkspaces({ lastWorkspaceId, webUrl }),
  );
  if (!fetchWorkspaces.fulfilled.match(wsAction)) {
    return;
  }

  const { workspaces, selected } = wsAction.payload;
  if (!workspaces.length || !selected.slug) {
    return;
  }

  const slug = selected.slug;
  await dispatch(fetchUserRole(slug));
  dispatch(fetchWorkspaceMembers(slug));
  dispatch(fetchWorkspaceIntegrations(slug));
  dispatch(fetchDashboard({ slug }));
  dispatch(fetchProjects({ slug }));
  dispatch(fetchMyIssues({ slug, userId: profile.id, tab: 'assigned' }));
  dispatch(fetchAllNotifications(slug));
  dispatch(fetchReleaseNotes());
}

export async function clearAllAppState(
  dispatch: AppDispatch,
  options?: { skipSignOut?: boolean; skipRemoteSignOut?: boolean },
): Promise<void> {
  chatSocketService.disconnect();
  dispatch(clearChatState());
  dispatch(clearIssuesState());
  dispatch(clearCyclesState());
  dispatch(clearModulesState());
  dispatch(clearPagesState());
  dispatch(clearViewsState());
  dispatch(clearWorklogState());
  dispatch(clearNotificationsState());
  dispatch(clearProjectsState());
  dispatch(clearWorkspaceState());
  dispatch(clearProfile());
  dispatch(resetUi());
  if (!options?.skipSignOut) {
    await dispatch(
      signOutUser(
        options?.skipRemoteSignOut ? { skipRemote: true } : undefined,
      ),
    );
  }
}
