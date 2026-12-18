import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgAssets } from '../assets';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import { fetchDashboard } from '../store/slices/workspaceSlice';
import { fetchMyIssues } from '../store/slices/issuesSlice';
import { initializeChatWorkspace } from '../store/slices/chatSlice';
import { setSelectedTabIndex } from '../store/slices/uiSlice';
import { ThemeModeOption } from '../types/enums';
import { CustomText } from '../components/CustomText';
import { convertHexToSpecificShade } from '../theme/themeManager';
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
  iconSize?: number;
}> = [
  { name: 'Home', label: 'Home', Icon: SvgAssets.home, iconSize: 18 },
  { name: 'Projects', label: 'Projects', Icon: SvgAssets.projects },
  { name: 'Issues', label: 'Issues', Icon: SvgAssets.issues },
  { name: 'Chat', label: 'Chat', Icon: SvgAssets.chat },
  { name: 'Inbox', label: 'Inbox', Icon: SvgAssets.notification },
  { name: 'Settings', label: 'Settings', Icon: SvgAssets.settings },
];

const VISIBLE_TABS: Array<keyof HomeTabParamList> = [
  'Home',
  'Issues',
  'Chat',
  'Settings',
];

const FloatingTabItem: React.FC<{
  label: string;
  Icon: React.FC<any>;
  iconSize: number;
  focused: boolean;
  tint: string;
  badgeColor: string;
  badgeCount: number;
  onPress: () => void;
}> = ({
  label,
  Icon,
  iconSize,
  focused,
  tint,
  badgeColor,
  badgeCount,
  onPress,
}) => {
  const iconScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.spring(iconScale, {
      toValue: focused ? 1.08 : 1,
      useNativeDriver: true,
      tension: 220,
      friction: 14,
    });
    animation.start();
    return () => animation.stop();
  }, [focused, iconScale]);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      activeOpacity={0.75}
      style={styles.tabItem}
      onPress={onPress}
    >
      <Animated.View
        style={[styles.tabContent, { transform: [{ scale: iconScale }] }]}
      >
        <View style={styles.iconWrap}>
          <Icon width={iconSize} height={iconSize} color={tint} />
          {badgeCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: badgeColor }]}>
              <CustomText
                fontSize={9}
                weight="Bold"
                overrideColor
                color="#FFFFFF"
              >
                {badgeCount > 99 ? '99+' : String(badgeCount)}
              </CustomText>
            </View>
          ) : null}
        </View>
      </Animated.View>
      <CustomText
        variant="XSmall"
        fontSize={10}
        lineHeight={12}
        weight={focused ? 'Bold' : 'Medium'}
        overrideColor
        color={tint}
        style={styles.tabLabel}
        numberOfLines={1}
      >
        {label}
      </CustomText>
    </TouchableOpacity>
  );
};

const FloatingTabBar: React.FC<
  Pick<BottomTabBarProps, 'state' | 'navigation'> & {
    theme: ReturnType<typeof useTheme>;
    bottomInset: number;
  }
