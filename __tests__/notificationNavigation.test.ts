import {
  consumePendingChatNotification,
  extractChatTargetFromNotificationData,
  queueOrNavigateNotificationTarget,
} from '../src/utils/notificationNavigation';
import { navigationRef } from '../src/navigation/navigationRef';
import { store } from '../src/store/store';

describe('notificationNavigation', () => {
  afterEach(() => {
    consumePendingChatNotification();
    jest.restoreAllMocks();
  });

  it('extracts chat groupId and workspaceSlug from notification payloads', () => {
    expect(
      extractChatTargetFromNotificationData({
        type: 'chat',
        groupId: 'grp-123',
        workspaceSlug: 'wedo',
      }),
    ).toEqual({ groupId: 'grp-123', workspaceSlug: 'wedo' });

    expect(
      extractChatTargetFromNotificationData({
        group_id: 'grp-456',
      }),
    ).toEqual({ groupId: 'grp-456', workspaceSlug: undefined });

    expect(
      extractChatTargetFromNotificationData({
        type: 'issue',
        groupId: 'grp-789',
      }),
    ).toBeNull();
  });

  it('queues notification target when navigation is not ready and consumes it cleanly', () => {
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(false);

    const navigated = queueOrNavigateNotificationTarget({
      type: 'chat',
      groupId: 'grp-cold-1',
      workspaceSlug: 'wedo',
    });

    expect(navigated).toBe(false);
    expect(consumePendingChatNotification()).toEqual({
      groupId: 'grp-cold-1',
      workspaceSlug: 'wedo',
    });
    expect(consumePendingChatNotification()).toBeNull();
  });

  it('navigates immediately to ChatDetail when authenticated and past Splash', () => {
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    jest
      .spyOn(navigationRef, 'getCurrentRoute')
      .mockReturnValue({ key: 'home-1', name: 'HomeTabs' } as any);
    const navSpy = jest
      .spyOn(navigationRef, 'navigate')
      .mockImplementation((() => {}) as any);
    jest.spyOn(store, 'getState').mockReturnValue({
      auth: { isAuthenticated: true },
      workspace: {
        selectedWorkspace: { slug: 'wedo' },
        workspaces: [{ id: 'w1', slug: 'wedo', name: 'Wedo' }],
      },
    } as any);

    const navigated = queueOrNavigateNotificationTarget({
      type: 'chat',
      groupId: 'grp-live-9',
      workspaceSlug: 'wedo',
    });

    expect(navigated).toBe(true);
    expect(navSpy).toHaveBeenCalledWith('ChatDetail', { groupId: 'grp-live-9' });
    expect(consumePendingChatNotification()).toBeNull();
  });
});
