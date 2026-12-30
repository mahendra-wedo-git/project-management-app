import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { SvgAssets } from '../assets';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import { fetchDashboard } from '../store/slices/workspaceSlice';
import { fetchMyIssues } from '../store/slices/issuesSlice';
import { initializeChatWorkspace } from '../store/slices/chatSlice';
import { setSelectedTabIndex } from '../store/slices/uiSlice';
import { ThemeModeOption } from '../types/enums';
import { PrimaryScale } from '../theme/colors';
import { FONT_FAMILY } from '../theme/typography';
import type { HomeTabParamList } from './types';
import { DashboardScreen } from '../screens/main/DashboardScreen';
import { MyIssuesScreen } from '../screens/main/MyIssuesScreen';
import { ChatListScreen } from '../screens/chat/ChatListScreen';
import { InboxScreen } from '../screens/main/InboxScreen';
import { SettingsHomeScreen } from '../screens/settings/SettingsHomeScreen';

const Tab = createBottomTabNavigator<HomeTabParamList>();

const BAR_HEIGHT = 62;
const BAR_RADIUS = BAR_HEIGHT / 2;
const BAR_PADDING_H = 4;
const BAR_PADDING_V = 4;
const ACTIVE_PILL_RADIUS = BAR_RADIUS - BAR_PADDING_V;
const BAR_MAX_WIDTH = 420;
const ICON_SIZE = 22;
const STROKE_WIDTH = 1.75;

const TAB_LABEL_FONT_FAMILY = Platform.select({
  ios: 'System',
  android: FONT_FAMILY,
  default: FONT_FAMILY,
});

const TAB_CONFIG: Array<{
  name: keyof HomeTabParamList;
  label: string;
  Icon?: React.FC<any>;
  iconSize?: number;
}> = [
  { name: 'Home', label: 'Home', Icon: SvgAssets.home, iconSize: ICON_SIZE },
  {
    name: 'Issues',
    label: 'Issues',
    Icon: SvgAssets.issues,
    iconSize: ICON_SIZE,
  },
  { name: 'Chat', label: 'Chat', Icon: SvgAssets.chat, iconSize: ICON_SIZE },
  { name: 'Inbox', label: 'Inbox', Icon: SvgAssets.notification },
  {
    name: 'Settings',
    label: 'Settings',
    Icon: SvgAssets.settings,
    iconSize: ICON_SIZE,
  },
];

const VISIBLE_TABS: Array<keyof HomeTabParamList> = [
  'Home',
  'Issues',
  'Chat',
  'Settings',
];

const CHAT_BUBBLE_PATH =
  'M12 3.5C7.03 3.5 3 6.96 3 11.25C3 13.38 4 15.31 5.62 16.71C5.42 17.87 4.86 19.04 3.95 19.86C3.7 20.09 3.85 20.5 4.19 20.5C5.93 20.5 7.72 19.83 9.14 18.88C10.05 19.12 11.01 19.25 12 19.25C16.97 19.25 21 15.66 21 11.25C21 6.96 16.97 3.5 12 3.5Z';

const ISSUES_CIRCLE_FILLED_EVENODD_PATH =
  'M12 2.25C6.615 2.25 2.25 6.615 2.25 12C2.25 17.385 6.615 21.75 12 21.75C17.385 21.75 21.75 17.385 21.75 12C21.75 6.615 17.385 2.25 12 2.25Z' +
  'M9.14 11.56L10.52 12.93Q10.88 13.29 11.24 12.91L14.98 8.88A0.98 0.98 0 0 1 16.42 10.22L11.36 15.63Q10.92 16.11 10.46 15.65L7.76 12.94A0.98 0.98 0 0 1 9.14 11.56Z';

const SETTINGS_GEAR_PATH =
  'M9.81 5.05Q10.56 4.74 10.63 4.12L10.73 3.15Q10.8 2.53 11.47 2.53L12.53 2.53Q13.2 2.53 13.27 3.15L13.37 4.12Q13.44 4.74 14.19 5.05L15.36 5.54Q16.11 5.85 16.6 5.46L17.37 4.84Q17.85 4.45 18.33 4.93L19.07 5.67Q19.55 6.15 19.16 6.63L18.54 7.4Q18.15 7.89 18.46 8.64L18.95 9.81Q19.26 10.56 19.88 10.63L20.85 10.73Q21.47 10.8 21.47 11.47L21.47 12.53Q21.47 13.2 20.85 13.27L19.88 13.37Q19.26 13.44 18.95 14.19L18.46 15.36Q18.15 16.11 18.54 16.6L19.16 17.37Q19.55 17.85 19.07 18.33L18.33 19.07Q17.85 19.55 17.37 19.16L16.6 18.54Q16.11 18.15 15.36 18.46L14.19 18.95Q13.44 19.26 13.37 19.88L13.27 20.85Q13.2 21.47 12.53 21.47L11.47 21.47Q10.8 21.47 10.73 20.85L10.63 19.88Q10.56 19.26 9.81 18.95L8.64 18.46Q7.89 18.15 7.4 18.54L6.63 19.16Q6.15 19.55 5.67 19.07L4.93 18.33Q4.45 17.85 4.84 17.37L5.46 16.6Q5.85 16.11 5.54 15.36L5.05 14.19Q4.74 13.44 4.12 13.37L3.15 13.27Q2.53 13.2 2.53 12.53L2.53 11.47Q2.53 10.8 3.15 10.73L4.12 10.63Q4.74 10.56 5.05 9.81L5.54 8.64Q5.85 7.89 5.46 7.4L4.84 6.63Q4.45 6.15 4.93 5.67L5.67 4.93Q6.15 4.45 6.63 4.84L7.4 5.46Q7.89 5.85 8.64 5.54Z';

