import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  CircleUserRound,
  SquarePlus,
  UserPlus,
  Users,
} from 'lucide-react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { SvgAssets } from '../../assets';
import { resolveAssetUrl } from '../../api/endpoints';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchMemberProfile,
  fetchUserActivity,
  fetchUserIssues,
  fetchUserStats,
  type ProfileIssueCategory,
} from '../../store/slices/profileSlice';
import { StateEnum } from '../../types/enums';
import type { IssueItem } from '../../types/models';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { ShimmerBox } from '../../components/ShimmerLoader';
import { PriorityBadge } from '../../components/StateAndPriorityIcons';
import { MemberProfilePanel } from './MemberProfileScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'UserProfile'>;

const PROFILE_TABS = [
  'Details',
  'Overview',
  'Assigned',
  'Created',
  'Subscribed',
] as const;

const WORKLOAD_GROUPS = [
  { key: 'backlog', label: 'Backlog', color: 'rgba(217, 217, 217, 1)' },
  { key: 'unstarted', label: 'Not Started', color: 'rgba(63, 118, 255, 1)' },
  { key: 'started', label: 'Working on', color: 'rgba(245, 158, 11, 1)' },
  { key: 'completed', label: 'Completed', color: 'rgba(22, 163, 74, 1)' },
  { key: 'cancelled', label: 'Cancelled', color: 'rgba(220, 38, 38, 1)' },
] as const;

const EXTRA_WORKLOAD_GROUPS = [
  { key: 'done', label: 'Done', color: '#96CE98' },
  { key: 'testing', label: 'Testing', color: '#1E64A2' },
] as const;

const PRIORITY_COLOR_MAP: Record<string, string> = {
  urgent: '#991b1b',
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#16a34a',
  none: '#e5e5e5',
};

