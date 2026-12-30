import React, { useEffect } from 'react';
import { Appearance, AppState, StatusBar, StyleSheet } from 'react-native';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import notifee, { EventType } from '@notifee/react-native';
import NetInfo from '@react-native-community/netinfo';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './src/navigation/navigationRef';
import { queueOrNavigateNotificationTarget } from './src/utils/notificationNavigation';
import { chatSocketService } from './src/api/chatSocketService';
import {
  ensureValidSession,
  setOnTokenRefreshedHandler,
  setOnUnauthorizedHandler,
} from './src/api/httpClient';
import { ToastBanner } from './src/components/ToastBanner';
import { RootNavigator } from './src/navigation/RootNavigator';
import { clearAllAppState } from './src/store/bootstrap';
import { useAppDispatch, useTheme } from './src/store/hooks';
import {
  clearSocketError,
  fetchChatMessages,
  initializeChatWorkspace,
  parseChatMessage,
  processChatSocketEvent,
  setSocketConnected,
} from './src/store/slices/chatSlice';
import { setSystemIsDark } from './src/store/slices/themeSlice';
import { setOnlineStatus, showToast } from './src/store/slices/uiSlice';
import { ToastType } from './src/types/enums';
import { store } from './src/store/store';
import {
  buildChatMemberMap,
  getChatGroupDisplay,
  getChatMemberName,
} from './src/utils/chatUtils';
import { stripHtml } from './src/utils/htmlUtils';
import { flushSnapshotSave } from './src/utils/swrCache';
import {
  initLocalNotifications,
  initSentry,
  sendLocalNotification,
} from './src/utils/telemetry';

export { navigationRef };

function notifyIncomingChatMessage(
  event: Record<string, any>,
  currentUserId: string,
): void {
  const intent = String(event.intent ?? '');
  if (
    String(event.type ?? '') !== 'message' ||
    (intent && intent !== 'create' && intent !== 'replaceTempData')
  ) {
    return;
  }

  const rawMessage =
    event.message && typeof event.message === 'object'
      ? event.message
      : event;
  const message = parseChatMessage(rawMessage);
  const groupId = message.group || String(event.group_id ?? event.group ?? '');
  if (
    !groupId ||
    !message.sender ||
    !currentUserId ||
    message.sender === currentUserId
  ) {
    return;
  }

  const state = store.getState();
  const group = state.chat.groupMap[groupId];
  const isActivelyViewing =
    state.chat.activeGroupId === groupId && AppState.currentState === 'active';
  if (group?.isMuted || isActivelyViewing) return;

  const memberMap = buildChatMemberMap(
    state.chat.membersById,
    state.workspace.workspaceMembers,
    state.profile.userProfile,
  );
  const senderName = getChatMemberName(memberMap[message.sender], 'Someone');
  const display = group
    ? getChatGroupDisplay(group, currentUserId, memberMap)
    : { title: senderName, isDm: true };
  const messageText =
    stripHtml(message.content) ||
    (message.attachments.length > 0 ? 'Sent an attachment' : 'New message');
  const body = display.isDm
    ? messageText
    : `${senderName}: ${messageText}`;
  const workspaceSlug = state.workspace.selectedWorkspace?.slug || '';

  sendLocalNotification(
    display.title,
    body,
    message.id ? `chat-${groupId}-${message.id}` : undefined,
    {
      type: 'chat',
      groupId,
      workspaceSlug,
      senderId: message.sender,
      messageId: message.id || '',
    },
  ).catch(error => {
    console.warn('Failed to display chat notification', error);
  });
}

