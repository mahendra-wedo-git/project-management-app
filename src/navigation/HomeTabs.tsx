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
  Easing,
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
import { BorderWidth, Shadows } from '../theme/tokens';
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
  tabName: keyof HomeTabParamList;
  label: string;
  Icon: React.FC<any>;
  iconSize: number;
  focused: boolean;
  tint: string;
  badgeColor: string;
  badgeCount: number;
  onPress: () => void;
}> = ({
  tabName,
  label,
  Icon,
  iconSize,
  focused,
  tint,
  badgeColor,
  badgeCount,
  onPress,
}) => {
  const iconScale = useRef(new Animated.Value(focused ? 1.06 : 1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const iconLift = useRef(new Animated.Value(0)).current;
  const iconRotate = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.5)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const labelScale = useRef(new Animated.Value(1)).current;
  const combinedScale = useMemo(
    () => Animated.multiply(iconScale, pressScale),
    [iconScale, pressScale],
  );
  const prevFocusedRef = useRef(focused);
  const gearStepRef = useRef(0);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const pressAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const playActivationAnimation = useCallback(() => {
    activeAnimRef.current?.stop();

    haloScale.setValue(0.55);
    haloOpacity.setValue(0.22);

    const haloAnim = Animated.parallel([
      Animated.timing(haloScale, {
        toValue: 1.65,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(haloOpacity, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);

    const scalePop = Animated.sequence([
      Animated.timing(iconScale, {
        toValue: 0.84,
        duration: 70,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(iconScale, {
        toValue: 1.18,
        speed: 36,
        bounciness: 14,
        useNativeDriver: true,
      }),
      Animated.spring(iconScale, {
        toValue: 1.06,
        speed: 22,
        bounciness: 10,
        useNativeDriver: true,
      }),
    ]);

    const labelPop = Animated.sequence([
      Animated.timing(labelScale, {
        toValue: 0.94,
        duration: 65,
        useNativeDriver: true,
      }),
      Animated.spring(labelScale, {
        toValue: 1,
        speed: 24,
        bounciness: 8,
        useNativeDriver: true,
      }),
    ]);

    let iconSignature: Animated.CompositeAnimation;
    if (tabName === 'Settings') {
      // Telegram-style smooth gear quarter-turn on each activation
      gearStepRef.current += 1;
      iconSignature = Animated.spring(iconRotate, {
        toValue: gearStepRef.current,
        speed: 14,
        bounciness: 10,
        useNativeDriver: true,
      });
    } else if (tabName === 'Chat') {
      // Telegram-style chat bubble hop & playful wobble
      iconLift.setValue(0);
      iconRotate.setValue(0);
      iconSignature = Animated.parallel([
        Animated.sequence([
          Animated.timing(iconLift, {
            toValue: -4.5,
            duration: 110,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(iconLift, {
            toValue: 0,
            speed: 20,
            bounciness: 14,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(iconRotate, {
            toValue: -0.14,
            duration: 75,
            useNativeDriver: true,
          }),
          Animated.timing(iconRotate, {
            toValue: 0.12,
            duration: 85,
            useNativeDriver: true,
          }),
          Animated.spring(iconRotate, {
            toValue: 0,
            speed: 22,
            bounciness: 12,
            useNativeDriver: true,
          }),
        ]),
      ]);
    } else if (tabName === 'Issues') {
      // Crisp check-circle tilt & settle
      iconLift.setValue(0);
      iconRotate.setValue(0);
      iconSignature = Animated.parallel([
        Animated.sequence([
          Animated.timing(iconLift, {
            toValue: -3,
            duration: 95,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(iconLift, {
            toValue: 0,
            speed: 22,
            bounciness: 12,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(iconRotate, {
            toValue: -0.13,
            duration: 80,
            useNativeDriver: true,
          }),
          Animated.spring(iconRotate, {
            toValue: 0,
            speed: 20,
            bounciness: 14,
            useNativeDriver: true,
          }),
        ]),
      ]);
    } else {
      // Home dashboard grid pop & subtle lift
      iconLift.setValue(0);
      iconRotate.setValue(0);
      iconSignature = Animated.parallel([
        Animated.sequence([
          Animated.timing(iconLift, {
            toValue: -3.5,
            duration: 100,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(iconLift, {
            toValue: 0,
            speed: 22,
            bounciness: 14,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(iconRotate, {
            toValue: -0.06,
            duration: 70,
            useNativeDriver: true,
          }),
          Animated.spring(iconRotate, {
            toValue: 0,
            speed: 24,
            bounciness: 10,
            useNativeDriver: true,
          }),
        ]),
      ]);
    }

    const combined = Animated.parallel([haloAnim, scalePop, labelPop, iconSignature]);
    activeAnimRef.current = combined;
    combined.start(({ finished }) => {
      if (finished) {
        haloOpacity.setValue(0);
        haloScale.setValue(0.5);
      }
    });
  }, [haloOpacity, haloScale, iconLift, iconRotate, iconScale, labelScale, tabName]);

  const resetToUnfocused = useCallback(() => {
    activeAnimRef.current?.stop();
    pressAnimRef.current?.stop();

    // Immediately clear halo so an interrupted activation never leaves a stuck circle behind the icon
    haloOpacity.setValue(0);
    haloScale.setValue(0.5);

    const resetAnimations: Animated.CompositeAnimation[] = [
      Animated.spring(iconScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 24,
        bounciness: 4,
      }),
      Animated.spring(pressScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 30,
        bounciness: 4,
      }),
      Animated.spring(iconLift, {
        toValue: 0,
        useNativeDriver: true,
        speed: 24,
        bounciness: 4,
      }),
      Animated.spring(labelScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 24,
        bounciness: 4,
      }),
    ];

    if (tabName !== 'Settings') {
      resetAnimations.push(
        Animated.spring(iconRotate, {
          toValue: 0,
          useNativeDriver: true,
          speed: 24,
          bounciness: 4,
        }),
      );
    }

    const resetAnim = Animated.parallel(resetAnimations);
    activeAnimRef.current = resetAnim;
    resetAnim.start();
  }, [haloOpacity, haloScale, iconLift, iconRotate, iconScale, labelScale, pressScale, tabName]);

  useEffect(() => {
    const wasFocused = prevFocusedRef.current;
    prevFocusedRef.current = focused;

    if (focused && !wasFocused) {
      playActivationAnimation();
    } else if (!focused && wasFocused) {
      resetToUnfocused();
    }
  }, [focused, playActivationAnimation, resetToUnfocused]);

  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
      pressAnimRef.current?.stop();
    };
  }, []);

  const rotateOutput =
    tabName === 'Settings'
      ? iconRotate.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '90deg'],
        })
      : iconRotate.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-90deg', '90deg'],
        });

  const handlePressIn = () => {
    pressAnimRef.current?.stop();
    const anim = Animated.spring(pressScale, {
      toValue: 0.88,
      speed: 50,
      bounciness: 0,
      useNativeDriver: true,
    });
    pressAnimRef.current = anim;
    anim.start();
  };

  const handlePressOut = () => {
    pressAnimRef.current?.stop();
    const anim = Animated.spring(pressScale, {
      toValue: 1,
      speed: 30,
      bounciness: 8,
      useNativeDriver: true,
    });
    pressAnimRef.current = anim;
    anim.start();
  };

  const handlePress = () => {
    // Re-trigger animation even when tapping the already-active tab (Telegram behavior)
    if (focused) {
      playActivationAnimation();
    }
    onPress();
  };

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      activeOpacity={0.9}
      style={styles.tabItem}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
    >
      <View style={styles.iconStage}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.iconHalo,
            {
              backgroundColor: focused ? tint : 'transparent',
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.tabContent,
            {
              transform: [
                { translateY: iconLift },
                { scale: combinedScale },
                { rotate: rotateOutput },
              ],
            },
          ]}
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
      </View>
      <Animated.View style={{ transform: [{ scale: labelScale }] }}>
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
      </Animated.View>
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
          Shadows.sm,
          {
            backgroundColor:
              theme.theme === ThemeModeOption.custom
                ? theme.navBarBackgroundColor
                : theme.layer2BackgroundColor,
            borderColor: theme.borderSubtle01Color,
            borderWidth: BorderWidth.default,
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
                tabName={cfg.name}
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
      <Tab.Screen
        name="Settings"
        component={SettingsHomeScreen}
        options={{ lazy: false }}
      />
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
    borderWidth: BorderWidth.default,
    paddingHorizontal: 6,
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
  iconStage: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 22,
  },
  iconHalo: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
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
