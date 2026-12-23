import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import notifee, { EventType } from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import { queueOrNavigateNotificationTarget } from './src/utils/notificationNavigation';

notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    queueOrNavigateNotificationTarget(detail.notification?.data);
  }
});

AppRegistry.registerComponent(appName, () => App);
