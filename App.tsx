import React, { useEffect } from 'react';
import { Appearance, StatusBar, StyleSheet } from 'react-native';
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
import { setOnUnauthorizedHandler } from './src/api/httpClient';
import { ToastBanner } from './src/components/ToastBanner';
import { RootNavigator } from './src/navigation/RootNavigator';
import type { RootStackParamList } from './src/navigation/types';
import { clearAllAppState } from './src/store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from './src/store/hooks';
import { processChatSocketEvent, setSocketConnected } from './src/store/slices/chatSlice';
import { signOutUser } from './src/store/slices/authSlice';
import { setSystemIsDark } from './src/store/slices/themeSlice';
import { setOnlineStatus } from './src/store/slices/uiSlice';
import { store } from './src/store/store';
import { initLocalNotifications, initSentry } from './src/utils/telemetry';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const AppShell: React.FC = () => {
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');

  useEffect(() => {
    initSentry();
    initLocalNotifications().catch(() => {});

    const unsubNet = NetInfo.addEventListener(state => {
      dispatch(setOnlineStatus(Boolean(state.isConnected)));
    });

    const subAppearance = Appearance.addChangeListener(({ colorScheme }) => {
      dispatch(setSystemIsDark(colorScheme === 'dark'));
    });

    const unsubConn = chatSocketService.onConnectionChange(connected => {
      dispatch(setSocketConnected(connected));
    });

    const unsubEvents = chatSocketService.onEvent(event => {
      dispatch(processChatSocketEvent({ event, currentUserId: store.getState().profile.userProfile?.id || '' }));
    });

    setOnUnauthorizedHandler(async () => {
      await dispatch(signOutUser());
      await clearAllAppState(dispatch);
      if (navigationRef.isReady()) {
        navigationRef.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
      }
    });

    return () => {
      unsubNet();
      subAppearance.remove();
      unsubConn();
      unsubEvents();
      setOnUnauthorizedHandler(null);
    };
  }, [dispatch, currentUserId]);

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
