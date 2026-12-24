import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, Plus, Search, Timer } from 'lucide-react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { ImageAssets, SvgAssets } from '../../assets';
import { MemberAvatar } from '../../components/Avatar';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { ShimmerBox } from '../../components/ShimmerLoader';
import { RecentActivitySection } from '../../components/RecentActivitySection';
import { GlobalSearchSheet } from '../../sheets/GlobalSearchSheet';
import { WorkspaceSwitcherSheet } from '../../sheets/WorkspaceSwitcherSheet';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { getPaletteColor } from '../../theme/colors';
import {
  fetchDashboard,
  fetchIssuesClosedByMonth,
  fetchWorkspaces,
} from '../../store/slices/workspaceSlice';
import { fetchProjects } from '../../store/slices/projectsSlice';
import { fetchUserActivity } from '../../store/slices/profileSlice';
import { Role, StateEnum } from '../../types/enums';
import { MONTH_LIST, formatMonthDay } from '../../utils/timeManager';
import type { HomeTabParamList, RootStackParamList } from '../../navigation/types';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<HomeTabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const STAT_ROWS = [
  [
    { label: 'Tickets assigned to you', key: 'assigned_issues_count' },
    { label: 'Pending Tickets', key: 'pending_issues_count' },
  ],
  [
    { label: 'Completed Tickets', key: 'completed_issues_count' },
    { label: 'Due by this week', key: 'issues_due_week_count' },
  ],
] as const;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const STATE_GROUP_COLORS: Record<string, string> = {
  backlog: '#D4D4D8',
  unstarted: '#3F76FF',
  started: '#F59E0B',
  completed: '#09A953',
  done: '#96CE98',
  testing: '#1E64A2',
  cancelled: '#EF4444',
};

const CLOSED_LINE_COLOR = '#E879F9';
const WEEK_LABELS = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5'];

function capitalizeLabel(value?: string | null): string {
  const s = String(value ?? '').trim();
  if (!s) {
    return 'State';
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function getOverdueDaysLabel(dateStr?: string | null): string {
  if (!dateStr) {
    return '0d';
  }
  const dateOnlyMatch = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const target = dateOnlyMatch
    ? new Date(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3]),
    )
    : new Date(dateStr);
  if (Number.isNaN(target.getTime())) {
    return '0d';
  }
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.max(
    0,
    Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)),
  );
  return `${diffDays}d`;
}

function extractWeeklyClosedCounts(completedIssues: any[]): number[] {
  const counts = [0, 0, 0, 0, 0];
  if (!Array.isArray(completedIssues) || completedIssues.length === 0) {
    return counts;
  }

  const hasExplicitWeek = completedIssues.some(
    item =>
      item &&
      typeof item === 'object' &&
      (item.week_in_month != null || item.week != null),
  );
  if (hasExplicitWeek) {
    const usesZeroIndex = completedIssues.some(
      item => Number(item?.week_in_month ?? item?.week) === 0,
    );
    for (const item of completedIssues) {
      const rawWeek = Number(item?.week_in_month ?? item?.week);
      if (Number.isNaN(rawWeek)) {
        continue;
      }
      const idx = usesZeroIndex ? rawWeek : rawWeek - 1;
      if (idx >= 0 && idx < counts.length) {
        counts[idx] = Number(
          item?.completed_count ?? item?.count ?? item?.total ?? 0,
        );
      }
    }
    return counts;
  }

  for (const item of completedIssues) {
    const dateVal = item?.completed_at ?? item?.updated_at ?? item?.created_at;
    if (!dateVal) {
      continue;
    }
    const parsed = new Date(dateVal);
    if (!Number.isNaN(parsed.getTime())) {
      const weekIdx = Math.min(4, Math.floor((parsed.getDate() - 1) / 7));
      counts[weekIdx] += 1;
    }
  }
  return counts;
}

interface StateSegment {
  label: string;
  count: number;
  color: string;
}