const AppShell: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useTheme();

  useEffect(() => {
    initSentry();
    initLocalNotifications()
      .then(enabled => {
        if (!enabled) {
          console.warn('Notification permission is not enabled.');
        }
      })
      .catch(error => {
        console.warn('Failed to initialize notifications', error);
      });

    notifee
      .getInitialNotification()
      .then(initial => {
        if (initial?.notification?.data) {
          queueOrNavigateNotificationTarget(initial.notification.data);
        }
      })
      .catch(() => {});

    const unsubNotifee = notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
        queueOrNavigateNotificationTarget(detail.notification?.data);
      }
    });

    let wasOffline = false;
    const unsubNet = NetInfo.addEventListener(state => {
      const online = Boolean(state.isConnected);
      dispatch(setOnlineStatus(online));
      if (online && wasOffline) {
        const currentState = store.getState();
        const slug = currentState.workspace.selectedWorkspace?.slug;
        if (currentState.auth.isAuthenticated && slug) {
          chatSocketService.connect(slug);
          dispatch(initializeChatWorkspace({ slug }));
          if (currentState.chat.activeGroupId) {
            dispatch(
              fetchChatMessages({
                slug,
                groupId: currentState.chat.activeGroupId,
              }),
            );
          }
        }
      }
      wasOffline = !online;
    });

    const subAppearance = Appearance.addChangeListener(({ colorScheme }) => {
      dispatch(setSystemIsDark(colorScheme === 'dark'));
    });

    const subAppState = AppState.addEventListener('change', nextState => {
      if (nextState === 'background' || nextState === 'inactive') {
        flushSnapshotSave();
        return;
      }
      if (nextState !== 'active') return;
      const currentState = store.getState();
      if (!currentState.auth.isAuthenticated) return;
      ensureValidSession()
        .then(valid => {
          if (!valid) return;
          const latest = store.getState();
          const slug = latest.workspace.selectedWorkspace?.slug;
          if (slug && !chatSocketService.isConnected) {
            chatSocketService.connect(slug);
            if (latest.chat.activeGroupId) {
              dispatch(
                fetchChatMessages({
                  slug,
                  groupId: latest.chat.activeGroupId,
                }),
              );
            }
          }
        })
        .catch(() => {});
    });

    let hadDroppedConnection = false;
    const unsubConn = chatSocketService.onConnectionChange(connected => {
      dispatch(setSocketConnected(connected));
      if (!connected) {
        hadDroppedConnection = true;
      } else if (hadDroppedConnection) {
        hadDroppedConnection = false;
        const latest = store.getState();
        const slug = latest.workspace.selectedWorkspace?.slug;
        if (latest.auth.isAuthenticated && slug && latest.chat.activeGroupId) {
          dispatch(
            fetchChatMessages({
              slug,
              groupId: latest.chat.activeGroupId,
            }),
          );
        }
      }
    });

    const unsubEvents = chatSocketService.onEvent(event => {
      const userId = store.getState().profile.userProfile?.id || '';
      notifyIncomingChatMessage(event, userId);
      dispatch(processChatSocketEvent({ event, currentUserId: userId }));
      if (event?.type === 'error' && event?.message) {
        dispatch(
          showToast({
            message: String(event.message),
            type: ToastType.failure,
          }),
        );
        dispatch(clearSocketError());
      }
    });

    setOnTokenRefreshedHandler(() => {
      chatSocketService.refreshConnection();
    });

    setOnUnauthorizedHandler(async () => {
      await clearAllAppState(dispatch, { skipRemoteSignOut: true });
      if (navigationRef.isReady()) {
        const currentRoute = navigationRef.getCurrentRoute()?.name;
        if (currentRoute !== 'SignInSelfHosted') {
          navigationRef.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
        }
      }
    });

    return () => {
      unsubNotifee();
      unsubNet();
      subAppearance.remove();
      subAppState.remove();
      unsubConn();
      unsubEvents();
      setOnTokenRefreshedHandler(null);
      setOnUnauthorizedHandler(null);
    };
  }, [dispatch]);

  const navTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: theme.primaryBackgroundDefaultColor,
      card: theme.primaryBackgroundDefaultColor,
      text: theme.primaryTextColor,
      border: theme.borderSubtle01Color,
      primary: theme.primaryColour,
    },
  };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <RootNavigator />
      <ToastBanner />
    </NavigationContainer>
  );
};

export function App(): React.ReactElement {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <Provider store={store}>
          <BottomSheetModalProvider>
            <AppShell />
          </BottomSheetModalProvider>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

export default App;
