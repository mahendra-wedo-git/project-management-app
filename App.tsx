import React, { useEffect } from 'react';
import { Appearance, AppState, StatusBar, StyleSheet } from 'react-native';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import {
  createNavigationContainerRef,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import NetInfo from '@react-native-community/netinfo';
import { chatSocketService } from './src/api/chatSocketService';
import {
  ensureValidSession,
  setOnTokenRefreshedHandler,
  setOnUnauthorizedHandler,
} from './src/api/httpClient';
import { ToastBanner } from './src/components/ToastBanner';
import { RootNavigator } from './src/navigation/RootNavigator';
import type { RootStackParamList } from './src/navigation/types';
import { clearAllAppState } from './src/store/bootstrap';
import { useAppDispatch, useTheme } from './src/store/hooks';
import {
  parseChatMessage,
  processChatSocketEvent,
  setSocketConnected,
} from './src/store/slices/chatSlice';
import { setSystemIsDark } from './src/store/slices/themeSlice';
import { setOnlineStatus } from './src/store/slices/uiSlice';
import { store } from './src/store/store';
import {
  buildChatMemberMap,
  getChatGroupDisplay,
  getChatMemberName,
  isDirectMessageGroup,
} from './src/utils/chatUtils';
import { stripHtml } from './src/utils/htmlUtils';
import {
  initLocalNotifications,
  initSentry,
  sendLocalNotification,
} from './src/utils/telemetry';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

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
  if (!group || group.isMuted || state.chat.activeGroupId === groupId) return;

  const memberMap = buildChatMemberMap(
    state.chat.membersById,
    state.workspace.workspaceMembers,
    state.profile.userProfile,
  );
  const display = getChatGroupDisplay(group, currentUserId, memberMap);
  const messageText =
    stripHtml(message.content) ||
    (message.attachments.length > 0 ? 'Sent an attachment' : 'New message');
  const body = isDirectMessageGroup(group)
    ? messageText
    : `${getChatMemberName(memberMap[message.sender], 'Someone')}: ${messageText}`;

  sendLocalNotification(
    display.title,
    body,
    message.id ? `chat-${groupId}-${message.id}` : undefined,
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

    const unsubNet = NetInfo.addEventListener(state => {
      dispatch(setOnlineStatus(Boolean(state.isConnected)));
    });

    const subAppearance = Appearance.addChangeListener(({ colorScheme }) => {
      dispatch(setSystemIsDark(colorScheme === 'dark'));
    });

    const subAppState = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') return;
      const currentState = store.getState();
      if (!currentState.auth.isAuthenticated) return;
      ensureValidSession()
        .then(valid => {
          if (!valid) return;
          const slug = store.getState().workspace.selectedWorkspace?.slug;
          if (slug && !chatSocketService.isConnected) {
            chatSocketService.connect(slug);
          }
        })
        .catch(() => {});
    });

    const unsubConn = chatSocketService.onConnectionChange(connected => {
      dispatch(setSocketConnected(connected));
    });

    const unsubEvents = chatSocketService.onEvent(event => {
      const userId = store.getState().profile.userProfile?.id || '';
      notifyIncomingChatMessage(event, userId);
      dispatch(processChatSocketEvent({ event, currentUserId: userId }));
    });

    setOnTokenRefreshedHandler(() => {
      chatSocketService.refreshConnection();
    });

    setOnUnauthorizedHandler(async () => {
      await clearAllAppState(dispatch, { skipRemoteSignOut: true });
      if (navigationRef.isReady()) {
        const currentRoute = navigationRef.getCurrentRoute()?.name;
        if (currentRoute !== 'Onboarding') {
          navigationRef.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
        }
      }
    });

    return () => {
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
