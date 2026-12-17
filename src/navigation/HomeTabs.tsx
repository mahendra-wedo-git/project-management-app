import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgAssets } from '../assets';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import { fetchDashboard } from '../store/slices/workspaceSlice';
import { fetchProjects } from '../store/slices/projectsSlice';
import { fetchMyIssues } from '../store/slices/issuesSlice';
import { initializeChatWorkspace } from '../store/slices/chatSlice';
import { setSelectedTabIndex } from '../store/slices/uiSlice';
import { ThemeModeOption } from '../types/enums';
import { CustomText } from '../components/CustomText';
import type { HomeTabParamList } from './types';
import { DashboardScreen } from '../screens/main/DashboardScreen';
import { ProjectsScreen } from '../screens/main/ProjectsScreen';
import { MyIssuesScreen } from '../screens/main/MyIssuesScreen';
import { ChatListScreen } from '../screens/chat/ChatListScreen';
import { InboxScreen } from '../screens/main/InboxScreen';
import { SettingsHomeScreen } from '../screens/settings/SettingsHomeScreen';

const Tab = createBottomTabNavigator<HomeTabParamList>();

const TAB_CONFIG: Array<{
  name: keyof HomeTabParamList;
  label: string;
  Icon: React.FC<any>;
}> = [
  { name: 'Home', label: 'Home', Icon: SvgAssets.home },
  { name: 'Projects', label: 'Projects', Icon: SvgAssets.projects },
  { name: 'Issues', label: 'Issues', Icon: SvgAssets.issues },
  { name: 'Chat', label: 'Chat', Icon: SvgAssets.chat },
  { name: 'Inbox', label: 'Inbox', Icon: SvgAssets.notification },
  { name: 'Settings', label: 'Settings', Icon: SvgAssets.settings },
];

export const HomeTabs: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const userId = useAppSelector(s => s.profile.userProfile.id);
  const unreadInbox = useAppSelector(s => s.notifications.counts.total);
  const unreadChatMap = useAppSelector(s => s.chat.unreadCounts);
  const totalUnreadChat = Object.values(unreadChatMap).reduce(
    (sum, v) => sum + (v > 0 ? v : 0),
    0,
  );

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigation }) => (
        <View
          style={[
            styles.tabBar,
            {
              backgroundColor:
                theme.theme === ThemeModeOption.custom
                  ? theme.navBarBackgroundColor
                  : theme.primaryBackgroundDefaultColor,
              borderTopColor: theme.borderSubtle01Color,
              paddingBottom: Math.max(insets.bottom, 6),
              height: 68 + Math.max(insets.bottom, 6),
            },
          ]}>
          {state.routes.map((route, idx) => {
            const focused = state.index === idx;
            const cfg = TAB_CONFIG[idx];
            const Icon = cfg.Icon;
            const tint = focused
              ? theme.primaryColour
              : theme.theme === ThemeModeOption.custom
              ? theme.navBarTextColor
              : theme.placeholderTextColor;
            const badgeCount =
              route.name === 'Chat'
                ? totalUnreadChat
                : route.name === 'Inbox'
                ? unreadInbox
                : 0;

            return (
              <TouchableOpacity
                key={route.key}
                activeOpacity={0.75}
                style={styles.tabItem}
                onPress={() => {
                  dispatch(setSelectedTabIndex(idx));
                  if (idx === 0 && slug) {
                    dispatch(fetchDashboard({ slug }));
                  } else if (idx === 1 && slug) {
                    dispatch(fetchProjects({ slug }));
                  } else if (idx === 2 && slug && userId) {
                    dispatch(fetchMyIssues({ slug, userId }));
                  } else if (idx === 3 && slug) {
                    dispatch(initializeChatWorkspace({ slug }));
                  }
                  navigation.navigate(route.name);
                }}>
                <View
                  style={[
                    styles.activeBar,
                    {
                      backgroundColor: focused
                        ? theme.primaryColour
                        : 'transparent',
                    },
                  ]}
                />
                <View style={styles.iconWrap}>
                  <Icon width={20} height={20} color={tint} />
                  {badgeCount > 0 ? (
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: theme.primaryColour },
                      ]}>
                      <CustomText
                        fontSize={9}
                        weight="Bold"
                        overrideColor
                        color="#FFFFFF">
                        {badgeCount > 99 ? '99+' : String(badgeCount)}
                      </CustomText>
                    </View>
                  ) : null}
                </View>
                <CustomText
                  variant="XSmall"
                  fontSize={11}
                  weight={focused ? 'Bold' : 'Medium'}
                  overrideColor
                  color={tint}
                  numberOfLines={1}>
                  {cfg.label}
                </CustomText>
              </TouchableOpacity>
            );
          })}
        </View>
      )}>
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Projects" component={ProjectsScreen} />
      <Tab.Screen name="Issues" component={MyIssuesScreen} />
      <Tab.Screen name="Chat" component={ChatListScreen} />
      <Tab.Screen name="Inbox" component={InboxScreen} />
      <Tab.Screen name="Settings" component={SettingsHomeScreen} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    alignItems: 'flex-start',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    height: '100%',
  },
  activeBar: {
    height: 4,
    width: 44,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginBottom: 8,
  },
  iconWrap: {
    position: 'relative',
    marginBottom: 4,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
