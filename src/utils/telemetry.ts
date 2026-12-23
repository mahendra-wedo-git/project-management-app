import NetInfo from '@react-native-community/netinfo';
import notifee, {
  AndroidImportance,
  AuthorizationStatus,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import * as Sentry from '@sentry/react-native';
import PostHog from 'posthog-react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import EnvConfig from 'react-native-config';
import appLogo from '../assets/images/app_logo.png';
import type { ConfigsModel } from '../types/models';

let posthogClient: PostHog | null = null;
let sentryInitialized = false;

export function initSentry(dsn?: string | null): void {
  const effectiveDsn = dsn ?? EnvConfig.SENTRY_DSN ?? '';
  if (effectiveDsn && !sentryInitialized) {
    try {
      Sentry.init({ dsn: effectiveDsn });
      sentryInitialized = true;
    } catch {}
  }
}

export function initPostHog(config: ConfigsModel): void {
  if (config.posthogApiKey && !posthogClient) {
    try {
      posthogClient = new PostHog(config.posthogApiKey, {
        host: config.posthogHost || 'https://app.posthog.com',
      });
    } catch {}
  }
}

export function trackEvent(
  eventName: string,
  properties: Record<string, any> = {},
  user?: { id?: string; email?: string } | null,
): void {
  if (!posthogClient) return;
  try {
    posthogClient.capture(eventName, {
      ...properties,
      ...(user?.id ? { USER_ID: user.id } : {}),
      ...(user?.email ? { USER_EMAIL: user.email } : {}),
    });
  } catch (err) {
    if (sentryInitialized) {
      Sentry.captureException(err);
    }
  }
}

export async function checkConnectivity(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return Boolean(state.isConnected);
  } catch {
    return false;
  }
}

export async function initLocalNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await notifee.createChannel({
      id: 'timely_default',
      name: 'Timely Notifications',
      importance: AndroidImportance.HIGH,
    });
  }
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

export async function sendLocalNotification(
  title: string,
  body: string,
  id?: string,
  data?: Record<string, string>,
): Promise<void> {
  await notifee.displayNotification({
    id,
    title,
    body,
    data,
    android: {
      channelId: 'timely_default',
      smallIcon: 'ic_notification',
      largeIcon: appLogo,
      pressAction: { id: 'default', launchActivity: 'default' },
    },
    ios: {
      foregroundPresentationOptions: {
        alert: true,
        badge: true,
        sound: true,
        banner: true,
        list: true,
      },
    },
  });
}

export function configureGoogleSignIn(config: ConfigsModel): void {
  const webClientId = config.googleServerClientId || EnvConfig.GOOGLE_SERVER_CLIENT_ID;
  const iosClientId = config.googleIosClientId || EnvConfig.GOOGLE_IOS_CLIENT_ID;
  if (!webClientId && !iosClientId) return;
  try {
    GoogleSignin.configure({
      webClientId: webClientId ?? undefined,
      iosClientId: iosClientId ?? undefined,
      scopes: ['email', 'profile'],
    });
  } catch {}
}

export async function googleSignIn(): Promise<string | null> {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await GoogleSignin.signIn();
  const idToken = (result as any)?.data?.idToken ?? (result as any)?.idToken ?? null;
  return idToken;
}

export async function googleSignOut(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {}
}