> = ({ state, navigation, theme, bottomInset }) => {
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const userId = useAppSelector(s => s.profile.userProfile.id);
  const unreadChatMap = useAppSelector(s => s.chat.unreadCounts);
  const [barWidth, setBarWidth] = useState(0);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const tabBarRef = useRef<ComponentRef<typeof View>>(null);
  const tabBarLeft = useRef(0);
  const focusedRouteName = state.routes[state.index]?.name;
  const focusedIndex = VISIBLE_TABS.findIndex(
    name => name === focusedRouteName,
  );
  const selectedIndex = focusedIndex >= 0 ? focusedIndex : 0;
  const itemWidth = (barWidth - 13) / VISIBLE_TABS.length;
  const totalUnreadChat = Object.values(unreadChatMap).reduce(
    (sum, count) => sum + (count > 0 ? count : 0),
    0,
  );
  const activeBackground = theme.isDark
    ? theme.primaryBackgroundSelectedColour
    : convertHexToSpecificShade(10, theme.primaryColour);

  const selectTab = useCallback(
    (name: string) => {
      const tabName = VISIBLE_TABS.find(tab => tab === name);
      if (!tabName) {
        return;
      }

      const route = state.routes.find(item => item.name === tabName);
      if (!route) {
        return;
      }

      const routeIndex = state.routes.indexOf(route);
      dispatch(setSelectedTabIndex(routeIndex));
      if (tabName === 'Home' && slug) {
        dispatch(fetchDashboard({ slug }));
      } else if (tabName === 'Issues' && slug && userId) {
        dispatch(fetchMyIssues({ slug, userId }));
      } else if (tabName === 'Chat' && slug) {
        dispatch(initializeChatWorkspace({ slug }));
      }
      navigation.navigate(tabName);
    },
    [dispatch, navigation, slug, state.routes, userId],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          itemWidth > 0 &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderMove: (_, gesture) => {
          const x = gesture.moveX - tabBarLeft.current - 6 - itemWidth / 2;
          const maxX = itemWidth * (VISIBLE_TABS.length - 1);
          indicatorX.setValue(Math.max(0, Math.min(maxX, x)));
        },
        onPanResponderRelease: (_, gesture) => {
          const index = Math.max(
            0,
            Math.min(
              VISIBLE_TABS.length - 1,
              Math.floor((gesture.moveX - tabBarLeft.current - 6) / itemWidth),
            ),
          );
          selectTab(VISIBLE_TABS[index]);
        },
        onPanResponderTerminate: () => {
          Animated.spring(indicatorX, {
            toValue: selectedIndex * itemWidth,
            useNativeDriver: true,
            tension: 150,
            friction: 18,
          }).start();
        },
      }),
    [indicatorX, itemWidth, selectTab, selectedIndex],
  );

  useEffect(() => {
    if (itemWidth <= 0) {
      return;
    }

    const animation = Animated.spring(indicatorX, {
      toValue: selectedIndex * itemWidth,
      useNativeDriver: true,
      tension: 150,
      friction: 18,
    });
    animation.start();
    return () => animation.stop();
  }, [indicatorX, itemWidth, selectedIndex]);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarContainer,
        {
          paddingBottom: bottomInset,
        },
      ]}
    >
      <View
        ref={tabBarRef}
        {...panResponder.panHandlers}
        onLayout={event => {
          setBarWidth(event.nativeEvent.layout.width);
          tabBarRef.current?.measureInWindow(x => {
            tabBarLeft.current = x;
          });
        }}
        style={[
          styles.tabBar,
          {
            backgroundColor:
              theme.theme === ThemeModeOption.custom
                ? theme.navBarBackgroundColor
                : theme.primaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}
      >
        {itemWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              {
                width: itemWidth - 4,
                backgroundColor: activeBackground,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          />
        ) : null}
        {state.routes
          .filter(route => VISIBLE_TABS.some(name => name === route.name))
          .map(route => {
            const focused = VISIBLE_TABS[selectedIndex] === route.name;
            const cfg = TAB_CONFIG.find(item => item.name === route.name);
            if (!cfg) {
              return null;
            }
            const tint = focused
              ? theme.primaryColour
              : theme.theme === ThemeModeOption.custom
              ? theme.navBarTextColor
              : theme.placeholderTextColor;
            const badgeCount = route.name === 'Chat' ? totalUnreadChat : 0;

            return (
              <FloatingTabItem
                key={route.key}
                label={cfg.label}
                Icon={cfg.Icon}
                iconSize={cfg.iconSize ?? 20}
                focused={focused}
                tint={tint}
                badgeColor={theme.primaryColour}
                badgeCount={badgeCount}
                onPress={() => selectTab(route.name)}
              />
            );
          })}
      </View>
    </View>
  );
};

export const HomeTabs: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, animation: 'fade' }}
      tabBar={props => (
        <FloatingTabBar
          {...props}
          theme={theme}
          bottomInset={Math.max(insets.bottom, 12)}
        />
      )}
    >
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
  tabBarContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  tabBar: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    height: 60,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  tabItem: {
    position: 'relative',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    gap: 4,
  },
  activeIndicator: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 8,
    borderRadius: 24,
  },
  tabContent: {
    zIndex: 1,
  },
  tabLabel: {
    includeFontPadding: false,
  },
  iconWrap: {
    position: 'relative',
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
