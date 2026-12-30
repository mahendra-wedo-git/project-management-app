import type { AppDispatch, RootState } from './store';
import { APIs } from '../api/endpoints';
import { apiRequest } from '../api/httpClient';
import { chatSocketService } from '../api/chatSocketService';
import { fetchConfig, fetchReleaseNotes } from './slices/configSlice';
import { bootstrapAuth, signOutUser } from './slices/authSlice';
import {
  clearProfile,
  fetchProfile,
  fetchProfileSetting,
  fetchUserActivity,
  hydrateProfileSnapshot,
  setLastWorkspaceIdLocal,
  switchProfileActivityWorkspace,
  updateProfile,
} from './slices/profileSlice';
import {
  clearWorkspaceState,
  fetchDashboard,
  fetchIssuesClosedByMonth,
  fetchUserRole,
  fetchWorkspaceIntegrations,
  fetchWorkspaceInvitations,
  fetchWorkspaceMembers,
  fetchWorkspaces,
  hydrateWorkspaceSnapshot,
  selectWorkspaceLocal,
} from './slices/workspaceSlice';
import {
  clearProjectsState,
  fetchProjects,
  hydrateProjectsSnapshot,
  switchProjectsWorkspace,
} from './slices/projectsSlice';
import {
  clearIssuesState,
  fetchMyIssues,
  hydrateMyIssuesSnapshot,
  switchMyIssuesWorkspace,
} from './slices/issuesSlice';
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
import { HttpMethod, ToastType } from '../types/enums';
import type { WorkspaceModel } from '../types/models';
import { sessionCache } from '../utils/storage';
import {
  clearPrefetchedImages,
  prefetchProfileImages,
} from '../utils/imagePrefetch';
import { clearSnapshot, loadSnapshot } from '../utils/swrCache';

function kickoffWorkspaceBackgroundSync(
  dispatch: AppDispatch,
  getState: () => RootState,
  slug: string,
  userId: string,
): void {
  const selectedMonth = getState().workspace.selectedMonth;
  dispatch(fetchUserRole(slug));
  dispatch(fetchWorkspaceMembers(slug));
  dispatch(fetchWorkspaceIntegrations(slug));
  dispatch(fetchDashboard({ slug }));
  dispatch(fetchIssuesClosedByMonth({ slug, month: selectedMonth }));
  if (userId) {
    dispatch(fetchUserActivity({ slug, userId }));
    dispatch(fetchMyIssues({ slug, userId, tab: 'assigned' }));
  }
  dispatch(fetchProjects({ slug }));
  dispatch(fetchAllNotifications(slug));
  dispatch(fetchReleaseNotes());
}

/**
 * Switches the active workspace across all Redux slices, persists
 * `last_workspace_id` on both `/api/users/me/` and `/api/users/me/profile/`
 * (matching timely-fronted), and refreshes data for the target workspace.
 */
export function switchActiveWorkspace(ws: WorkspaceModel) {
  return (dispatch: AppDispatch, getState: () => RootState): void => {
    if (!ws?.id || !ws?.slug) {
      return;
    }
    const state = getState();
    const userId = state.profile.userProfile.id;
    const selectedMonth = state.workspace.selectedMonth;

    dispatch(selectWorkspaceLocal(ws));
    dispatch(setLastWorkspaceIdLocal(ws.id));
    dispatch(switchProjectsWorkspace(ws.slug));
    dispatch(switchMyIssuesWorkspace(ws.slug));
    dispatch(switchProfileActivityWorkspace(ws.slug));
    dispatch(clearCyclesState());
    dispatch(clearModulesState());
    dispatch(clearChatState());

    dispatch(updateProfile({ last_workspace_id: ws.id }));
    apiRequest({
      url: APIs.userProfile,
      method: HttpMethod.patch,
      hasAuth: true,
      data: { last_workspace_id: ws.id },
    }).catch(() => {});

    dispatch(fetchUserRole(ws.slug));
    dispatch(fetchWorkspaceMembers(ws.slug));
    dispatch(fetchWorkspaceIntegrations(ws.slug));
    dispatch(fetchDashboard({ slug: ws.slug }));
    dispatch(fetchIssuesClosedByMonth({ slug: ws.slug, month: selectedMonth }));
    dispatch(fetchProjects({ slug: ws.slug }));
    if (userId) {
      dispatch(fetchUserActivity({ slug: ws.slug, userId }));
      dispatch(fetchMyIssues({ slug: ws.slug, userId }));
    }
    dispatch(fetchAllNotifications(ws.slug));
  };
}

/**
 * Hydrates Redux from the last persisted AsyncStorage snapshot so cold starts
 * render real data immediately while fresh network requests revalidate silently.
 * Returns true if an onboarded workspace session was restored.
 */
