import { navigationRef } from '../navigation/navigationRef';
import { initializeChatWorkspace } from '../store/slices/chatSlice';
import { selectWorkspaceLocal } from '../store/slices/workspaceSlice';
import { store } from '../store/store';

export interface ChatNotificationTarget {
  groupId: string;
  workspaceSlug?: string;
}

let pendingChatTarget: ChatNotificationTarget | null = null;

export function extractChatTargetFromNotificationData(
  data?: Record<string, any> | null,
): ChatNotificationTarget | null {
  if (!data || typeof data !== 'object') return null;

  const rawType = String(data.type ?? '').toLowerCase();
  const groupId = String(
    data.groupId ??
      data.group_id ??
      data.chatId ??
      data.chat_id ??
      data.group ??
      '',
  ).trim();

  if (!groupId) return null;
  if (rawType && rawType !== 'chat' && rawType !== 'message') {
    return null;
  }

  const workspaceSlug = String(
    data.workspaceSlug ?? data.workspace_slug ?? data.workspace ?? '',
  ).trim();

  return {
    groupId,
    workspaceSlug: workspaceSlug || undefined,
  };
}

export function consumePendingChatNotification(): ChatNotificationTarget | null {
  const current = pendingChatTarget;
  pendingChatTarget = null;
  return current;
}

export function queueOrNavigateNotificationTarget(
  data?: Record<string, any> | null,
): boolean {
  const target = extractChatTargetFromNotificationData(data);
  if (!target) return false;

  const state = store.getState();
  const currentRoute = navigationRef.isReady()
    ? navigationRef.getCurrentRoute()
    : null;

  if (
    !navigationRef.isReady() ||
    !state.auth.isAuthenticated ||
    !currentRoute ||
    currentRoute.name === 'Splash'
  ) {
    pendingChatTarget = target;
    return false;
  }

  pendingChatTarget = null;

  // Switch active workspace if notification came from another workspace
  if (
    target.workspaceSlug &&
    target.workspaceSlug !== state.workspace.selectedWorkspace?.slug
  ) {
    const matched = state.workspace.workspaces.find(
      w => w.slug === target.workspaceSlug,
    );
    if (matched) {
      store.dispatch(selectWorkspaceLocal(matched));
      store.dispatch(initializeChatWorkspace({ slug: matched.slug }));
    }
  }

  if (
    currentRoute.name === 'ChatDetail' &&
    (currentRoute.params as { groupId?: string } | undefined)?.groupId ===
      target.groupId
  ) {
    return true;
  }

  navigationRef.navigate('ChatDetail', { groupId: target.groupId });
  return true;
}