const PRIORITY_ORDER = ['urgent', 'high', 'medium', 'low', 'none'];
const PRIORITY_SKELETON_HEIGHTS = [120, 88, 146, 98, 70];
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function capitalizeFirst(value: string): string {
  const s = value.trim();
  if (!s) {
    return 'None';
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatActivityAgo(dateStr?: string | null): string {
  if (!dateStr) {
    return '';
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay > 0) {
    return `${diffDay} days ago`;
  }
  if (diffHr > 0) {
    return `${diffHr} hours ago`;
  }
  if (diffMin > 0) {
    return `${diffMin} minutes ago`;
  }
  return `${diffSec} seconds ago`;
}

function roundedTopBarPath(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): string {
  if (h <= 0 || w <= 0) {
    return '';
  }
  const r = Math.min(radius, w / 2, h);
  const bottom = y + h;
  const right = x + w;
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${right - r} ${y}`,
    `Q ${right} ${y} ${right} ${y + r}`,
    `L ${right} ${bottom}`,
    'Z',
  ].join(' ');
}

interface PriorityBarChartProps {
  data: Array<{ priority: string; count: number; color: string }>;
  chartWidth: number;
  animateIn: boolean;
  animationKey: string;
}

const PriorityBarChart: React.FC<PriorityBarChartProps> = ({
  data,
  chartWidth,
  animateIn,
  animationKey,
}) => {
  const theme = useTheme();
  const height = 215;
  const leftPad = 32;
  const rightPad = 10;
  const topPad = 14;
  const bottomPad = 28;
  const plotW = Math.max(120, chartWidth - leftPad - rightPad);
  const plotH = height - topPad - bottomPad;
  const baselineY = topPad + plotH;

  const progress = useRef(new Animated.Value(0)).current;
  const fadeProgress = useRef(new Animated.Value(0)).current;
  const [animFactor, setAnimFactor] = useState(0);

  useEffect(() => {
    if (!animateIn) {
      progress.setValue(0);
      fadeProgress.setValue(0);
      setAnimFactor(0);
      return;
    }

    progress.setValue(0);
    fadeProgress.setValue(0);
    setAnimFactor(0);

    const listenerId = progress.addListener(({ value }) => {
      setAnimFactor(value);
    });
    const anim = Animated.parallel([
      Animated.timing(progress, {
        toValue: 1,
        duration: 800,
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

    return () => {
      anim.stop();
      progress.removeListener(listenerId);
    };
  }, [animateIn, animationKey, progress, fadeProgress]);

  const maxCount = Math.max(...data.map(d => d.count), 1);
  const yMax = maxCount <= 1 ? 1.2 : Math.ceil(maxCount * 1.2);
  const tickValues =
    maxCount <= 1
      ? [0.2, 0.4, 0.6, 0.8, 1, 1.2]
      : [0, 0.25, 0.5, 0.75, 1].map(f => Number((yMax * f).toFixed(0)));

  const colW = plotW / Math.max(data.length, 1);
  const barWidthRatio = data.length === 1 ? 0.2 : data.length === 2 ? 0.3 : 0.48;
  const barW = Math.min(64, Math.max(22, colW * barWidthRatio));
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
        {tickValues.map((val, idx) => {
          const ratio = val / yMax;
          const y = baselineY - ratio * plotH;
          return (
            <G key={`tick-${idx}`}>
              <Line
                x1={leftPad}
                y1={y}
                x2={chartWidth - rightPad}
                y2={y}
                stroke={theme.borderSubtle01Color}
                strokeWidth={1}
              />
              <SvgText
                x={leftPad - 6}
                y={y + 4}
                fontSize={11}
                fill={theme.tertiaryTextColor}
                textAnchor="end">
                {String(val)}
              </SvgText>
            </G>
          );
        })}

        {/* Baseline & Y Axis */}
        <Line
          x1={leftPad}
          y1={topPad}
          x2={leftPad}
          y2={baselineY}
          stroke={theme.borderStrong01Color}
          strokeWidth={1}
        />
        <Line
          x1={leftPad}
          y1={baselineY}
          x2={chartWidth - rightPad}
          y2={baselineY}
          stroke={theme.borderStrong01Color}
          strokeWidth={1}
        />

        {data.map((item, idx) => {
          const targetBarH = Math.max(0, (item.count / yMax) * plotH);
          const barH = targetBarH * animFactor;
          const centerX = leftPad + idx * colW + colW / 2;
          const barX = centerX - barW / 2;
          const barY = baselineY - barH;
          const path = roundedTopBarPath(barX, barY, barW, barH, 10);

          return (
            <G key={`${item.priority}-${idx}`}>
              {path ? <Path d={path} fill={item.color} /> : null}
              <SvgText
                x={centerX}
                y={baselineY + 18}
                fontSize={11}
                fill={theme.tertiaryTextColor}
                textAnchor="middle">
                {item.priority}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </Animated.View>
  );
};

interface StateDoughnutProps {
  segments: Array<{ label: string; count: number; color: string }>;
  cardBackgroundColor: string;
  animateIn: boolean;
  animationKey: string;
}

const StateDoughnutChart: React.FC<StateDoughnutProps> = ({
  segments,
  cardBackgroundColor,
  animateIn,
  animationKey,
}) => {
  const size = 120;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 45;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  const nonZero = segments.filter(s => s.count > 0);
  const total = nonZero.reduce((sum, s) => sum + s.count, 0);

  const sweepProgress = useRef(new Animated.Value(0)).current;
  const entranceProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animateIn || total === 0) {
      sweepProgress.setValue(0);
      entranceProgress.setValue(0);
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
  }, [animateIn, total, animationKey, sweepProgress, entranceProgress]);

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

const SquareAssigneeBadge: React.FC<{
  assignees: Array<Record<string, any>>;
}> = ({ assignees }) => {
  const theme = useTheme();
  if (!assignees || assignees.length === 0) {
    return (
      <View
        style={[
          styles.assigneeEmptyBox,
          { borderColor: theme.borderSubtle01Color },
        ]}>
        <Users size={16} color={theme.tertiaryTextColor} />
      </View>
    );
  }

  const visible = assignees.slice(0, 2);
  return (
    <View style={styles.assigneeStackRow}>
      {visible.map((m, idx) => {
        const avatar = m?.avatar ?? m?.avatar_url;
        const label = String(
          m?.display_name || m?.first_name || m?.email || 'M',
        )
          .trim()
          .charAt(0)
          .toUpperCase();
        return (
          <View
            key={m?.id ? `${m.id}-${idx}` : String(idx)}
            style={idx > 0 ? styles.assigneeOverlapBorder : undefined}>
            <MemberAvatar
              avatar={avatar}
              name={label || 'M'}
              size={28}
              index={idx}
            />
          </View>
        );
      })}
    </View>
  );
};

export const UserProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { width: screenWidth } = useWindowDimensions();

  const workspaceSlug = useAppSelector(
    s => s.workspace.selectedWorkspace?.slug || '',
  );
  const slug = route.params?.slug || workspaceSlug;
  const meId = useAppSelector(s => s.profile.userProfile?.id || '');
  const userId = route.params?.userId || meId;

  const {
    memberProfile,
    userStats,
    userStatsState,
    userActivity,
    userActivityState,
    assignedIssues,
    assignedIssuesState,
    createdIssues,
    createdIssuesState,
    subscribedIssues,
    subscribedIssuesState,
  } = useAppSelector(s => s.profile);

  const [tabIdx, setTabIdx] = useState(0);
  const [refreshingOverview, setRefreshingOverview] = useState(false);
  const [refreshingCat, setRefreshingCat] = useState<ProfileIssueCategory | null>(
    null,
  );
  const [priorityChartActive, setPriorityChartActive] = useState(false);
  const [stateChartActive, setStateChartActive] = useState(false);
  const overviewScrollYRef = useRef(0);
  const overviewViewportHeightRef = useRef(0);
  const prioritySectionYRef = useRef<number | null>(null);
  const stateSectionYRef = useRef<number | null>(null);
  const pagerRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const tabLayoutsRef = useRef<Array<{ x: number; width: number }>>([]);
  const [tabsMeasured, setTabsMeasured] = useState(false);

  useEffect(() => {
    if (!slug || !userId) {
      return;
    }
    dispatch(fetchMemberProfile({ slug, userId }));
    dispatch(fetchUserStats({ slug, userId }));
    dispatch(fetchUserActivity({ slug, userId }));
    dispatch(
      fetchUserIssues({
        slug,
        userId,
        query: `?assignees=${userId}&order_by=-created_at`,
        category: 'assigned',
      }),
    );
    dispatch(
      fetchUserIssues({
        slug,
        userId,
        query: `?created_by=${userId}&order_by=-created_at`,
        category: 'created',
      }),
    );
    dispatch(
      fetchUserIssues({
        slug,
        userId,
        query: `?subscriber=${userId}&order_by=-created_at`,
        category: 'subscribed',
      }),
    );
  }, [dispatch, slug, userId]);

  const scrollTabHeaderTo = useCallback(
    (index: number) => {
      const layout = tabLayoutsRef.current[index];
      if (!layout || !tabScrollRef.current) {
        return;
      }
      const targetX = Math.max(
        0,
        layout.x - screenWidth / 2 + layout.width / 2,
      );
      tabScrollRef.current.scrollTo({ x: targetX, animated: true });
    },
    [screenWidth],
  );

  const handleTabPress = useCallback(
    (index: number) => {
      setTabIdx(index);
      scrollTabHeaderTo(index);
      pagerRef.current?.scrollTo({ x: index * screenWidth, animated: true });
    },
    [screenWidth, scrollTabHeaderTo],
  );

  const handlePagerMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      const nextIdx = Math.max(
        0,
        Math.min(PROFILE_TABS.length - 1, Math.round(offsetX / screenWidth)),
      );
      if (nextIdx !== tabIdx) {
        setTabIdx(nextIdx);
        scrollTabHeaderTo(nextIdx);
      }
    },
    [screenWidth, tabIdx, scrollTabHeaderTo],
  );

  const updateOverviewChartVisibility = useCallback(() => {
    if (tabIdx !== 1 || overviewViewportHeightRef.current <= 0) {
      return;
    }
    const visibleBottom =
      overviewScrollYRef.current + overviewViewportHeightRef.current;
    if (
      prioritySectionYRef.current !== null &&
      visibleBottom >= prioritySectionYRef.current + 40
    ) {
      setPriorityChartActive(true);
    }
    if (
      stateSectionYRef.current !== null &&
      visibleBottom >= stateSectionYRef.current + 40
    ) {
      setStateChartActive(true);
    }
  }, [tabIdx]);

  useEffect(() => {
    if (tabIdx !== 1) {
      setPriorityChartActive(false);
      setStateChartActive(false);
      return;
    }
    updateOverviewChartVisibility();
  }, [tabIdx, updateOverviewChartVisibility]);

  const handleOverviewRefresh = useCallback(async () => {
    if (!slug || !userId) {
      return;
    }
    setRefreshingOverview(true);
    try {
      await Promise.all([
        dispatch(fetchUserStats({ slug, userId })),
        dispatch(fetchUserActivity({ slug, userId })),
        dispatch(fetchMemberProfile({ slug, userId })),
      ]);
    } finally {
      setRefreshingOverview(false);
    }
  }, [dispatch, slug, userId]);

  const handleRefreshIssues = useCallback(
    async (category: ProfileIssueCategory) => {
      if (!slug || !userId) {
        return;
      }
      setRefreshingCat(category);
      const query =
        category === 'assigned'
          ? `?assignees=${userId}&order_by=-created_at`
          : category === 'created'
          ? `?created_by=${userId}&order_by=-created_at`
          : `?subscriber=${userId}&order_by=-created_at`;
      try {
        await dispatch(fetchUserIssues({ slug, userId, query, category }));
      } finally {
        setRefreshingCat(null);
      }
    },
    [dispatch, slug, userId],
  );

  const workloadItems = useMemo(() => {
    const dist = userStats?.state_distribution ?? [];
    const counts: Record<string, number> = {
      backlog: 0,
      unstarted: 0,
      started: 0,
      completed: 0,
      cancelled: 0,
      done: 0,
      testing: 0,
    };
    for (const item of dist) {
      const grp = String(item?.state_group ?? '').toLowerCase();
      if (grp in counts) {
        counts[grp] += Number(item?.state_count ?? 0);
      }
    }
    const base = WORKLOAD_GROUPS.map(g => ({
      ...g,
      count: counts[g.key] ?? 0,
    }));
    const extras = EXTRA_WORKLOAD_GROUPS.filter(g => counts[g.key] > 0).map(g => ({
      ...g,
      count: counts[g.key],
    }));
    return [...base, ...extras];
  }, [userStats?.state_distribution]);

  const priorityChartData = useMemo(() => {
    const dist = userStats?.priority_distribution ?? [];
    return [...dist]
      .sort((a: any, b: any) => {
        const ka = String(a?.priority ?? 'none').toLowerCase();
        const kb = String(b?.priority ?? 'none').toLowerCase();
        const ia = PRIORITY_ORDER.indexOf(ka);
        const ib = PRIORITY_ORDER.indexOf(kb);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      })
      .map((item: any) => {
        const key = String(item?.priority ?? 'none').toLowerCase();
        return {
          priority: capitalizeFirst(key),
          count: Number(item?.priority_count ?? item?.count ?? 0),
          color: PRIORITY_COLOR_MAP[key] ?? PRIORITY_COLOR_MAP.none,
        };
      });
  }, [userStats?.priority_distribution]);

  const hasStateData = useMemo(
    () =>
      (userStats?.state_distribution?.length ?? 0) > 0 &&
      workloadItems.some(w => w.count > 0),
    [userStats?.state_distribution, workloadItems],
  );

  const indicatorStyle = useMemo(() => {
    if (!tabsMeasured || tabLayoutsRef.current.length !== PROFILE_TABS.length) {
      return null;
    }
    const inputRange = PROFILE_TABS.map((_, i) => i * screenWidth);
    const xRange = PROFILE_TABS.map((_, i) => tabLayoutsRef.current[i]?.x ?? 0);
    const wRange = PROFILE_TABS.map(
      (_, i) => tabLayoutsRef.current[i]?.width ?? 60,
    );
    return {
      transform: [
        {
          translateX: scrollX.interpolate({
            inputRange,
            outputRange: xRange,
            extrapolate: 'clamp',
          }),
        },
      ],
      width: scrollX.interpolate({
        inputRange,
        outputRange: wRange,
        extrapolate: 'clamp',
      }),
    };
  }, [tabsMeasured, screenWidth, scrollX]);

  const memberDisplayName = useMemo(() => {
    const u = memberProfile?.user_data;
    return String(u?.display_name || u?.first_name || 'this user');
  }, [memberProfile]);

  const renderOverviewTab = () => {
    const isStatsLoading =
      (userStatsState === StateEnum.loading ||
        userStatsState === StateEnum.empty) &&
      !refreshingOverview;
    const isActivityLoading =
      (userActivityState === StateEnum.loading ||
        userActivityState === StateEnum.empty) &&
      !refreshingOverview;

    const summaryCards = [
      {
        label: 'Issues Created',
        value: userStats?.created_issues ?? 0,
        icon: <SquarePlus size={22} color={theme.primaryTextColor} />,
      },
      {
        label: 'Issues Assigned',
        value: userStats?.assigned_issues ?? 0,
        icon: <CircleUserRound size={22} color={theme.primaryTextColor} />,
      },
      {
        label: 'Issues Subscribed',
        value: userStats?.subscribed_issues ?? 0,
        icon: <UserPlus size={22} color={theme.primaryTextColor} />,
      },
    ];

    return (
      <ScrollView
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={e => {
          overviewViewportHeightRef.current = e.nativeEvent.layout.height;
          updateOverviewChartVisibility();
        }}
        onScroll={e => {
          overviewScrollYRef.current = e.nativeEvent.contentOffset.y;
          updateOverviewChartVisibility();
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshingOverview}
            onRefresh={handleOverviewRefresh}
            tintColor={theme.primaryColour}
          />
        }
        contentContainerStyle={styles.overviewContent}>
        {/* Overview Summary Cards */}
        <CustomText variant="Large" weight="Medium" style={styles.sectionTitle}>
          Overview
        </CustomText>
        <View style={styles.summaryList}>
          {isStatsLoading
            ? Array.from({ length: 3 }).map((_, idx) => (
                <View
                  key={`summary-skeleton-${idx}`}
                  style={[
                    styles.summaryCard,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <ShimmerBox height={50} width={50} borderRadius={10} />
                  <View style={styles.summaryTextCol}>
                    <ShimmerBox height={13} width={110} borderRadius={4} />
                    <ShimmerBox
                      height={18}
                      width={42}
                      borderRadius={5}
                      style={styles.summaryValue}
                    />
                  </View>
                </View>
              ))
            : summaryCards.map(card => (
                <View
                  key={card.label}
                  style={[
                    styles.summaryCard,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <View
                    style={[
                      styles.summaryIconBox,
                      { backgroundColor: theme.tertiaryBackgroundDefaultColor },
                    ]}>
                    {card.icon}
                  </View>
                  <View style={styles.summaryTextCol}>
                    <CustomText variant="Small" color={theme.primaryTextColor}>
                      {card.label}
                    </CustomText>
                    <CustomText
                      variant="Medium"
                      weight="Medium"
                      style={styles.summaryValue}>
                      {card.value}
                    </CustomText>
                  </View>
                </View>
              ))}
        </View>

        {/* Workload 2-column Grid */}
        <CustomText variant="Medium" weight="Regular" style={styles.sectionTitle}>
          Workload
        </CustomText>
        <View style={styles.workloadGrid}>
          {isStatsLoading
            ? Array.from({ length: 5 }).map((_, idx) => (
                <View
                  key={`workload-skeleton-${idx}`}
                  style={[
                    styles.workloadCard,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <ShimmerBox height={20} width={20} borderRadius={5} />
                  <View style={styles.workloadTextCol}>
                    <ShimmerBox height={13} width="72%" borderRadius={4} />
                    <ShimmerBox
                      height={20}
                      width={34}
                      borderRadius={5}
                      style={styles.workloadSkeletonCount}
                    />
                  </View>
                </View>
              ))
            : workloadItems.map(item => (
                <View
                  key={item.key}
                  style={[
                    styles.workloadCard,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <View
                    style={[
                      styles.workloadColorSquare,
                      { backgroundColor: item.color },
                    ]}
                  />
                  <View style={styles.workloadTextCol}>
                    <CustomText variant="Small" color={theme.primaryTextColor}>
                      {item.label}
                    </CustomText>
                    <CustomText
                      variant="Large"
                      weight="Medium"
                      style={styles.workloadCount}>
                      {item.count}
                    </CustomText>
                  </View>
                </View>
              ))}
        </View>

        {/* Issues by priority */}
        <View
          onLayout={e => {
            prioritySectionYRef.current = e.nativeEvent.layout.y;
            updateOverviewChartVisibility();
          }}>
          <CustomText
            variant="Medium"
            weight="Regular"
            style={styles.sectionTitle}>
            Issues by priority
          </CustomText>
          {isStatsLoading ? (
            <View
              style={[
                styles.prioritySkeletonBox,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              {PRIORITY_SKELETON_HEIGHTS.map((barH, idx) => (
                <ShimmerBox
                  key={`priority-skeleton-${idx}`}
                  height={barH}
                  width={28}
                  borderRadius={8}
                />
              ))}
            </View>
          ) : priorityChartData.length === 0 ? (
            <View
              style={[
                styles.emptyChartBox,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <CustomText variant="Medium" color={theme.secondaryTextColor}>
                No issues by priority
              </CustomText>
            </View>
          ) : (
            <View style={styles.chartWrap}>
              <PriorityBarChart
                data={priorityChartData}
                chartWidth={Math.max(240, screenWidth - 32)}
                animateIn={priorityChartActive}
                animationKey={priorityChartData
                  .map(p => `${p.priority}:${p.count}`)
                  .join('|')}
              />
            </View>
          )}
        </View>

        {/* Issues by state */}
        <View
          onLayout={e => {
            stateSectionYRef.current = e.nativeEvent.layout.y;
            updateOverviewChartVisibility();
          }}>
          <CustomText
            variant="Medium"
            weight="Regular"
            style={styles.sectionTitle}>
            Issues by state
          </CustomText>
          <View
            style={[
              styles.stateChartCard,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            {isStatsLoading ? (
              <View style={styles.stateRow}>
                <View style={styles.donutSkeletonWrap}>
                  <ShimmerBox height={120} width={120} borderRadius={60} />
                  <View
                    style={[
                      styles.donutSkeletonHole,
                      { backgroundColor: theme.primaryBackgroundDefaultColor },
                    ]}
                  />
                </View>
                <View style={styles.stateLegendCol}>
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <View key={`state-skeleton-${idx}`} style={styles.stateLegendRow}>
                      <View style={styles.stateLegendLeft}>
                        <ShimmerBox height={10} width={10} borderRadius={2} />
                        <ShimmerBox height={13} width={78} borderRadius={4} />
                      </View>
                      <ShimmerBox height={13} width={22} borderRadius={4} />
                    </View>
                  ))}
                </View>
              </View>
            ) : !hasStateData ? (
              <View style={styles.stateEmptyCenter}>
                <CustomText variant="Medium" color={theme.secondaryTextColor}>
                  No issues by State
                </CustomText>
              </View>
            ) : (
              <View style={styles.stateRow}>
                <StateDoughnutChart
                  segments={workloadItems}
                  cardBackgroundColor={theme.primaryBackgroundDefaultColor}
                  animateIn={stateChartActive}
                  animationKey={workloadItems
                    .map(w => `${w.key}:${w.count}`)
                    .join('|')}
                />
                <View style={styles.stateLegendCol}>
                  {workloadItems.map(item => (
                    <View key={item.key} style={styles.stateLegendRow}>
                      <View style={styles.stateLegendLeft}>
                        <View
                          style={[
                            styles.stateLegendDot,
                            { backgroundColor: item.color },
                          ]}
                        />
                        <CustomText variant="Small">{item.label}</CustomText>
                      </View>
                      <CustomText variant="Small">{item.count}</CustomText>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Recent Activity */}
        <CustomText
          variant="Medium"
          weight="Regular"
          style={styles.sectionTitle}>
          Recent Activity
        </CustomText>
        {isActivityLoading ? (
          <View
            style={[
              styles.activityCard,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            {Array.from({ length: 5 }).map((_, idx) => (
              <View key={`activity-skeleton-${idx}`} style={styles.activityItem}>
                <ShimmerBox height={20} width={20} borderRadius={4} />
                <View style={styles.activityTextCol}>
                  <ShimmerBox height={13} width="86%" borderRadius={4} />
                  <ShimmerBox
                    height={11}
                    width="34%"
                    borderRadius={4}
                    style={styles.activitySkeletonTime}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : userActivity.length === 0 ? (
          <View
            style={[
              styles.emptyActivityBox,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText variant="Medium" color={theme.secondaryTextColor}>
              No recent activity yet
            </CustomText>
          </View>
        ) : (
          <View
            style={[
              styles.activityCard,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            {userActivity.slice(0, 20).map((act: any, idx: number) => {
              const actorName = String(
                act.actor_detail?.display_name ||
                  act.actor_detail?.first_name ||
                  'Member',
              );
              const actorAvatar = resolveAssetUrl(
                act.actor_detail?.avatar || act.actor_detail?.avatar_url,
              );
              const projIdent = act.project_detail?.identifier;
              const seqId = act.issue_detail?.sequence_id;
              const issueRef =
                projIdent && seqId != null ? `${projIdent}-${seqId}` : '';
              const summary =
                act.field === 'description'
                  ? `${actorName} ${act.verb || 'updated'} the description${issueRef ? ` for ${issueRef}` : ''}`
                  : `${actorName} ${act.comment || act.verb || 'updated'}${issueRef ? ` for ${issueRef}` : ''}`;

              return (
                <TouchableOpacity
                  key={act.id || String(idx)}
                  activeOpacity={0.75}
                  onPress={() => {
                    const linkUrl = act.new_value || act.old_value;
                    if (
                      (act.field === 'link' ||
                        (act.field === 'attachment' && act.verb === 'created')) &&
                      typeof linkUrl === 'string' &&
                      linkUrl.startsWith('http')
                    ) {
                      Linking.openURL(linkUrl).catch(() => {});
                      return;
                    }
                    const pid = act.project_detail?.id || act.project;
                    const iid = act.issue_detail?.id || act.issue;
                    if (pid && iid) {
                      navigation.navigate('IssueDetail', {
                        projectId: pid,
                        issueId: iid,
                        title: act.issue_detail?.name || issueRef,
                      });
                    }
                  }}
                  style={styles.activityItem}>
                  {actorAvatar ? (
                    <Image
                      source={{ uri: actorAvatar }}
                      style={styles.activityAvatarImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.activityAvatarBox,
                        {
                          backgroundColor: theme.tertiaryBackgroundDefaultColor,
                          borderColor: theme.primaryTextColor,
                        },
                      ]}>
                      <CustomText variant="XSmall" weight="Medium">
                        {actorName.charAt(0).toUpperCase()}
                      </CustomText>
                    </View>
                  )}
                  <View style={styles.activityTextCol}>
                    <CustomText variant="Small" numberOfLines={2}>
                      {summary}
                    </CustomText>
                    <CustomText
                      variant="XSmall"
                      color={theme.placeholderTextColor}
                      style={styles.activityTime}>
                      {formatActivityAgo(act.created_at)}
                    </CustomText>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderIssueListTab = (
    category: ProfileIssueCategory,
    issues: IssueItem[],
    status: StateEnum,
  ) => {
    if (status === StateEnum.loading && issues.length === 0) {
      return (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="small" color={theme.primaryTextColor} />
        </View>
      );
    }

    const emptyCopy =
      category === 'assigned'
        ? `Issues assigned to ${memberDisplayName} will appear here`
        : category === 'created'
        ? `Issues created by ${memberDisplayName} will appear here`
        : `Issues subscribed by ${memberDisplayName} will appear here`;

    return (
      <View
        style={[
          styles.issuesTabWrap,
          { backgroundColor: theme.secondaryBackgroundDefaultColor },
        ]}>
        <FlatList
          nestedScrollEnabled
          data={issues}
          keyExtractor={(item, idx) => item.id || `${category}-${idx}`}
          contentContainerStyle={
            issues.length === 0 ? styles.emptyIssuesContainer : styles.issuesContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshingCat === category}
              onRefresh={() => handleRefreshIssues(category)}
              tintColor={theme.primaryColour}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyIssuesBox}>
              <SvgAssets.emptyIssues width={180} height={150} />
              <CustomText
                variant="Small"
                color={theme.secondaryTextColor}
                textAlign="center"
                style={styles.emptyIssuesLabel}>
                {emptyCopy}
              </CustomText>
            </View>
          }
          renderItem={({ item, index }) => {
            const identifier = item.project_detail?.identifier
              ? `${item.project_detail.identifier}-${item.sequence_id}`
              : `#${item.sequence_id ?? ''}`;
            const assignees = item.assignee_details ?? [];
            const isLast = index === issues.length - 1;

            return (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  const pid = item.project_detail?.id || item.project || item.project_id;
                  if (pid && item.id) {
                    navigation.navigate('IssueDetail', {
                      projectId: pid,
                      issueId: item.id,
                      title: item.name,
                    });
                  }
                }}
                style={[
                  styles.issueRow,
                  {
                    backgroundColor: theme.primaryBackgroundDefaultColor,
                    borderTopColor: theme.borderSubtle01Color,
                  },
                  isLast && [
                    styles.issueRowLast,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ],
                ]}>
                <View style={styles.issuePriorityWrap}>
                  <PriorityBadge priority={item.priority || 'none'} size={30} />
                </View>
                <CustomText
                  variant="Small"
                  color={theme.placeholderTextColor}
                  numberOfLines={1}
                  style={styles.issueIdentifier}>
                  {identifier}
                </CustomText>
                <CustomText
                  variant="Small"
                  color={theme.primaryTextColor}
                  numberOfLines={1}
                  style={styles.issueTitle}>
                  {String(item.name || '').trim()}
                </CustomText>
                <SquareAssigneeBadge assignees={assignees} />
              </TouchableOpacity>
            );
          }}
        />
      </View>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Profile"
        leftIcon="chevron"
        backgroundColor={theme.secondaryBackgroundDefaultColor}
        elevation={false}
        onLeftPress={() => navigation.goBack()}
      />

      {/* Top Hairline + Scrollable Tab Bar matching plane-mobile */}
      <View
        style={[
          styles.tabHeaderWrap,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderBottomColor: theme.borderSubtle01Color,
          },
        ]}>
        <View
          style={[
            styles.appBarSeparator,
            { backgroundColor: theme.borderSubtle01Color },
          ]}
        />
        <ScrollView
          ref={tabScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarContent}>
          <View style={styles.tabItemsRow}>
            {PROFILE_TABS.map((label, idx) => {
              const active = tabIdx === idx;
              return (
                <TouchableOpacity
                  key={label}
                  activeOpacity={0.75}
                  onPress={() => handleTabPress(idx)}
                  onLayout={e => {
                    const { x, width } = e.nativeEvent.layout;
                    tabLayoutsRef.current[idx] = { x, width };
                    if (
                      !tabsMeasured &&
                      tabLayoutsRef.current.filter(Boolean).length ===
                        PROFILE_TABS.length
                    ) {
                      setTabsMeasured(true);
                    }
                  }}
                  style={[
                    styles.tabItem,
                    !tabsMeasured &&
                      active && [
                        styles.tabItemActiveFallback,
                        { borderBottomColor: theme.primaryColour },
                      ],
                  ]}>
                  <CustomText
                    variant="Medium"
                    weight={active ? 'Medium' : 'Regular'}
                    color={
                      active ? theme.primaryColour : theme.secondaryTextColor
                    }>
                    {label}
                  </CustomText>
                </TouchableOpacity>
              );
            })}

            {indicatorStyle ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.slidingIndicator,
                  { backgroundColor: theme.primaryColour },
                  indicatorStyle,
                ]}
              />
            ) : null}
          </View>
        </ScrollView>
      </View>

      {/* Smooth Swipeable Horizontal Tab Pager */}
      <Animated.ScrollView
        ref={pagerRef as any}
        horizontal
        pagingEnabled
        bounces={false}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        nestedScrollEnabled
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false },
        )}
        onMomentumScrollEnd={handlePagerMomentumEnd}
        style={styles.flex}>
        <View style={[styles.flex, { width: screenWidth }]}>
          <MemberProfilePanel userId={userId} />
        </View>
        <View style={[styles.flex, { width: screenWidth }]}>
          {renderOverviewTab()}
        </View>
        <View style={[styles.flex, { width: screenWidth }]}>
          {renderIssueListTab('assigned', assignedIssues, assignedIssuesState)}
        </View>
        <View style={[styles.flex, { width: screenWidth }]}>
          {renderIssueListTab('created', createdIssues, createdIssuesState)}
        </View>
        <View style={[styles.flex, { width: screenWidth }]}>
          {renderIssueListTab(
            'subscribed',
            subscribedIssues,
            subscribedIssuesState,
          )}
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  tabHeaderWrap: {
    borderBottomWidth: 1,
  },
  appBarSeparator: {
    height: 1,
    width: '100%',
    marginBottom: 4,
  },
  tabBarContent: {
    paddingHorizontal: 14,
  },
  tabItemsRow: {
    flexDirection: 'row',
    position: 'relative',
    gap: 24,
  },
  tabItem: {
    paddingTop: 10,
    paddingBottom: 11,
    paddingHorizontal: 4,
  },
  tabItemActiveFallback: {
    borderBottomWidth: 3.5,
  },
  slidingIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    height: 4,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  centerLoader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewContent: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    marginBottom: 18,
  },
  summaryList: {
    marginBottom: 18,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  summaryIconBox: {
    width: 50,
    height: 50,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTextCol: {
    marginLeft: 15,
    justifyContent: 'center',
  },
  summaryValue: {
    marginTop: 6,
  },
  workloadGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 28,
  },
  workloadCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
  },
  workloadColorSquare: {
    width: 20,
    height: 20,
    borderRadius: 5,
    marginTop: 2,
  },
  workloadTextCol: {
    marginLeft: 10,
    flex: 1,
  },
  workloadCount: {
    marginTop: 2,
  },
  workloadSkeletonCount: {
    marginTop: 6,
  },
  prioritySkeletonBox: {
    height: 215,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  emptyChartBox: {
    height: 200,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  chartWrap: {
    marginBottom: 28,
  },
  stateChartCard: {
    minHeight: 200,
    borderRadius: 10,
    borderWidth: 1,
    padding: 15,
    justifyContent: 'center',
    marginBottom: 28,
  },
  donutSkeletonWrap: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutSkeletonHole: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  stateEmptyCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stateLegendCol: {
    flex: 1,
    marginLeft: 20,
    gap: 10,
  },
  stateLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stateLegendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stateLegendDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  activityCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 15,
    gap: 14,
  },
  emptyActivityBox: {
    height: 140,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activitySkeletonTime: {
    marginTop: 6,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  activityAvatarImg: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginTop: 3,
  },
  activityAvatarBox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  activityTextCol: {
    flex: 1,
    marginLeft: 10,
  },
  activityTime: {
    marginTop: 2,
  },
  issuesTabWrap: {
    flex: 1,
    marginTop: 4,
  },
  issuesContent: {
    paddingBottom: 20,
  },
  emptyIssuesContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyIssuesBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  emptyIssuesLabel: {
    maxWidth: 260,
  },
  issueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderTopWidth: 1,
  },
  issueRowLast: {
    borderBottomWidth: 1,
  },
  issuePriorityWrap: {
    marginRight: 14,
  },
  issueIdentifier: {
    width: 72,
  },
  issueTitle: {
    flex: 1,
    paddingHorizontal: 6,
  },
  assigneeEmptyBox: {
    height: 30,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assigneeStackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assigneeSquare: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: 'rgba(55, 65, 81, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  assigneeOverlapBorder: {
    marginLeft: -2,
  },
  assigneeSquareImg: {
    width: '100%',
    height: '100%',
  },
});