const SETTINGS_GEAR_HOLE_PATH =
  'M12 8.75A3.25 3.25 0 1 0 12 15.25A3.25 3.25 0 1 0 12 8.75Z';

function parseColorRgb(color: string): { r: number; g: number; b: number } | null {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map(ch => ch + ch)
        .join('');
    } else if (hex.length === 8) {
      hex = hex.slice(2);
    }
    if (/^[0-9a-fA-F]{6}$/.test(hex)) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
  }
  const match = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (match) {
    return {
      r: Number(match[1]),
      g: Number(match[2]),
      b: Number(match[3]),
    };
  }
  return null;
}

function withAlpha(color: string, alpha: number): string {
  const rgb = parseColorRgb(color);
  if (!rgb) {
    return color;
  }
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function isDarkColor(color: string): boolean {
  const rgb = parseColorRgb(color);
  if (!rgb) {
    return false;
  }
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance < 0.5;
}

interface GradientStop {
  color: string;
  opacity: number;
}

interface TabBarPalette {
  barBackground: string;
  barBorder: string;
  barBorderWidth: number;
  sheenTop: GradientStop;
  sheenMid: GradientStop;
  sheenBottom: GradientStop;
  rimTop: GradientStop;
  rimBottom: GradientStop;
  pillBackground: string;
  pillBorder: string;
  pillSheenTop: GradientStop;
  pillSheenBottom: GradientStop;
  activeTint: string;
  inactiveTintHex: string;
  inactiveTintOpacity: number;
  inactiveLabelColor: string;
  badgeBg: string;
  badgeBorder: string;
  barShadow: ViewStyle;
  pillShadow: ViewStyle;
}

function getTabBarPalette(theme: ReturnType<typeof useTheme>): TabBarPalette {
  const isCustom = theme.theme === ThemeModeOption.custom;
  const isLightContrast = theme.theme === ThemeModeOption.lightHighContrast;
  const isDarkContrast = theme.theme === ThemeModeOption.darkHighContrast;

  if (isCustom) {
    const customIsDark = isDarkColor(theme.navBarBackgroundColor);
    const inactiveOpacity = customIsDark ? 0.62 : 0.66;
    return {
      barBackground: withAlpha(theme.navBarBackgroundColor, 0.92),
      barBorder: customIsDark
        ? 'rgba(255, 255, 255, 0.14)'
        : 'rgba(0, 0, 0, 0.09)',
      barBorderWidth: 0.75,
      sheenTop: { color: '#FFFFFF', opacity: customIsDark ? 0.06 : 0.38 },
      sheenMid: { color: '#FFFFFF', opacity: customIsDark ? 0.015 : 0.1 },
      sheenBottom: { color: '#000000', opacity: customIsDark ? 0.06 : 0.01 },
      rimTop: { color: '#FFFFFF', opacity: customIsDark ? 0.16 : 0.68 },
      rimBottom: { color: '#FFFFFF', opacity: 0 },
      pillBackground: withAlpha(theme.primaryColour, customIsDark ? 0.2 : 0.12),
      pillBorder: withAlpha(theme.primaryColour, customIsDark ? 0.28 : 0.18),
      pillSheenTop: { color: '#FFFFFF', opacity: customIsDark ? 0.08 : 0.4 },
      pillSheenBottom: { color: '#FFFFFF', opacity: 0 },
      activeTint: theme.primaryColour,
      inactiveTintHex: theme.navBarTextColor,
      inactiveTintOpacity: inactiveOpacity,
      inactiveLabelColor: withAlpha(theme.navBarTextColor, inactiveOpacity),
      badgeBg: customIsDark ? '#FF453A' : '#FF3B30',
      badgeBorder: withAlpha(theme.navBarBackgroundColor, 0.96),
      barShadow:
        Platform.select<ViewStyle>({
          ios: {
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: customIsDark ? 10 : 8 },
            shadowOpacity: customIsDark ? 0.42 : 0.12,
            shadowRadius: customIsDark ? 24 : 20,
          },
          android: { elevation: 10 },
          default: {},
        }) ?? {},
      pillShadow:
        Platform.select<ViewStyle>({
          ios: {
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: customIsDark ? 0.2 : 0.05,
            shadowRadius: 4,
          },
          android: { elevation: 0 },
          default: {},
        }) ?? {},
    };
  }

  if (theme.isDark) {
    // Synced to Timely's warm charcoal dark palette (#151414 canvas / #201E1F layer-2 / #E5E5E5 text)
    const inactiveOpacity = isDarkContrast ? 0.84 : 0.6;
    const inactiveHex = isDarkContrast ? '#FAFAFA' : '#E5E5E5';
    return {
      barBackground: isDarkContrast
        ? 'rgba(18, 17, 17, 0.96)'
        : 'rgba(26, 24, 25, 0.92)',
      barBorder: isDarkContrast
        ? 'rgba(255, 255, 255, 0.24)'
        : 'rgba(255, 255, 255, 0.12)',
      barBorderWidth: isDarkContrast ? 1 : 0.75,
      sheenTop: { color: '#FFFFFF', opacity: isDarkContrast ? 0.05 : 0.06 },
      sheenMid: { color: '#FFFFFF', opacity: isDarkContrast ? 0.01 : 0.015 },
      sheenBottom: { color: '#000000', opacity: 0.08 },
      rimTop: { color: '#FFFFFF', opacity: isDarkContrast ? 0.22 : 0.16 },
      rimBottom: { color: '#FFFFFF', opacity: 0 },
      pillBackground: isDarkContrast
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(255, 255, 255, 0.10)',
      pillBorder: isDarkContrast
        ? 'rgba(255, 255, 255, 0.22)'
        : 'rgba(255, 255, 255, 0.09)',
      pillSheenTop: { color: '#FFFFFF', opacity: isDarkContrast ? 0.08 : 0.07 },
      pillSheenBottom: { color: '#FFFFFF', opacity: 0 },
      activeTint: PrimaryScale[90],
      inactiveTintHex: inactiveHex,
      inactiveTintOpacity: inactiveOpacity,
      inactiveLabelColor: withAlpha(inactiveHex, inactiveOpacity),
      badgeBg: '#FF453A',
      badgeBorder: isDarkContrast ? '#141313' : '#201E1F',
      barShadow:
        Platform.select<ViewStyle>({
          ios: {
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.48,
            shadowRadius: 24,
          },
          android: { elevation: 12 },
          default: {},
        }) ?? {},
      pillShadow:
        Platform.select<ViewStyle>({
          ios: {
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.22,
            shadowRadius: 3,
          },
          android: { elevation: 0 },
          default: {},
        }) ?? {},
    };
  }

  // Synced to Timely's neutral light palette (#FFFFFF / #F5F5F5 / #3A3A3A)
  const inactiveOpacity = isLightContrast ? 0.86 : 0.62;
  const inactiveHex = isLightContrast ? '#262626' : '#3A3A3A';
  return {
    barBackground: isLightContrast
      ? 'rgba(250, 250, 250, 0.98)'
      : 'rgba(248, 248, 250, 0.97)',
    barBorder: isLightContrast ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.08)',
    barBorderWidth: isLightContrast ? 1 : 0.75,
    sheenTop: { color: '#FFFFFF', opacity: 0.45 },
    sheenMid: { color: '#FFFFFF', opacity: 0.12 },
    sheenBottom: { color: '#FFFFFF', opacity: 0.02 },
    rimTop: { color: '#FFFFFF', opacity: 0.78 },
    rimBottom: { color: '#FFFFFF', opacity: 0 },
    pillBackground: isLightContrast ? '#FFFFFF' : 'rgba(255, 255, 255, 0.96)',
    pillBorder: isLightContrast
      ? 'rgba(0, 0, 0, 0.16)'
      : 'rgba(0, 0, 0, 0.06)',
    pillSheenTop: { color: '#FFFFFF', opacity: 0.6 },
    pillSheenBottom: { color: '#FFFFFF', opacity: 0 },
    activeTint: theme.primaryColour,
    inactiveTintHex: inactiveHex,
    inactiveTintOpacity: inactiveOpacity,
    inactiveLabelColor: withAlpha(inactiveHex, inactiveOpacity),
    badgeBg: '#FF3B30',
    badgeBorder: '#FFFFFF',
    barShadow:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.11,
          shadowRadius: 20,
        },
        android: { elevation: 10 },
        default: {},
      }) ?? {},
    pillShadow:
      Platform.select<ViewStyle>({
        ios: {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 6,
        },
        android: { elevation: 2 },
        default: {},
      }) ?? {},
  };
}