async function tryHydrateSnapshot(
  dispatch: AppDispatch,
  expectedUserId?: string | null,
): Promise<{
  hydrated: boolean;
  slug: string;
  userId: string;
  isOnboarded: boolean;
}> {
  const snapshot = await loadSnapshot(expectedUserId);
  if (!snapshot) {
    return { hydrated: false, slug: '', userId: '', isOnboarded: false };
  }

  const selectedSlug = snapshot.selectedWorkspace?.slug ?? '';
  dispatch(
    hydrateWorkspaceSnapshot({
      workspaces: snapshot.workspaces ?? [],
      selectedWorkspace: snapshot.selectedWorkspace ?? null,
      role: snapshot.role,
      rawRole: snapshot.rawRole,
      byWorkspace: snapshot.byWorkspace ?? {},
    }),
  );
  dispatch(
    hydrateProfileSnapshot({
      profile: snapshot.profile ?? null,
      selectedSlug,
      byWorkspace: snapshot.byWorkspace ?? {},
    }),
  );
  dispatch(
    hydrateProjectsSnapshot({
      selectedSlug,
      byWorkspace: snapshot.byWorkspace ?? {},
    }),
  );
  dispatch(
    hydrateMyIssuesSnapshot({
      selectedSlug,
      byWorkspace: snapshot.byWorkspace ?? {},
    }),
  );

  const userId = snapshot.profile?.id ?? snapshot.userId;
  const isOnboarded = Boolean(snapshot.profile?.is_onboarded);
  if (snapshot.profile) {
    // Warm avatar & cover cache immediately from the hydrated snapshot
    prefetchProfileImages(snapshot.profile);
  }
  return {
    hydrated: Boolean(userId && isOnboarded && selectedSlug),
    slug: selectedSlug,
    userId,
    isOnboarded,
  };
}

export async function resolveAppDependencies(
  dispatch: AppDispatch,
  getState: () => RootState,
): Promise<{ usedSnapshot: boolean }> {
  // Parallelize theme, config, and local auth check
  const [, , isAuthed] = await Promise.all([
    dispatch(loadStoredTheme()),
    dispatch(fetchConfig()),
    dispatch(bootstrapAuth()).unwrap(),
  ]);
  if (!isAuthed) {
    return { usedSnapshot: false };
  }

  // Try instant snapshot hydration for returning onboarded users
  const hydratedInfo = await tryHydrateSnapshot(dispatch, sessionCache.userId);
  if (hydratedInfo.hydrated) {
    const webUrl = getState().config.data.webUrl;
    const lastId = getState().profile.userProfile.last_workspace_id;
    // Revalidate everything in the background without blocking navigation to HomeTabs
    dispatch(fetchProfile());
    dispatch(fetchProfileSetting());
    dispatch(fetchWorkspaceInvitations());
    dispatch(fetchWorkspaces({ lastWorkspaceId: lastId, webUrl }));
    kickoffWorkspaceBackgroundSync(
      dispatch,
      getState,
      hydratedInfo.slug,
      hydratedInfo.userId,
    );
    return { usedSnapshot: true };
  }

  // Cold path (first login / cleared cache): parallelize independent calls
  const profileRes = await dispatch(fetchProfile());
  if (fetchProfile.rejected.match(profileRes)) {
    dispatch(
      showToast({
        message:
          'Something went wrong while fetching your data, Please try again.',
        type: ToastType.failure,
      }),
    );
    return { usedSnapshot: false };
  }

  const profile = profileRes.payload;
  // Invitations don't block Home rendering
  dispatch(fetchWorkspaceInvitations());

  const webUrl = getState().config.data.webUrl;
  const [settingRes, initialWsRes] = await Promise.all([
    dispatch(fetchProfileSetting()),
    dispatch(
      fetchWorkspaces({ lastWorkspaceId: profile.last_workspace_id, webUrl }),
    ),
  ]);

  const lastWorkspaceId = fetchProfileSetting.fulfilled.match(settingRes)
    ? settingRes.payload.workspace.last_workspace_id
    : profile.last_workspace_id;

  let wsAction = initialWsRes;
  if (
    lastWorkspaceId &&
    lastWorkspaceId !== profile.last_workspace_id &&
    (!fetchWorkspaces.fulfilled.match(initialWsRes) ||
      initialWsRes.payload.selected.id !== lastWorkspaceId)
  ) {
    wsAction = await dispatch(fetchWorkspaces({ lastWorkspaceId, webUrl }));
  }

  if (!fetchWorkspaces.fulfilled.match(wsAction)) {
    return { usedSnapshot: false };
  }

  const { workspaces, selected } = wsAction.payload;
  if (!workspaces.length || !selected.slug) {
    return { usedSnapshot: false };
  }

  const slug = selected.slug;
  if (!profile.is_onboarded) {
    dispatch(fetchUserRole(slug));
    dispatch(fetchWorkspaceMembers(slug));
    return { usedSnapshot: false };
  }

  kickoffWorkspaceBackgroundSync(dispatch, getState, slug, profile.id);
  return { usedSnapshot: false };
}

export async function clearAllAppState(
  dispatch: AppDispatch,
  options?: { skipSignOut?: boolean; skipRemoteSignOut?: boolean },
): Promise<void> {
  chatSocketService.disconnect();
  clearPrefetchedImages();
  await clearSnapshot();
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