const IssuesByStateDonut: React.FC<{
  segments: StateSegment[];
  emptyTrackColor: string;
  cardBackgroundColor: string;
  animateIn: boolean;
}> = ({ segments, emptyTrackColor, cardBackgroundColor, animateIn }) => {
  const size = 124;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 46;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  const nonZero = segments.filter(s => s.count > 0);
  const total = nonZero.reduce((sum, s) => sum + s.count, 0);
  const segmentsKey = nonZero.map(s => `${s.label}:${s.count}`).join('|');

  const sweepProgress = useRef(new Animated.Value(0)).current;
  const entranceProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animateIn || total === 0) {
      return;
    }
    sweepProgress.setValue(0);
    entranceProgress.setValue(0);
    const anim = Animated.parallel([
      Animated.timing(sweepProgress, {
        toValue: 1,
        duration: 850,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(entranceProgress, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animateIn, total, segmentsKey, sweepProgress, entranceProgress]);

  if (total === 0) {
    return (
      <Svg width={size} height={size}>
        <Circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={emptyTrackColor}
          strokeWidth={strokeWidth}
        />
      </Svg>
    );
  }

  const gap = nonZero.length > 1 ? 1.5 : 0;
  let cumulative = 0;

  const coverDashOffset = sweepProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -circumference],
  });
  const chartScale = entranceProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1],
  });

  return (
    <Animated.View
      style={{
        opacity: entranceProgress,
        transform: [{ scale: chartScale }],
      }}>
      <Svg width={size} height={size}>
        {nonZero.map((seg, idx) => {
          const rawLen = (seg.count / total) * circumference;
          const dashLen = Math.max(1.5, rawLen - gap);
          const offset = -cumulative;
          cumulative += rawLen;

          return (
            <Circle
              key={`${seg.label}-${idx}`}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeDasharray={[dashLen, circumference]}
              strokeDashoffset={offset}
              rotation={-90}
              origin={`${cx}, ${cy}`}
            />
          );
        })}
        <AnimatedCircle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={cardBackgroundColor}
          strokeWidth={strokeWidth + 2}
          strokeDasharray={[circumference, circumference]}
          strokeDashoffset={coverDashOffset}
          rotation={-90}
          origin={`${cx}, ${cy}`}
        />
      </Svg>
    </Animated.View>
  );
};