/**
 * Unified 24×24 SF-Symbols-inspired icons with matched optical weight and
 * outlined (inactive) / filled (active) silhouettes for seamless crossfade.
 */
const NativeTabGlyph: React.FC<{
  tabName: keyof HomeTabParamList;
  size: number;
  color: string;
  filled: boolean;
  FallbackIcon?: React.FC<any>;
}> = ({ tabName, size, color, filled, FallbackIcon }) => {
  switch (tabName) {
    case 'Home':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {filled ? (
            <>
              <Rect x={2.75} y={2.75} width={8.25} height={8.25} rx={2.3} fill={color} />
              <Rect x={13} y={2.75} width={8.25} height={8.25} rx={2.3} fill={color} />
              <Rect x={2.75} y={13} width={8.25} height={8.25} rx={2.3} fill={color} />
              <Rect x={13} y={13} width={8.25} height={8.25} rx={2.3} fill={color} />
            </>
          ) : (
            <>
              <Rect
                x={3.25}
                y={3.25}
                width={7.5}
                height={7.5}
                rx={2.1}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
                strokeLinejoin="round"
              />
              <Rect
                x={13.25}
                y={3.25}
                width={7.5}
                height={7.5}
                rx={2.1}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
                strokeLinejoin="round"
              />
              <Rect
                x={3.25}
                y={13.25}
                width={7.5}
                height={7.5}
                rx={2.1}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
                strokeLinejoin="round"
              />
              <Rect
                x={13.25}
                y={13.25}
                width={7.5}
                height={7.5}
                rx={2.1}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
                strokeLinejoin="round"
              />
            </>
          )}
        </Svg>
      );

    case 'Issues':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {filled ? (
            <Path
              d={ISSUES_CIRCLE_FILLED_EVENODD_PATH}
              fill={color}
              fillRule="evenodd"
              clipRule="evenodd"
            />
          ) : (
            <>
              <Circle
                cx={12}
                cy={12}
                r={9.15}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
              />
              <Path
                d="M8.5 12.25L10.9 14.65L15.6 9.65"
                stroke={color}
                strokeWidth={STROKE_WIDTH}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}
        </Svg>
      );

    case 'Chat':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {filled ? (
            <Path d={CHAT_BUBBLE_PATH} fill={color} />
          ) : (
            <Path
              d={CHAT_BUBBLE_PATH}
              stroke={color}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </Svg>
      );

    case 'Settings':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {filled ? (
            <Path
              d={`${SETTINGS_GEAR_PATH}${SETTINGS_GEAR_HOLE_PATH}`}
              fill={color}
              fillRule="evenodd"
              clipRule="evenodd"
            />
          ) : (
            <>
              <Path
                d={SETTINGS_GEAR_PATH}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
                strokeLinejoin="round"
              />
              <Circle
                cx={12}
                cy={12}
                r={3.15}
                stroke={color}
                strokeWidth={STROKE_WIDTH}
              />
            </>
          )}
        </Svg>
      );

    default:
      return FallbackIcon ? (
        <FallbackIcon width={size} height={size} color={color} />
      ) : null;
  }
};

