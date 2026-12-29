import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import notifee from '@notifee/react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TimelySplashView } from '../../components/TimelyLogoSpinner';
import { ErrorState } from '../../components/ErrorState';
import { resolveAppDependencies } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { initializeChatWorkspace } from '../../store/slices/chatSlice';
import { selectWorkspaceLocal } from '../../store/slices/workspaceSlice';
import { store } from '../../store/store';
import { StateEnum } from '../../types/enums';
import type { RootStackParamList } from '../../navigation/types';
import {
  consumePendingChatNotification,
  extractChatTargetFromNotificationData,
} from '../../utils/notificationNavigation';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Splash'>;
const STARTUP_TIMEOUT_MS = 30_000;
const STARTUP_TIMEOUT_MESSAGE = 'App startup timed out';

export const SplashGateScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const profileState = useAppSelector(s => s.profile.getProfileState);
  const isAuthenticated = useAppSelector(s => s.auth.isAuthenticated);
  const isBootstrapped = useAppSelector(s => s.auth.isBootstrapped);
  const [startupError, setStartupError] = useState<string | null>(null);

  const runStartup = async () => {
    setStartupError(null);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const startTime = Date.now();
      const depResult = await Promise.race([
        resolveAppDependencies(dispatch, store.getState),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error(STARTUP_TIMEOUT_MESSAGE)),
            STARTUP_TIMEOUT_MS,
          );
        }),
      ]);

      // Skip artificial splash delay when hydrated from local snapshot for instant cold start
      if (!depResult?.usedSnapshot) {
        const elapsed = Date.now() - startTime;
        const minColdSplashMs = 500;
        if (elapsed < minColdSplashMs) {
          await new Promise<void>(resolve =>
            setTimeout(() => resolve(), minColdSplashMs - elapsed),
          );
        }
      }

      const state = store.getState();
      if (!state.auth.isAuthenticated) {
        navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
        return;
      }

      if (state.profile.getProfileState === StateEnum.error) {
        return;
      }

      const p = state.profile.userProfile;
      const ws = state.workspace.workspaces;
      if (!p.is_onboarded && ws.length === 0) {
        const step = p.onboarding_step ?? {};
        if (!step.profile_complete) {
          navigation.reset({ index: 0, routes: [{ name: 'SetupProfile' }] });
        } else if (!step.workspace_create) {
          navigation.reset({ index: 0, routes: [{ name: 'SetupWorkspace' }] });
        } else if (!step.workspace_invite) {
          navigation.reset({ index: 0, routes: [{ name: 'InviteCoWorkers' }] });
        } else if (!step.workspace_join) {
          navigation.reset({
            index: 0,
            routes: [{ name: 'JoinWorkspaces', params: { fromOnboard: true } }],
          });
        } else {
          navigation.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
        }
        return;
      }

      let pendingChat = consumePendingChatNotification();
      if (!pendingChat) {
        try {
          const initial = await notifee.getInitialNotification();
          pendingChat = extractChatTargetFromNotificationData(
            initial?.notification?.data,
          );
        } catch {}
      }

      if (pendingChat?.groupId) {
        if (
          pendingChat.workspaceSlug &&
          pendingChat.workspaceSlug !== state.workspace.selectedWorkspace?.slug
        ) {
          const matched = ws.find(w => w.slug === pendingChat!.workspaceSlug);
          if (matched) {
            dispatch(selectWorkspaceLocal(matched));
            dispatch(initializeChatWorkspace({ slug: matched.slug }));
          }
        }
        navigation.reset({
          index: 1,
          routes: [
            { name: 'HomeTabs' },
            { name: 'ChatDetail', params: { groupId: pendingChat.groupId } },
          ],
        });
        return;
      }

      navigation.reset({ index: 0, routes: [{ name: 'HomeTabs' }] });
    } catch (error) {
      console.error('App startup failed', error);
      setStartupError(
        error instanceof Error && error.message === STARTUP_TIMEOUT_MESSAGE
          ? 'The server is taking too long to respond. Please try again.'
          : "The app couldn't start. Please try again.",
      );
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  };

  useEffect(() => {
    runStartup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (startupError) {
    return (
      <SafeAreaView
        style={[
          styles.errRoot,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <ErrorState
          message={startupError}
          onRetry={runStartup}
        />
      </SafeAreaView>
    );
  }

  if (isBootstrapped && isAuthenticated && profileState === StateEnum.error) {
    return (
      <SafeAreaView
        style={[
          styles.errRoot,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <ErrorState
          message="Something went wrong while fetching your data."
          onRetry={runStartup}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <TimelySplashView />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  errRoot: {
    flex: 1,
  },
});