const IssuesClosedLineChart: React.FC<{
  counts: number[];
  chartWidth: number;
  animateIn: boolean;
  animationKey: string;
}> = ({ counts, chartWidth, animateIn, animationKey }) => {
  const theme = useTheme();
  const height = 178;
  const leftPad = 30;
  const rightPad = 20;
  const topPad = 12;
  const bottomPad = 28;
  const plotW = Math.max(120, chartWidth - leftPad - rightPad);
  const plotH = height - topPad - bottomPad;
  const baselineY = topPad + plotH;

  const maxCount = Math.max(...counts, 0);
  const step = maxCount <= 10 ? 2 : Math.ceil(maxCount / 10) * 2;
  const yMax = step * 5;
  const yTicks = [0, step, step * 2, step * 3, step * 4, yMax];

  const xInset = 12;
  const usableW = Math.max(60, plotW - xInset * 2);
  const points = counts.map((count, idx) => {
    const x =
      leftPad +
      xInset +
      (counts.length > 1 ? (idx / (counts.length - 1)) * usableW : usableW / 2);
    const y = baselineY - (Math.min(count, yMax) / yMax) * plotH;
    return { x, y, count };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    totalLength += Math.hypot(dx, dy);
  }
  const safePathLength = Math.max(1, totalLength);

  const drawProgress = useRef(new Animated.Value(0)).current;
  const fadeProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animateIn) {
      return;
    }
    drawProgress.setValue(0);
    fadeProgress.setValue(0);
    const anim = Animated.parallel([
      Animated.timing(drawProgress, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(fadeProgress, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animateIn, animationKey, drawProgress, fadeProgress]);

  const strokeDashoffset = drawProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [safePathLength, 0],
  });
  const translateY = fadeProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <Animated.View
      style={{
        opacity: fadeProgress,
        transform: [{ translateY }],
      }}>
      <Svg width={chartWidth} height={height}>
        {yTicks.map(tick => {
          const y = baselineY - (tick / yMax) * plotH;
          return (
            <G key={`y-${tick}`}>
              <Line
                x1={leftPad}
                y1={y}
                x2={chartWidth - rightPad}
                y2={y}
                stroke={theme.borderSubtle00Color}
                strokeWidth={1}
              />
              <SvgText
                x={leftPad - 8}
                y={y + 4}
                fontSize={11}
                fill={theme.tertiaryTextColor}
                textAnchor="end">
                {String(tick)}
              </SvgText>
            </G>
          );
        })}

        <AnimatedPath
          d={linePath}
          fill="none"
          stroke={CLOSED_LINE_COLOR}
          strokeWidth={1.8}
          strokeDasharray={[safePathLength, safePathLength]}
          strokeDashoffset={strokeDashoffset}
        />

        {points.map((pt, idx) => {
          const start = Math.min(0.75, idx * 0.16);
          const end = Math.min(1, start + 0.25);
          const dotRadius = drawProgress.interpolate({
            inputRange: [0, start, end, 1],
            outputRange: [0, 0, 3.8, 3.8],
            extrapolate: 'clamp',
          });

          return (
            <G key={`pt-${idx}`}>
              <AnimatedCircle
                cx={pt.x}
                cy={pt.y}
                r={dotRadius}
                fill={CLOSED_LINE_COLOR}
              />
              <SvgText
                x={pt.x}
                y={baselineY + 18}
                fontSize={11}
                fill={theme.tertiaryTextColor}
                textAnchor="middle">
                {WEEK_LABELS[idx] ?? `Week ${idx + 1}`}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </Animated.View>
  );
};

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const profile = useAppSelector(s => s.profile.userProfile);
  const userActivity = useAppSelector(s => s.profile.userActivity);
  const userActivityState = useAppSelector(s => s.profile.userActivityState);
  const userActivityUserId = useAppSelector(s => s.profile.userActivityUserId);
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const role = useAppSelector(s => s.workspace.role);
  const dashboardData = useAppSelector(s => s.workspace.dashboardData);
  const dashboardState = useAppSelector(s => s.workspace.dashboardState);
  const issuesClosedByMonth = useAppSelector(
    s => s.workspace.issuesClosedByMonth,
  );
  const issuesClosedMonthState = useAppSelector(
    s => s.workspace.issuesClosedMonthState,
  );
  const selectedMonth = useAppSelector(s => s.workspace.selectedMonth);
  const projects = useAppSelector(s => s.projects.projects);
  const projectsStatus = useAppSelector(s => s.projects.projectsStatus);
  const webUrl = useAppSelector(s => s.config.data.webUrl);

  const [refreshing, setRefreshing] = useState(false);
  const [wsSheetOpen, setWsSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);
  const [chartContainerWidth, setChartContainerWidth] = useState(
    Math.max(240, windowWidth - 60),
  );
  const [stateChartVisible, setStateChartVisible] = useState(false);
  const [closedChartVisible, setClosedChartVisible] = useState(false);

  const scrollYRef = useRef(0);
  const scrollViewHeightRef = useRef(0);
  const stateSectionYRef = useRef<number | null>(null);
  const closedSectionYRef = useRef<number | null>(null);

  const updateChartVisibility = useCallback(() => {
    if (scrollViewHeightRef.current <= 0) {
      return;
    }
    const visibleBottom = scrollYRef.current + scrollViewHeightRef.current;
    if (
      stateSectionYRef.current !== null &&
      visibleBottom >= stateSectionYRef.current + 48
    ) {
      setStateChartVisible(true);
    }
    if (
      closedSectionYRef.current !== null &&
      visibleBottom >= closedSectionYRef.current + 48
    ) {
      setClosedChartVisible(true);
    }
  }, []);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollYRef.current = e.nativeEvent.contentOffset.y;
      updateChartVisibility();
    },
    [updateChartVisibility],
  );

  const userId = profile.id;

  useEffect(() => {
    if (selectedWorkspace.slug) {
      dispatch(fetchDashboard({ slug: selectedWorkspace.slug }));
      dispatch(
        fetchIssuesClosedByMonth({
          slug: selectedWorkspace.slug,
          month: selectedMonth,
        }),
      );
      if (userId) {
        dispatch(fetchUserActivity({ slug: selectedWorkspace.slug, userId }));
      }
    }
  }, [selectedWorkspace.slug, selectedMonth, userId, dispatch]);

  useFocusEffect(
    useCallback(() => {
      if (
        selectedWorkspace.slug &&
        userId &&
        userActivityUserId !== userId &&
        userActivityState !== StateEnum.loading
      ) {
        dispatch(fetchUserActivity({ slug: selectedWorkspace.slug, userId }));
      }
    }, [
      dispatch,
      selectedWorkspace.slug,
      userId,
      userActivityUserId,
      userActivityState,
    ]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        dispatch(
          fetchWorkspaces({
            lastWorkspaceId: profile.last_workspace_id,
            webUrl,
          }),
        ),
        selectedWorkspace.slug
          ? dispatch(fetchDashboard({ slug: selectedWorkspace.slug }))
          : Promise.resolve(),
        selectedWorkspace.slug
          ? dispatch(
            fetchIssuesClosedByMonth({
              slug: selectedWorkspace.slug,
              month: selectedMonth,
            }),
          )
          : Promise.resolve(),
        selectedWorkspace.slug && userId
          ? dispatch(fetchUserActivity({ slug: selectedWorkspace.slug, userId }))
          : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good evening';
  const isDay = hour >= 5 && hour < 19;
  const firstName = (profile.first_name || '').split(' ')[0];
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const overdueIssues = useMemo(() => {
    const raw: any[] = dashboardData.overdue_issues ?? [];
    const seen = new Set<string>();
    return raw.filter(issue => {
      if (!issue || typeof issue !== 'object') {
        return false;
      }
      const key = issue.id
        ? String(issue.id)
        : `${issue.project_id ?? issue.project ?? ''}-${issue.sequence_id ?? ''}-${issue.name ?? ''}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }, [dashboardData.overdue_issues]);
  const isAdminOrMember = role === Role.admin || role === Role.member;

  const stateSegments = useMemo<StateSegment[]>(() => {
    const stateDistribution: any[] = dashboardData.state_distribution ?? [];
    const mapped = stateDistribution.map((st, idx) => {
      const label = capitalizeLabel(st?.name ?? st?.state_group ?? 'State');
      const groupKey = String(st?.state_group ?? st?.name ?? '').toLowerCase();
      const color =
        st?.color ||
        st?.state__color ||
        STATE_GROUP_COLORS[groupKey] ||
        getPaletteColor(idx);
      return {
        label,
        count: Number(st?.state_count ?? 0),
        color,
      };
    });
    const nonZero = mapped.filter(s => s.count > 0);
    return nonZero.length > 0 ? nonZero : mapped;
  }, [dashboardData.state_distribution]);

  const weeklyClosedCounts = useMemo(
    () => extractWeeklyClosedCounts(issuesClosedByMonth.completed_issues ?? []),
    [issuesClosedByMonth.completed_issues],
  );

  const overdueHeaderBg = theme.isDark
    ? 'rgba(239, 68, 68, 0.14)'
    : '#FDF2F2';
  const isDashboardLoading =
    dashboardState === StateEnum.loading && !refreshing;
  const isClosedLoading =
    issuesClosedMonthState === StateEnum.loading && !refreshing;
  const isActivityForMe = Boolean(userId && userActivityUserId === userId);
  const visibleUserActivity = isActivityForMe ? userActivity : [];
  const isActivityLoading =
    !refreshing &&
    userActivityState !== StateEnum.error &&
    Boolean(selectedWorkspace.slug && userId) &&
    (!isActivityForMe ||
      userActivityState === StateEnum.loading ||
      userActivityState === StateEnum.empty);

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { borderBottomColor: theme.borderSubtle01Color },
        ]}>
        <TouchableOpacity
          onPress={() => setWsSheetOpen(true)}
          style={styles.wsBtn}>
          <MemberAvatar
            avatar={selectedWorkspace.logo}
            name={selectedWorkspace.name}
            size={34}
            index={0}
            style={styles.wsLogo}
          />
          <CustomText
            variant="H5"
            weight="Semibold"
            numberOfLines={1}
            style={styles.wsName}>
            {selectedWorkspace.name || 'Workspace'}
          </CustomText>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Create ticket"
            onPress={() => navigation.navigate('CreateIssue', {})}
            style={[
              styles.headerIconBtn,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            <Plus size={19} color={theme.primaryTextColor} />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={() => setSearchOpen(true)}
            style={[
              styles.headerIconBtn,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            <Search size={18} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        scrollEventThrottle={16}
        onLayout={e => {
          scrollViewHeightRef.current = e.nativeEvent.layout.height;
          updateChartVisibility();
        }}
        onScroll={handleScroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primaryColour}
          />
        }>
        {/* Greeting */}
        <View style={styles.greetingWrap}>
          <CustomText variant="H5" weight="Semibold" numberOfLines={1}>
            {firstName ? `${greeting}, ${firstName}` : greeting}
          </CustomText>
          <View style={styles.dateRow}>
            <Image
              source={isDay ? ImageAssets.sun : ImageAssets.moon}
              style={styles.sunIcon}
            />
            <CustomText
              variant="XSmall"
              weight="Medium"
              color={theme.placeholderTextColor}>
              {`${dateLabel}, ${timeLabel}`}
            </CustomText>
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open projects"
          onPress={() => {
            if (selectedWorkspace.slug) {
              dispatch(fetchProjects({ slug: selectedWorkspace.slug }));
            }
            navigation.navigate('Projects');
          }}
          style={[
            styles.projectsShortcut,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View
            style={[
              styles.projectsShortcutIcon,
              { backgroundColor: theme.primaryBackgroundSelectedColour },
            ]}>
            <SvgAssets.projects
              width={20}
              height={20}
              color={theme.primaryColour}
            />
          </View>
          <View style={styles.projectsShortcutText}>
            <CustomText variant="Small" weight="Semibold">
              Projects
            </CustomText>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              Browse and manage workspace projects
            </CustomText>
          </View>
          <ChevronDown
            size={18}
            color={theme.placeholderTextColor}
            style={styles.projectsShortcutChevron}
          />
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Open worklog"
          onPress={() => navigation.navigate('WorklogList')}
          style={[
            styles.projectsShortcut,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View
            style={[
              styles.projectsShortcutIcon,
              { backgroundColor: theme.primaryBackgroundSelectedColour },
            ]}>
            <Timer size={20} color={theme.primaryColour} />
          </View>
          <View style={styles.projectsShortcutText}>
            <CustomText variant="Small" weight="Semibold">
              Worklogs
            </CustomText>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              Track and manage logged working hours
            </CustomText>
          </View>
          <ChevronDown
            size={18}
            color={theme.placeholderTextColor}
            style={styles.projectsShortcutChevron}
          />
        </TouchableOpacity>

        {/* Empty Projects Callout */}
        {projects.length === 0 &&
          projectsStatus === StateEnum.success &&
          isAdminOrMember ? (
          <View
            style={[
              styles.createProjectCard,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText variant="H6" weight="Semibold">
              Create your first project
            </CustomText>
            <CustomText
              variant="Small"
              color={theme.placeholderTextColor}
              style={styles.mt6}>
              Organize tickets, cycles, and modules inside a project.
            </CustomText>
            <CustomButton
              text="Create Project"
              leftIcon={<Plus size={18} color="#FFFFFF" />}
              onPress={() => navigation.navigate('CreateProject')}
              style={styles.mt14}
            />
          </View>
        ) : null}

        {/* 2x2 Quick Info Grid */}
        <View style={styles.grid}>
          {STAT_ROWS.map((row, rowIdx) => (
            <View key={rowIdx} style={styles.gridRow}>
              {row.map(card => (
                <View
                  key={card.key}
                  style={[
                    styles.gridCard,
                    {
                      backgroundColor: theme.primaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  {isDashboardLoading ? (
                    <>
                      <ShimmerBox height={12} width="76%" borderRadius={4} />
                      <ShimmerBox
                        height={24}
                        width={44}
                        borderRadius={6}
                        style={styles.statSkeletonValue}
                      />
                    </>
                  ) : (
                    <>
                      <CustomText
                        variant="XSmall"
                        color={theme.tertiaryTextColor}
                        numberOfLines={1}>
                        {card.label}
                      </CustomText>
                      <CustomText
                        variant="H4"
                        weight="Bold"
                        color={theme.primaryTextColor}
                        style={styles.statValue}>
                        {String(dashboardData[card.key] ?? 0)}
                      </CustomText>
                    </>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>

        {/* Tickets by states */}
        <View
          style={styles.section}
          onLayout={e => {
            stateSectionYRef.current = e.nativeEvent.layout.y;
            updateChartVisibility();
          }}>
          <CustomText variant="Medium" weight="Semibold" style={styles.mb10}>
            Tickets by states
          </CustomText>
          <View
            style={[
              styles.box,
              styles.stateCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            {isDashboardLoading ? (
              <View style={styles.stateContentRow}>
                <View style={styles.donutSkeletonWrap}>
                  <ShimmerBox height={124} width={124} borderRadius={62} />
                  <View
                    style={[
                      styles.donutSkeletonHole,
                      { backgroundColor: theme.primaryBackgroundDefaultColor },
                    ]}
                  />
                </View>
                <View style={styles.stateLegendList}>
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <View key={`state-skeleton-${idx}`} style={styles.stateLegendRow}>
                      <View style={styles.stateLegendLeft}>
                        <ShimmerBox height={12} width={12} borderRadius={3} />
                        <ShimmerBox height={14} width="62%" borderRadius={4} />
                      </View>
                      <ShimmerBox height={14} width={24} borderRadius={4} />
                    </View>
                  ))}
                </View>
              </View>
            ) : stateSegments.length === 0 ? (
              <View style={styles.emptyCardContent}>
                <CustomText variant="Small" color={theme.placeholderTextColor}>
                  No state distribution data
                </CustomText>
              </View>
            ) : (
              <View style={styles.stateContentRow}>
                <IssuesByStateDonut
                  segments={stateSegments}
                  emptyTrackColor={theme.tertiaryBackgroundDefaultColor}
                  cardBackgroundColor={theme.primaryBackgroundDefaultColor}
                  animateIn={stateChartVisible}
                />
                <View style={styles.stateLegendList}>
                  {stateSegments.map((seg, idx) => (
                    <View key={`${seg.label}-${idx}`} style={styles.stateLegendRow}>
                      <View style={styles.stateLegendLeft}>
                        <View
                          style={[
                            styles.stateLegendSwatch,
                            { backgroundColor: seg.color },
                          ]}
                        />
                        <CustomText
                          variant="Small"
                          color={theme.primaryTextColor}
                          numberOfLines={1}>
                          {seg.label}
                        </CustomText>
                      </View>
                      <CustomText
                        variant="Small"
                        color={theme.primaryTextColor}>
                        {String(seg.count)}
                      </CustomText>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Tickets closed by you */}
        <View
          style={styles.section}
          onLayout={e => {
            closedSectionYRef.current = e.nativeEvent.layout.y;
            updateChartVisibility();
          }}>
          <View style={styles.closedHeader}>
            <CustomText variant="Medium" weight="Semibold">
              Tickets closed by you
            </CustomText>
            <TouchableOpacity
              onPress={() => setMonthSheetOpen(true)}
              style={[
                styles.monthBtn,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <CustomText variant="XSmall" weight="Medium">
                {MONTH_LIST[(selectedMonth - 1 + 12) % 12]}
              </CustomText>
              <ChevronDown size={14} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>
          <View
            onLayout={e => {
              const innerW = e.nativeEvent.layout.width - 28;
              if (innerW > 0) {
                setChartContainerWidth(innerW);
              }
            }}
            style={[
              styles.box,
              styles.closedCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            {isClosedLoading ? (
              <>
                <View style={styles.closedLegendRow}>
                  <ShimmerBox height={14} width={14} borderRadius={3} />
                  <ShimmerBox height={14} width={112} borderRadius={4} />
                </View>
                <ShimmerBox
                  height={166}
                  width="100%"
                  borderRadius={8}
                  style={styles.closedSkeletonChart}
                />
              </>
            ) : (
              <>
                <View style={styles.closedLegendRow}>
                  <View style={styles.closedLegendSwatch} />
                  <CustomText variant="Small" color={theme.primaryTextColor}>
                    Completed tickets
                  </CustomText>
                </View>
                <IssuesClosedLineChart
                  counts={weeklyClosedCounts}
                  chartWidth={chartContainerWidth}
                  animateIn={closedChartVisible}
                  animationKey={`${selectedMonth}-${weeklyClosedCounts.join(',')}`}
                />
              </>
            )}
          </View>
        </View>

        {/* Recent Activity */}
        <RecentActivitySection
          activities={visibleUserActivity}
          loading={isActivityLoading}
          titleWeight="Semibold"
          cardBackgroundColor={theme.primaryBackgroundDefaultColor}
          cardBorderRadius={8}
          containerStyle={styles.section}
          onPressIssue={({ projectId, issueId, title }) =>
            navigation.navigate('IssueDetail', {
              projectId,
              issueId,
              title,
            })
          }
        />

        {/* Overdue Tickets */}
        <View style={styles.section}>
          <CustomText variant="Medium" weight="Semibold" style={styles.mb10}>
            Overdue Tickets
          </CustomText>
          <View
            style={[
              styles.box,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.overdueHeaderRow,
                { backgroundColor: overdueHeaderBg },
              ]}>
              <CustomText
                variant="Small"
                weight="Semibold"
                style={styles.overdueColDays}>
                Overdue
              </CustomText>
              <CustomText
                variant="Small"
                weight="Semibold"
                style={styles.overdueColIssue}>
                Ticket
              </CustomText>
              <CustomText
                variant="Small"
                weight="Semibold"
                textAlign="right"
                style={styles.overdueColDate}>
                Due Date
              </CustomText>
            </View>

            {isDashboardLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <View key={`overdue-skeleton-${idx}`} style={styles.overdueRow}>
                  <View style={styles.overdueColDays}>
                    <ShimmerBox height={14} width={38} borderRadius={4} />
                  </View>
                  <View style={styles.overdueColIssue}>
                    <ShimmerBox height={14} width="84%" borderRadius={4} />
                  </View>
                  <View style={[styles.overdueColDate, styles.overdueSkeletonDate]}>
                    <ShimmerBox height={14} width={48} borderRadius={4} />
                  </View>
                </View>
              ))
            ) : overdueIssues.length === 0 ? (
              <View style={styles.emptyCardContent}>
                <CustomText variant="Small" color={theme.placeholderTextColor}>
                  No overdue tickets
                </CustomText>
              </View>
            ) : (
              overdueIssues.slice(0, 5).map((issue, idx) => (
                <TouchableOpacity
                  key={`${issue.id}-${idx}`}
                  activeOpacity={0.7}
                  onPress={() =>
                    navigation.navigate('IssueDetail', {
                      projectId:
                        issue.project_id ??
                        issue.project ??
                        issue.project_detail?.id,
                      issueId: issue.id,
                      title: `${issue.project__identifier ??
                        issue.project_detail?.identifier ??
                        ''
                        }-${issue.sequence_id ?? ''}`,
                    })
                  }
                  style={styles.overdueRow}>
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    color={theme.textErrorColor}
                    style={styles.overdueColDays}>
                    {getOverdueDaysLabel(issue.target_date)}
                  </CustomText>
                  <CustomText
                    variant="Small"
                    numberOfLines={1}
                    style={styles.overdueColIssue}>
                    {issue.name}
                  </CustomText>
                  <CustomText
                    variant="Small"
                    textAlign="right"
                    style={styles.overdueColDate}>
                    {formatMonthDay(issue.target_date)}
                  </CustomText>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      <WorkspaceSwitcherSheet
        visible={wsSheetOpen}
        onClose={() => setWsSheetOpen(false)}
        onCreateWorkspace={() => navigation.navigate('SetupWorkspace')}
      />

      <GlobalSearchSheet
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigateIssue={(projectId, issueId, title) =>
          navigation.navigate('IssueDetail', { projectId, issueId, title })
        }
        onNavigateProject={projectId =>
          navigation.navigate('ProjectDetail', { projectId })
        }
        onNavigateCycle={(projectId, cycleId, cycleName) =>
          navigation.navigate('CycleDetail', { projectId, cycleId, cycleName })
        }
        onNavigateModule={(projectId, moduleId, moduleName) =>
          navigation.navigate('ModuleDetail', { projectId, moduleId, moduleName })
        }
        onNavigateView={(projectId, viewId, title) =>
          navigation.navigate('ViewDetail', { projectId, viewId, title })
        }
        onNavigatePage={(projectId, pageId, title) =>
          navigation.navigate('PageDetail', { projectId, pageId, title })
        }
      />

      <AppBottomSheet
        visible={monthSheetOpen}
        onClose={() => setMonthSheetOpen(false)}
        title="Select Month"
        snapPoints={['60%']}>
        {MONTH_LIST.map((m, idx) => (
          <TouchableOpacity
            key={m}
            onPress={() => {
              if (selectedWorkspace.slug) {
                dispatch(
                  fetchIssuesClosedByMonth({
                    slug: selectedWorkspace.slug,
                    month: idx + 1,
                  }),
                );
              }
              setMonthSheetOpen(false);
            }}
            style={[
              styles.monthRow,
              { borderBottomColor: theme.borderDisabledColor },
            ]}>
            <CustomText
              variant="Medium"
              color={
                selectedMonth === idx + 1
                  ? theme.primaryColour
                  : theme.primaryTextColor
              }>
              {m}
            </CustomText>
          </TouchableOpacity>
        ))}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  wsLogo: {
    width: 34,
    height: 34,
    borderRadius: 6,
    marginRight: 10,
  },
  wsName: {
    maxWidth: 210,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 112,
  },
  greetingWrap: {
    marginTop: 18,
    marginBottom: 18,
  },
  projectsShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
  },
  projectsShortcutIcon: {
    width: 38,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  projectsShortcutText: {
    flex: 1,
    gap: 3,
  },
  projectsShortcutChevron: {
    transform: [{ rotate: '-90deg' }],
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  sunIcon: {
    width: 18,
    height: 18,
    marginRight: 6,
  },
  createProjectCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 18,
  },
  mt6: { marginTop: 6 },
  mt14: { marginTop: 14 },
  mb10: { marginBottom: 10 },
  grid: {
    gap: 12,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  statValue: {
    marginTop: 6,
  },
  statSkeletonValue: {
    marginTop: 10,
  },
  section: {
    marginTop: 22,
  },
  box: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  overdueHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  overdueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  overdueColDays: {
    width: 64,
  },
  overdueColIssue: {
    flex: 1,
    marginHorizontal: 8,
  },
  overdueColDate: {
    width: 72,
  },
  overdueSkeletonDate: {
    alignItems: 'flex-end',
  },
  emptyCardContent: {
    paddingHorizontal: 14,
    paddingVertical: 20,
    alignItems: 'center',
  },
  stateCard: {
    padding: 16,
  },
  stateContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  donutSkeletonWrap: {
    width: 124,
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutSkeletonHole: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  stateLegendList: {
    flex: 1,
    gap: 10,
  },
  stateLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stateLegendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  stateLegendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  closedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closedCard: {
    padding: 14,
  },
  closedSkeletonChart: {
    marginTop: 6,
  },
  closedLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginBottom: 8,
  },
  closedLegendSwatch: {
    width: 14,
    height: 14,
    borderRadius: 3,
    backgroundColor: CLOSED_LINE_COLOR,
  },
  monthRow: {
    height: 46,
    justifyContent: 'center',
    borderBottomWidth: 1,
  },
});