const FloatingTabItem: React.FC<{
  tabName: keyof HomeTabParamList;
  label: string;
  FallbackIcon?: React.FC<any>;
  iconSize: number;
  focused: boolean;
  isHighlighted: boolean;
  activeTint: string;
  inactiveTintHex: string;
  inactiveTintOpacity: number;
  inactiveLabelColor: string;
  badgeColor: string;
  badgeBorderColor: string;
  badgeCount: number;
  reduceMotion: boolean;
  onPress: () => void;
}> = ({
  tabName,
  label,
  FallbackIcon,
  iconSize,
  focused,
  isHighlighted,
  activeTint,
  inactiveTintHex,
  inactiveTintOpacity,
  inactiveLabelColor,
  badgeColor,
  badgeBorderColor,
  badgeCount,
  reduceMotion,
  onPress,
}) => {
  const focusProgress = useRef(
    new Animated.Value(isHighlighted ? 1 : 0),
  ).current;
  const iconScale = useRef(new Animated.Value(focused ? 1.04 : 1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const iconLift = useRef(new Animated.Value(0)).current;
  const iconRotate = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.5)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const labelScale = useRef(new Animated.Value(1)).current;
  const badgeScale = useRef(new Animated.Value(badgeCount > 0 ? 1 : 0)).current;

  const prevFocusedRef = useRef(focused);
  const prevBadgeCountRef = useRef(badgeCount);
  const gearStepRef = useRef(0);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const pressAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const combinedScale = useMemo(
    () => Animated.multiply(iconScale, pressScale),
    [iconScale, pressScale],
  );

  const outlineOpacity = useMemo(
    () =>
      focusProgress.interpolate({
        inputRange: [0, 1],
        outputRange: [inactiveTintOpacity, 0],
      }),
    [focusProgress, inactiveTintOpacity],
  );

  const rotateOutput = useMemo(
    () =>
      tabName === 'Settings'
        ? iconRotate.interpolate({
            inputRange: [0, 1],
            outputRange: ['0deg', '90deg'],
          })
        : iconRotate.interpolate({
            inputRange: [-1, 1],
            outputRange: ['-90deg', '90deg'],
          }),
    [iconRotate, tabName],
  );

  const playActivationAnimation = useCallback(() => {
    activeAnimRef.current?.stop();

    if (reduceMotion) {
      haloOpacity.setValue(0);
      haloScale.setValue(0.5);
      iconScale.setValue(1);
      iconLift.setValue(0);
      labelScale.setValue(1);
      if (tabName !== 'Settings') {
        iconRotate.setValue(0);
      }
      return;
    }

    haloScale.setValue(0.55);
    haloOpacity.setValue(0.18);

    const haloAnim = Animated.parallel([
      Animated.timing(haloScale, {
        toValue: 1.55,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(haloOpacity, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);

    const scalePop = Animated.sequence([
      Animated.timing(iconScale, {
        toValue: 0.86,
        duration: 70,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(iconScale, {
        toValue: 1.14,
        speed: 32,
        bounciness: 12,
        useNativeDriver: true,
      }),
      Animated.spring(iconScale, {
        toValue: 1.04,
        speed: 22,
        bounciness: 8,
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
      // Smooth gear quarter-turn on each activation
      gearStepRef.current += 1;
      iconSignature = Animated.spring(iconRotate, {
        toValue: gearStepRef.current,
        speed: 14,
        bounciness: 9,
        useNativeDriver: true,
      });
    } else if (tabName === 'Chat') {
      // Smooth chat bubble hop & playful wobble
      iconLift.setValue(0);
      iconRotate.setValue(0);
      iconSignature = Animated.parallel([
        Animated.sequence([
          Animated.timing(iconLift, {
            toValue: -3.5,
            duration: 105,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(iconLift, {
            toValue: 0,
            speed: 20,
            bounciness: 12,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(iconRotate, {
            toValue: -0.12,
            duration: 75,
            useNativeDriver: true,
          }),
          Animated.timing(iconRotate, {
            toValue: 0.1,
            duration: 85,
            useNativeDriver: true,
          }),
          Animated.spring(iconRotate, {
            toValue: 0,
            speed: 22,
            bounciness: 10,
            useNativeDriver: true,
          }),
        ]),
      ]);
    } else if (tabName === 'Issues') {
      // Crisp check-circle lift & tilt
      iconLift.setValue(0);
      iconRotate.setValue(0);
      iconSignature = Animated.parallel([
        Animated.sequence([
          Animated.timing(iconLift, {
            toValue: -2.5,
            duration: 95,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(iconLift, {
            toValue: 0,
            speed: 22,
            bounciness: 10,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(iconRotate, {
            toValue: -0.11,
            duration: 80,
            useNativeDriver: true,
          }),
          Animated.spring(iconRotate, {
            toValue: 0,
            speed: 20,
            bounciness: 12,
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
            toValue: -3,
            duration: 100,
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
            toValue: -0.06,
            duration: 70,
            useNativeDriver: true,
          }),
          Animated.spring(iconRotate, {
            toValue: 0,
            speed: 24,
            bounciness: 9,
            useNativeDriver: true,
          }),
        ]),
      ]);
    }

    const combined = Animated.parallel([
      haloAnim,
      scalePop,
      labelPop,
      iconSignature,
    ]);
    activeAnimRef.current = combined;
    combined.start(({ finished }) => {
      if (finished) {
        haloOpacity.setValue(0);
        haloScale.setValue(0.5);
      }
    });
  }, [
    haloOpacity,
    haloScale,
    iconLift,
    iconRotate,
    iconScale,
    labelScale,
    reduceMotion,
    tabName,
  ]);

  const resetToUnfocused = useCallback(() => {
    activeAnimRef.current?.stop();
    pressAnimRef.current?.stop();

    // Immediately clear halo so an interrupted activation never leaves a stuck circle
    haloOpacity.setValue(0);
    haloScale.setValue(0.5);

    if (reduceMotion) {
      iconScale.setValue(1);
      pressScale.setValue(1);
      iconLift.setValue(0);
      labelScale.setValue(1);
      if (tabName !== 'Settings') {
        iconRotate.setValue(0);
      }
      return;
    }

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
  }, [
    haloOpacity,
    haloScale,
    iconLift,
    iconRotate,
    iconScale,
    labelScale,
    pressScale,
    reduceMotion,
    tabName,
  ]);

  useEffect(() => {
    if (reduceMotion) {
      focusProgress.setValue(isHighlighted ? 1 : 0);
      return;
    }
    const anim = Animated.timing(focusProgress, {
      toValue: isHighlighted ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [focusProgress, isHighlighted, reduceMotion]);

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
    const hadBadge = prevBadgeCountRef.current > 0;
    const hasBadge = badgeCount > 0;
    prevBadgeCountRef.current = badgeCount;
    if (hasBadge && !hadBadge) {
      if (reduceMotion) {
        badgeScale.setValue(1);
      } else {
        badgeScale.setValue(0.6);
        Animated.spring(badgeScale, {
          toValue: 1,
          tension: 320,
          friction: 18,
          useNativeDriver: true,
        }).start();
      }
    } else if (!hasBadge && hadBadge) {
      badgeScale.setValue(0);
    }
  }, [badgeCount, badgeScale, reduceMotion]);

  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
      pressAnimRef.current?.stop();
    };
  }, []);

  const handlePressIn = () => {
    if (reduceMotion) {
      return;
    }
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
    if (reduceMotion) {
      pressScale.setValue(1);
      return;
    }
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
    if (focused) {
      playActivationAnimation();
    }
    onPress();
  };

  const labelColor = isHighlighted ? activeTint : inactiveLabelColor;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
      style={styles.tabItem}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
    >
      <View style={styles.tabInner}>
        <View style={styles.iconStage}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.iconHalo,
              focused
                ? { backgroundColor: activeTint }
                : styles.iconHaloTransparent,
              {
                opacity: haloOpacity,
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.iconGlyphWrap,
              {
                transform: [
                  { translateY: iconLift },
                  { scale: combinedScale },
                  { rotate: rotateOutput },
                ],
              },
            ]}
          >
            <Animated.View
              style={[styles.iconLayer, { opacity: outlineOpacity }]}
            >
              <NativeTabGlyph
                tabName={tabName}
                size={iconSize}
                color={inactiveTintHex}
                filled={false}
                FallbackIcon={FallbackIcon}
              />
            </Animated.View>
            <Animated.View
              style={[styles.iconLayer, { opacity: focusProgress }]}
            >
              <NativeTabGlyph
                tabName={tabName}
                size={iconSize}
                color={activeTint}
                filled
                FallbackIcon={FallbackIcon}
              />
            </Animated.View>
          </Animated.View>
          {badgeCount > 0 ? (
            <Animated.View
              style={[
                styles.badge,
                {
                  backgroundColor: badgeColor,
                  borderColor: badgeBorderColor,
                  transform: [{ translateY: iconLift }, { scale: badgeScale }],
                },
              ]}
            >
              <Text style={styles.badgeText} allowFontScaling={false}>
                {badgeCount > 99 ? '99+' : String(badgeCount)}
              </Text>
            </Animated.View>
          ) : null}
        </View>
        <Animated.View style={{ transform: [{ scale: labelScale }] }}>
          <Text
            numberOfLines={1}
            allowFontScaling={false}
            style={[
              styles.tabLabel,
              isHighlighted ? styles.tabLabelActive : styles.tabLabelInactive,
              { color: labelColor },
            ]}
          >
            {label}
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  );
};

const FloatingTabBar: React.FC<
  Pick<BottomTabBarProps, 'state' | 'navigation'> & {
    theme: ReturnType<typeof useTheme>;
    bottomInset: number;
    leftInset: number;
    rightInset: number;
  }
> = ({ state, navigation, theme, bottomInset, leftInset, rightInset }) => {
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const userId = useAppSelector(s => s.profile.userProfile.id);
  const unreadChatMap = useAppSelector(s => s.chat.unreadCounts);
  const [barWidth, setBarWidth] = useState(0);
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const indicatorX = useRef(new Animated.Value(0)).current;
  const indicatorLift = useRef(new Animated.Value(1)).current;
  const tabBarRef = useRef<ComponentRef<typeof View>>(null);
  const tabBarLeft = useRef(0);
  const hasPositionedRef = useRef(false);
  const scrubIndexRef = useRef<number | null>(null);

  const rawId = useId();
  const idPrefix = useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const themeKey = `${theme.theme}-${theme.isDark ? 'd' : 'l'}-${
    theme.navBarBackgroundColor
  }`.replace(/[^a-zA-Z0-9_-]/g, '');
  const barSheenId = `${idPrefix}-${themeKey}-barSheen`;
  const barRimId = `${idPrefix}-${themeKey}-barRim`;
  const pillSheenId = `${idPrefix}-${themeKey}-pillSheen`;

  const palette = useMemo(() => getTabBarPalette(theme), [theme]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (mounted) {
          setReduceMotion(enabled);
        }
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      enabled => setReduceMotion(enabled),
    );
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const focusedRouteName = state.routes[state.index]?.name;
  const focusedIndex = VISIBLE_TABS.findIndex(
    name => name === focusedRouteName,
  );
  const selectedIndex = focusedIndex >= 0 ? focusedIndex : 0;
  const activeVisualIndex = scrubIndex ?? selectedIndex;

  const barInnerWidth =
    barWidth > 0
      ? Math.max(0, barWidth - palette.barBorderWidth * 2 - BAR_PADDING_H * 2)
      : 0;
  const itemWidth =
    barInnerWidth > 0 ? barInnerWidth / VISIBLE_TABS.length : 0;
  const innerBarHeight = BAR_HEIGHT - palette.barBorderWidth * 2;
  const innerBarRadius = BAR_RADIUS - palette.barBorderWidth;
  const activePillHeight = innerBarHeight - BAR_PADDING_V * 2;

  const totalUnreadChat = Object.values(unreadChatMap).reduce(
    (sum, count) => sum + (count > 0 ? count : 0),
    0,
  );

  const updateScrubIndex = useCallback((next: number | null) => {
    if (scrubIndexRef.current !== next) {
      scrubIndexRef.current = next;
      setScrubIndex(next);
    }
  }, []);

  const measureBarLeft = useCallback(() => {
    tabBarRef.current?.measureInWindow(x => {
      tabBarLeft.current = x;
    });
  }, []);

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

  const animateIndicatorTo = useCallback(
    (index: number) => {
      if (itemWidth <= 0) {
        return;
      }
      const target = index * itemWidth;
      if (reduceMotion) {
        indicatorX.setValue(target);
        return;
      }
      Animated.spring(indicatorX, {
        toValue: target,
        useNativeDriver: true,
        tension: 250,
        friction: 26,
      }).start();
    },
    [indicatorX, itemWidth, reduceMotion],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          itemWidth > 0 &&
          Math.abs(gesture.dx) > 7 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          measureBarLeft();
          if (!reduceMotion) {
            Animated.spring(indicatorLift, {
              toValue: 1.045,
              useNativeDriver: true,
              tension: 320,
              friction: 22,
            }).start();
          }
        },
        onPanResponderMove: (_, gesture) => {
          if (itemWidth <= 0) {
            return;
          }
          const rawX =
            gesture.moveX -
            tabBarLeft.current -
            palette.barBorderWidth -
            BAR_PADDING_H -
            itemWidth / 2;
          const maxX = itemWidth * (VISIBLE_TABS.length - 1);
          // Subtle iOS rubber-band resistance beyond first/last tab
          let dampedX = rawX;
          if (rawX < 0) {
            dampedX = rawX * 0.16;
          } else if (rawX > maxX) {
            dampedX = maxX + (rawX - maxX) * 0.16;
          }
          indicatorX.setValue(dampedX);

          const clamped = Math.max(0, Math.min(maxX, rawX));
          const hovered = Math.max(
            0,
            Math.min(VISIBLE_TABS.length - 1, Math.round(clamped / itemWidth)),
          );
          updateScrubIndex(hovered);
        },
        onPanResponderRelease: (_, gesture) => {
          if (itemWidth <= 0) {
            updateScrubIndex(null);
            return;
          }
          const pointerX = gesture.moveX || gesture.x0 + gesture.dx;
          const maxX = itemWidth * (VISIBLE_TABS.length - 1);
          const rawX =
            pointerX -
            tabBarLeft.current -
            palette.barBorderWidth -
            BAR_PADDING_H -
            itemWidth / 2;
          const clamped = Math.max(0, Math.min(maxX, rawX));
          const index = Math.max(
            0,
            Math.min(VISIBLE_TABS.length - 1, Math.round(clamped / itemWidth)),
          );
          updateScrubIndex(null);
          Animated.spring(indicatorLift, {
            toValue: 1,
            useNativeDriver: true,
            tension: 300,
            friction: 24,
          }).start();
          animateIndicatorTo(index);
          selectTab(VISIBLE_TABS[index]);
        },
        onPanResponderTerminate: () => {
          updateScrubIndex(null);
          Animated.spring(indicatorLift, {
            toValue: 1,
            useNativeDriver: true,
            tension: 300,
            friction: 24,
          }).start();
          animateIndicatorTo(selectedIndex);
        },
      }),
    [
      animateIndicatorTo,
      indicatorLift,
      indicatorX,
      itemWidth,
      measureBarLeft,
      palette.barBorderWidth,
      reduceMotion,
      selectTab,
      selectedIndex,
      updateScrubIndex,
    ],
  );

  useEffect(() => {
    if (itemWidth <= 0) {
      return;
    }
    const target = selectedIndex * itemWidth;
    if (!hasPositionedRef.current || reduceMotion) {
      hasPositionedRef.current = true;
      indicatorX.setValue(target);
      return;
    }
    const animation = Animated.spring(indicatorX, {
      toValue: target,
      useNativeDriver: true,
      tension: 250,
      friction: 26,
    });
    animation.start();
    return () => animation.stop();
  }, [indicatorX, itemWidth, reduceMotion, selectedIndex]);

  const indicatorScaleX = useMemo(
    () =>
      indicatorLift.interpolate({
        inputRange: [1, 1.045],
        outputRange: [1, 1.03],
      }),
    [indicatorLift],
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarContainer,
        {
          paddingBottom: bottomInset,
          paddingLeft: leftInset,
          paddingRight: rightInset,
        },
      ]}
    >
      <View
        ref={tabBarRef}
        {...panResponder.panHandlers}
        onLayout={event => {
          const nextWidth = event.nativeEvent.layout.width;
          setBarWidth(nextWidth);
          measureBarLeft();
        }}
        style={[styles.tabBarShadowWrap, palette.barShadow]}
      >
        <View
          style={[
            styles.tabBar,
            {
              backgroundColor: palette.barBackground,
              borderColor: palette.barBorder,
              borderWidth: palette.barBorderWidth,
            },
          ]}
        >
          {/* Frosted glass surface sheen & top specular rim */}
          {barInnerWidth > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.glassOverlayClip,
                { borderRadius: innerBarRadius },
              ]}
            >
              <Svg
                key={`bar-${themeKey}`}
                width={barWidth - palette.barBorderWidth * 2}
                height={innerBarHeight}
              >
                <Defs>
                  <LinearGradient id={barSheenId} x1="0" y1="0" x2="0" y2="1">
                    <Stop
                      offset="0"
                      stopColor={palette.sheenTop.color}
                      stopOpacity={palette.sheenTop.opacity}
                    />
                    <Stop
                      offset="0.45"
                      stopColor={palette.sheenMid.color}
                      stopOpacity={palette.sheenMid.opacity}
                    />
                    <Stop
                      offset="1"
                      stopColor={palette.sheenBottom.color}
                      stopOpacity={palette.sheenBottom.opacity}
                    />
                  </LinearGradient>
                  <LinearGradient id={barRimId} x1="0" y1="0" x2="0" y2="1">
                    <Stop
                      offset="0"
                      stopColor={palette.rimTop.color}
                      stopOpacity={palette.rimTop.opacity}
                    />
                    <Stop
                      offset="0.38"
                      stopColor={palette.rimBottom.color}
                      stopOpacity={palette.rimBottom.opacity}
                    />
                  </LinearGradient>
                </Defs>
                <Rect
                  x={0}
                  y={0}
                  width={barWidth - palette.barBorderWidth * 2}
                  height={innerBarHeight}
                  rx={innerBarRadius}
                  fill={`url(#${barSheenId})`}
                />
                <Rect
                  x={0.5}
                  y={0.5}
                  width={barWidth - palette.barBorderWidth * 2 - 1}
                  height={innerBarHeight - 1}
                  rx={innerBarRadius - 0.5}
                  fill="none"
                  stroke={`url(#${barRimId})`}
                  strokeWidth={1}
                />
              </Svg>
            </View>
          ) : null}

          {/* Sliding elevated selection lens pill */}
          {itemWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.activeIndicator,
                palette.pillShadow,
                {
                  width: itemWidth,
                  height: activePillHeight,
                  borderRadius: ACTIVE_PILL_RADIUS,
                  backgroundColor: palette.pillBackground,
                  borderColor: palette.pillBorder,
                  transform: [
                    { translateX: indicatorX },
                    { scaleX: indicatorScaleX },
                    { scaleY: indicatorLift },
                  ],
                },
              ]}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.glassOverlayClip,
                  { borderRadius: ACTIVE_PILL_RADIUS - StyleSheet.hairlineWidth },
                ]}
              >
                <Svg
                  key={`pill-${themeKey}`}
                  width={itemWidth}
                  height={activePillHeight}
                >
                  <Defs>
                    <LinearGradient
                      id={pillSheenId}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <Stop
                        offset="0"
                        stopColor={palette.pillSheenTop.color}
                        stopOpacity={palette.pillSheenTop.opacity}
                      />
                      <Stop
                        offset="0.55"
                        stopColor={palette.pillSheenBottom.color}
                        stopOpacity={palette.pillSheenBottom.opacity}
                      />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    x={0}
                    y={0}
                    width={itemWidth}
                    height={activePillHeight}
                    rx={ACTIVE_PILL_RADIUS}
                    fill={`url(#${pillSheenId})`}
                  />
                </Svg>
              </View>
            </Animated.View>
          ) : null}

          {state.routes
            .filter(route => VISIBLE_TABS.some(name => name === route.name))
            .map(route => {
              const tabIdx = VISIBLE_TABS.findIndex(name => name === route.name);
              const focused = VISIBLE_TABS[selectedIndex] === route.name;
              const isHighlighted = activeVisualIndex === tabIdx;
              const cfg = TAB_CONFIG.find(item => item.name === route.name);
              if (!cfg) {
                return null;
              }
              const badgeCount = route.name === 'Chat' ? totalUnreadChat : 0;

              return (
                <FloatingTabItem
                  key={route.key}
                  tabName={cfg.name}
                  label={cfg.label}
                  FallbackIcon={cfg.Icon}
                  iconSize={cfg.iconSize ?? ICON_SIZE}
                  focused={focused}
                  isHighlighted={isHighlighted}
                  activeTint={palette.activeTint}
                  inactiveTintHex={palette.inactiveTintHex}
                  inactiveTintOpacity={palette.inactiveTintOpacity}
                  inactiveLabelColor={palette.inactiveLabelColor}
                  badgeColor={palette.badgeBg}
                  badgeBorderColor={palette.badgeBorder}
                  badgeCount={badgeCount}
                  reduceMotion={reduceMotion}
                  onPress={() => selectTab(route.name)}
                />
              );
            })}
        </View>
      </View>
    </View>
  );
};

export const HomeTabs: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Float comfortably above the home indicator on Face ID devices while preserving
  // balanced breathing room on Home-button devices.
  const bottomInset =
    insets.bottom > 0 ? Math.max(insets.bottom - 10, 14) : 12;
  const leftInset = Math.max(insets.left, 20);
  const rightInset = Math.max(insets.right, 20);

  const renderTabBar = useCallback(
    (props: BottomTabBarProps) => (
      <FloatingTabBar
        {...props}
        theme={theme}
        bottomInset={bottomInset}
        leftInset={leftInset}
        rightInset={rightInset}
      />
    ),
    [bottomInset, leftInset, rightInset, theme],
  );

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false, animation: 'fade' }}
      tabBar={renderTabBar}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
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
    alignItems: 'center',
    paddingTop: 8,
  },
  tabBarShadowWrap: {
    width: '100%',
    maxWidth: BAR_MAX_WIDTH,
    borderRadius: BAR_RADIUS,
    backgroundColor: 'transparent',
  },
  tabBar: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    height: BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    paddingHorizontal: BAR_PADDING_H,
    paddingVertical: BAR_PADDING_V,
  },
  glassOverlayClip: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  activeIndicator: {
    position: 'absolute',
    top: BAR_PADDING_V,
    left: BAR_PADDING_H,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tabItem: {
    position: 'relative',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: BAR_HEIGHT - BAR_PADDING_V * 2,
    zIndex: 1,
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconStage: {
    position: 'relative',
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHalo: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  iconHaloTransparent: {
    backgroundColor: 'transparent',
  },
  iconGlyphWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  iconLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontFamily: TAB_LABEL_FONT_FAMILY,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.1,
    marginTop: 3,
    includeFontPadding: false,
    textAlign: 'center',
  },
  tabLabelActive: {
    fontWeight: '600',
  },
  tabLabelInactive: {
    fontWeight: '500',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -9,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    paddingHorizontal: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  badgeText: {
    fontFamily: TAB_LABEL_FONT_FAMILY,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
    textAlign: 'center',
  },
});
