import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowUpNarrowWide,
  ListFilter,
  MoreVertical,
  Plus,
  Search,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { MemberAvatar } from '../../components/Avatar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ShimmerBox } from '../../components/ShimmerLoader';
import { WorklogActionsSheet } from '../../components/worklog/WorklogActionsSheet';
import { WorklogCard } from '../../components/worklog/WorklogCard';
import { WorklogDisplaySheet } from '../../components/worklog/WorklogDisplaySheet';
import { WorklogFilterSheet } from '../../components/worklog/WorklogFilterSheet';
import { WorklogFooterBar } from '../../components/worklog/WorklogFooterBar';
import { WorklogFormSheet } from '../../components/worklog/WorklogFormSheet';
import { WorklogTypeBadge } from '../../components/worklog/WorklogTypeBadge';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchProjects } from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import { fetchWorkspaceMembers } from '../../store/slices/workspaceSlice';
import {
  deleteWorklog,
  fetchTeamspaces,
  fetchWorklogs,
  loadWorklogPreferences,
  persistWorklogDisplayProperties,
  persistWorklogFilters,
  resetWorklogFilters,
  setWorklogDateRange,
  setWorklogFilters,
  setWorklogLayout,
  setWorklogOrderBy,
  setWorklogSearchQuery,
  toggleWorklogDisplayProperty,
  toggleWorklogFilterValue,
} from '../../store/slices/worklogSlice';
import { Role, StateEnum, ToastType } from '../../types/enums';
import type {
  WorklogFiltersState,
  WorklogItem,
  WorklogSpreadsheetProperty,
} from '../../types/models';
import { copyTextToClipboard } from '../../utils/chatUtils';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import {
  WORKLOG_DEFAULT_DISPLAY_PROPERTIES,
  WORKLOG_ROLE_LEVELS,
  WORKLOG_SPREADSHEET_DEFAULT_ORDER_BY,
  WORKLOG_SPREADSHEET_PROPERTY_DETAILS,
  WORKLOG_SPREADSHEET_PROPERTY_LIST,
  extractWorklogDescriptionText,
  formatWorklogDate,
  formatWorklogDuration,
  generateWorklogLink,
  getWorklogTypeMeta,
  hasActiveWorklogFilters,
  normalizeWorklogFilterValues,
} from '../../utils/worklogHelper';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const COL_WIDTHS: Record<WorklogSpreadsheetProperty | 'title', number> = {
  title: 220,
  worklog_type: 140,
  project: 150,
  issue: 170,
  total_hours: 100,
  date: 120,
  created_at: 120,
  updated_at: 120,
  user: 150,
};

export const WorklogListScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.workspace.role);
  const rawRole = useAppSelector(s => s.workspace.rawRole);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const projects = useAppSelector(s => s.projects.projects);
  const webUrl = useAppSelector(s => s.config.data.webUrl);
  const currentUserId = useAppSelector(s => s.profile.userProfile.id);

  const {
    worklogs,
    totalWorkedMinutes,
    nextPageResults,
    page,
    status,
    isFetchingMore,
    error,
    searchQuery,
    filters,
    orderBy,
    displayProperties,
    activeLayout,
    teamspaces,
  } = useAppSelector(s => s.worklog);

  const [prefsLoadedForSlug, setPrefsLoadedForSlug] = useState<string | null>(
    null,
  );
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const [refreshing, setRefreshing] = useState(false);

  const [formVisible, setFormVisible] = useState(false);
  const [editingWorklog, setEditingWorklog] = useState<WorklogItem | null>(
    null,
  );
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [displaySheetVisible, setDisplaySheetVisible] = useState(false);
  const [actionWorklog, setActionWorklog] = useState<WorklogItem | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fabAnim = useRef(new Animated.Value(1)).current;
  const scrollIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Permissions aligned with timely-fronted & MyIssuesScreen:
  // Create worklog: allow all non-viewer/non-guest users (mirrors MyIssuesScreen FAB behavior)
  const isAuthorizedUser =
    rawRole >= WORKLOG_ROLE_LEVELS.INTERN ||
    role === Role.admin ||
    role === Role.member;
  const canCreateWorklog = role !== Role.guest && role !== Role.viewer;

  // Filter by Members / Teams: ADMIN(45), MANAGER(40), TEAM_LEAD(30)
  const isAuthorizedFilter =
    rawRole >= WORKLOG_ROLE_LEVELS.TEAM_LEAD ||
    (rawRole === 0 && role === Role.admin);

  const handleScrollActivity = useCallback(() => {
    setIsScrolling(prev => (prev ? prev : true));
    if (scrollIdleTimerRef.current) {
      clearTimeout(scrollIdleTimerRef.current);
    }
    scrollIdleTimerRef.current = setTimeout(() => {
      setIsScrolling(false);
      scrollIdleTimerRef.current = null;
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (scrollIdleTimerRef.current) {
        clearTimeout(scrollIdleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const anim = isScrolling
      ? Animated.timing(fabAnim, {
          toValue: 0,
          duration: 160,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      : Animated.spring(fabAnim, {
          toValue: 1,
          tension: 180,
          friction: 14,
          useNativeDriver: true,
        });
    anim.start();
    return () => anim.stop();
  }, [isScrolling, fabAnim]);

  // Load workspace-scoped preferences once per workspace slug
  useEffect(() => {
    if (!slug) {
      return;
    }
    let mounted = true;
    dispatch(loadWorklogPreferences(slug)).finally(() => {
      if (mounted) {
        setPrefsLoadedForSlug(slug);
      }
    });
    return () => {
      mounted = false;
    };
  }, [slug, dispatch]);

  // Load supporting metadata (projects, members, teams) when missing
  useEffect(() => {
    if (!slug) {
      return;
    }
    if (projects.length === 0) {
      dispatch(fetchProjects({ slug }));
    }
    if (workspaceMembers.length === 0) {
      dispatch(fetchWorkspaceMembers(slug));
    }
    if (isAuthorizedFilter && teamspaces.length === 0) {
      dispatch(fetchTeamspaces(slug));
    }
  }, [
    slug,
    isAuthorizedFilter,
    projects.length,
    workspaceMembers.length,
    teamspaces.length,
    dispatch,
  ]);

  // Debounce search query (500ms matching timely-fronted)
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    if (searchQuery === debouncedSearch) {
      return;
    }
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [searchQuery, debouncedSearch]);

  // Fetch worklogs whenever query, filters, or order changes
  useEffect(() => {
    if (!slug || prefsLoadedForSlug !== slug) {
      return;
    }
    dispatch(
      fetchWorklogs({
        slug,
        page: 0,
        append: false,
        search: debouncedSearch,
        filters,
        orderBy,
      }),
    );
  }, [slug, prefsLoadedForSlug, debouncedSearch, filters, orderBy, dispatch]);

  const onRefresh = useCallback(async () => {
    if (!slug) {
      return;
    }
    setRefreshing(true);
    try {
      await dispatch(
        fetchWorklogs({
          slug,
          page: 0,
          append: false,
          search: debouncedSearch,
          filters,
          orderBy,
        }),
      );
    } finally {
      setRefreshing(false);
    }
  }, [slug, debouncedSearch, filters, orderBy, dispatch]);

  const onLoadMore = useCallback(() => {
    if (!slug || !nextPageResults || isFetchingMore || status === StateEnum.loading) {
      return;
    }
    dispatch(
      fetchWorklogs({
        slug,
        page: page + 1,
        append: true,
        search: debouncedSearch,
        filters,
        orderBy,
      }),
    );
  }, [
    slug,
    nextPageResults,
    isFetchingMore,
    status,
    page,
    debouncedSearch,
    filters,
    orderBy,
    dispatch,
  ]);

  const memberMap = useMemo(() => {
    const map = new Map<string, { name: string; avatar?: string | null }>();
    workspaceMembers.forEach(wm => {
      if (wm.member?.id) {
        map.set(wm.member.id, {
          name: getMemberDisplayLabel(wm.member),
          avatar: wm.member.avatar_url || wm.member.avatar,
        });
      }
    });
    return map;
  }, [workspaceMembers]);

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach(p => {
      map.set(p.id, p.name);
    });
    return map;
  }, [projects]);

  const teamMap = useMemo(() => {
    const map = new Map<string, string>();
    teamspaces.forEach(t => {
      map.set(t.id, t.name);
    });
    return map;
  }, [teamspaces]);

  const filtersApplied = hasActiveWorklogFilters(filters);

  const activeFilterCount = useMemo(() => {
    let count =
      filters.project.length +
      filters.user.length +
      filters.teams.length +
      filters.worklog_type.length;
    if (filters.start_date && filters.end_date) {
      count += 1;
    }
    return count;
  }, [filters]);

  const handleApplyFilters = (next: WorklogFiltersState) => {
    dispatch(setWorklogFilters(next));
    persistWorklogFilters(slug, next);
  };

  const handleResetFilters = () => {
    dispatch(resetWorklogFilters());
    persistWorklogFilters(slug, {
      project: [],
      user: [],
      teams: [],
      worklog_type: [],
      start_date: '',
      end_date: '',
    });
  };

  const handleRemoveFilterChip = useCallback(
    (key: 'project' | 'user' | 'teams' | 'worklog_type', value: string) => {
      dispatch(toggleWorklogFilterValue({ key, value }));
      const next: WorklogFiltersState = {
        ...filters,
        [key]: filters[key].filter(item => item !== value),
      };
      persistWorklogFilters(slug, next);
    },
    [dispatch, filters, slug],
  );

  const handleClearDateFilter = useCallback(() => {
    dispatch(setWorklogDateRange({ start_date: '', end_date: '' }));
    persistWorklogFilters(slug, { ...filters, start_date: '', end_date: '' });
  }, [dispatch, filters, slug]);

  const handleToggleDisplayProp = (prop: WorklogSpreadsheetProperty) => {
    dispatch(toggleWorklogDisplayProperty(prop));
    const next = {
      ...WORKLOG_DEFAULT_DISPLAY_PROPERTIES,
      ...displayProperties,
      [prop]: !displayProperties[prop],
    };
    persistWorklogDisplayProperties(next);
  };

  const handleCopyLink = async (item: WorklogItem) => {
    const link = generateWorklogLink(webUrl, slug, item.id);
    const copied = await copyTextToClipboard(link);
    dispatch(
      showToast({
        message: copied
          ? 'Worklog link copied to clipboard'
          : 'Unable to copy link',
        type: copied ? ToastType.success : ToastType.failure,
      }),
    );
  };

  const handleDeletePrompt = (item: WorklogItem) => {
    const canDelete =
      Boolean(currentUserId) && item.created_by === currentUserId;
    if (!canDelete) {
      dispatch(
        showToast({
          message: 'Only the creator can delete this worklog',
          type: ToastType.failure,
        }),
      );
      return;
    }
    Alert.alert(
      'Delete Worklog',
      `Are you sure you want to delete this worklog${item.title ? ` "${item.title.slice(0, 60)}"` : ''}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await dispatch(
                deleteWorklog({ slug, worklogId: item.id }),
              ).unwrap();
              dispatch(
                showToast({
                  message: 'Worklog removed successfully',
                  type: ToastType.success,
                }),
              );
            } catch (err: any) {
              dispatch(
                showToast({
                  message:
                    typeof err === 'string' && err
                      ? err
                      : 'Failed to delete worklog',
                  type: ToastType.failure,
                }),
              );
            }
          },
        },
      ],
    );
  };

  const openDetail = (item: WorklogItem) => {
    navigation.navigate('WorklogDetail', { worklogId: item.id });
  };

  const visibleColumns = useMemo(
    () =>
      WORKLOG_SPREADSHEET_PROPERTY_LIST.filter(
        prop => displayProperties[prop] !== false,
      ),
    [displayProperties],
  );

  const toggleSortForColumn = (prop: WorklogSpreadsheetProperty) => {
    const detail = WORKLOG_SPREADSHEET_PROPERTY_DETAILS[prop];
    if (orderBy === detail.ascendingOrderKey) {
      dispatch(setWorklogOrderBy(detail.descendingOrderKey));
    } else if (orderBy === detail.descendingOrderKey) {
      dispatch(setWorklogOrderBy(WORKLOG_SPREADSHEET_DEFAULT_ORDER_BY));
    } else {
      dispatch(setWorklogOrderBy(detail.ascendingOrderKey));
    }
  };

  const appliedChips = useMemo(() => {
    const chips: Array<{
      id: string;
      group: string;
      label: string;
      onRemove: () => void;
    }> = [];

    normalizeWorklogFilterValues(filters.worklog_type).forEach(typeKey => {
      chips.push({
        id: `type-${typeKey}`,
        group: 'Type',
        label: getWorklogTypeMeta(typeKey).title,
        onRemove: () => handleRemoveFilterChip('worklog_type', typeKey),
      });
    });

    normalizeWorklogFilterValues(filters.user).forEach(userId => {
      chips.push({
        id: `user-${userId}`,
        group: 'Member',
        label: memberMap.get(userId)?.name || 'Member',
        onRemove: () => handleRemoveFilterChip('user', userId),
      });
    });

    normalizeWorklogFilterValues(filters.teams).forEach(teamId => {
      chips.push({
        id: `team-${teamId}`,
        group: 'Team',
        label: teamMap.get(teamId) || 'Team',
        onRemove: () => handleRemoveFilterChip('teams', teamId),
      });
    });

    normalizeWorklogFilterValues(filters.project).forEach(projId => {
      chips.push({
        id: `proj-${projId}`,
        group: 'Project',
        label: projectMap.get(projId) || 'Project',
        onRemove: () => handleRemoveFilterChip('project', projId),
      });
    });

    if (filters.start_date && filters.end_date) {
      chips.push({
        id: 'date-range',
        group: 'Date',
        label: `${formatWorklogDate(filters.start_date)} – ${formatWorklogDate(filters.end_date)}`,
        onRemove: handleClearDateFilter,
      });
    }

    return chips;
  }, [
    filters,
    memberMap,
    projectMap,
    teamMap,
    handleRemoveFilterChip,
    handleClearDateFilter,
  ]);

  const isLoadingInitial =
    (status === StateEnum.loading || status === StateEnum.idle) &&
    !refreshing &&
    worklogs.length === 0;

  const listCanvasBg = theme.isDark
    ? theme.primaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const headerSurfaceBg = theme.primaryBackgroundDefaultColor;
  const headerIconBg = theme.isDark
    ? theme.tertiaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const skeletonCardBg = theme.isDark
    ? theme.secondaryBackgroundDefaultColor
    : theme.primaryBackgroundDefaultColor;
  const subtleBorder = theme.borderSubtle01Color;
  const activeFilterBg = theme.secondaryBackgroundActiveColor;
  const activeFilterBorder = theme.borderPrimaryColor;

  const renderSpreadsheetView = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      onScroll={handleScrollActivity}
      onScrollBeginDrag={handleScrollActivity}
      onMomentumScrollBegin={handleScrollActivity}
      scrollEventThrottle={16}
      style={styles.flex}>
      <View>
        {/* Table Header */}
        <View
          style={[
            styles.tableHeaderRow,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderBottomColor: theme.borderSubtle01Color,
            },
          ]}>
          <View
            style={[
              styles.tableCell,
              {
                width: COL_WIDTHS.title,
                borderRightColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={theme.secondaryTextColor}>
              Description
            </CustomText>
          </View>
          {visibleColumns.map(prop => {
            const detail = WORKLOG_SPREADSHEET_PROPERTY_DETAILS[prop];
            const isAsc = orderBy === detail.ascendingOrderKey;
            const isDesc = orderBy === detail.descendingOrderKey;
            return (
              <TouchableOpacity
                key={prop}
                onPress={() => toggleSortForColumn(prop)}
                style={[
                  styles.tableCell,
                  styles.tableHeaderBtn,
                  {
                    width: COL_WIDTHS[prop],
                    borderRightColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={
                    isAsc || isDesc
                      ? theme.primaryColour
                      : theme.secondaryTextColor
                  }
                  numberOfLines={1}>
                  {detail.title}
                </CustomText>
                {isAsc ? (
                  <ArrowUpNarrowWide size={12} color={theme.primaryColour} />
                ) : isDesc ? (
                  <ArrowDownWideNarrow size={12} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })}
          <View style={styles.tableActionHeader} />
        </View>

        {/* Table Body */}
        <FlatList
          data={worklogs}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.tableListContent}
          onScroll={handleScrollActivity}
          onScrollBeginDrag={handleScrollActivity}
          onMomentumScrollBegin={handleScrollActivity}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primaryColour}
            />
          }
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => {
            const titleText =
              item.title?.trim() ||
              extractWorklogDescriptionText(item.description) ||
              '-';
            const memberMeta = item.created_by
              ? memberMap.get(item.created_by)
              : undefined;
            const userName =
              memberMeta?.name ||
              item.user?.display_name ||
              item.user_name ||
              'None';
            const userAvatar =
              memberMeta?.avatar ??
              item.user?.avatar_url ??
              item.user?.avatar;

            return (
              <AnimatedScalePressable
                scaleTo={0.99}
                onPress={() => openDetail(item)}
                style={[
                  styles.tableRow,
                  {
                    backgroundColor: theme.primaryBackgroundDefaultColor,
                    borderBottomColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View
                  style={[
                    styles.tableCell,
                    {
                      width: COL_WIDTHS.title,
                      borderRightColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    numberOfLines={1}
                    color={theme.primaryTextColor}>
                    {titleText}
                  </CustomText>
                </View>

                {visibleColumns.map(prop => (
                  <View
                    key={prop}
                    style={[
                      styles.tableCell,
                      {
                        width: COL_WIDTHS[prop],
                        borderRightColor: theme.borderSubtle01Color,
                      },
                    ]}>
                    {prop === 'worklog_type' ? (
                      <WorklogTypeBadge type={item.worklog_type} compact />
                    ) : prop === 'project' ? (
                      <CustomText
                        variant="XSmall"
                        numberOfLines={1}
                        color={theme.secondaryTextColor}>
                        {item.project_details?.name ||
                          item.project_name ||
                          'None'}
                      </CustomText>
                    ) : prop === 'issue' ? (
                      <CustomText
                        variant="XSmall"
                        numberOfLines={1}
                        color={theme.secondaryTextColor}>
                        {[item.issue_identifier, item.issue_name]
                          .filter(Boolean)
                          .join(' · ') || 'None'}
                      </CustomText>
                    ) : prop === 'total_hours' ? (
                      <CustomText
                        variant="XSmall"
                        weight="Semibold"
                        color={theme.primaryTextColor}>
                        {formatWorklogDuration(item.hours, item.minutes)}
                      </CustomText>
                    ) : prop === 'date' ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.secondaryTextColor}>
                        {formatWorklogDate(item.date)}
                      </CustomText>
                    ) : prop === 'created_at' ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.secondaryTextColor}>
                        {formatWorklogDate(item.created_at)}
                      </CustomText>
                    ) : prop === 'updated_at' ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.secondaryTextColor}>
                        {formatWorklogDate(item.updated_at)}
                      </CustomText>
                    ) : (
                      <View style={styles.tableUserCell}>
                        <MemberAvatar
                          avatar={userAvatar}
                          name={userName}
                          size={18}
                          rounded
                        />
                        <CustomText
                          variant="XSmall"
                          numberOfLines={1}
                          color={theme.secondaryTextColor}
                          style={styles.flex}>
                          {userName}
                        </CustomText>
                      </View>
                    )}
                  </View>
                ))}

                <AnimatedScalePressable
                  scaleTo={0.86}
                  onPress={() => setActionWorklog(item)}
                  style={styles.tableActionCell}>
                  <MoreVertical size={16} color={theme.tertiaryTextColor} />
                </AnimatedScalePressable>
              </AnimatedScalePressable>
            );
          }}
          ListFooterComponent={
            isFetchingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={theme.primaryColour} />
              </View>
            ) : undefined
          }
        />
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: headerSurfaceBg },
      ]}>
      {/* Unified Header + Search Surface */}
      <View
        style={[
          styles.topChrome,
          {
            backgroundColor: headerSurfaceBg,
            borderBottomColor: subtleBorder,
          },
        ]}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.backBtn}>
              <ArrowLeft size={21} strokeWidth={2.1} color={theme.primaryTextColor} />
            </TouchableOpacity>
            <CustomText
              variant="H4"
              fontSize={19}
              weight="Bold"
              numberOfLines={1}
              style={styles.headerTitle}>
              Worklogs
            </CustomText>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              onPress={() => setDisplaySheetVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Display and sort options"
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: headerIconBg,
                  borderColor: subtleBorder,
                },
              ]}>
              <SlidersHorizontal
                size={17}
                strokeWidth={2}
                color={theme.primaryTextColor}
              />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              onPress={() => setFilterSheetVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Filter worklogs"
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: filtersApplied ? activeFilterBg : headerIconBg,
                  borderColor: filtersApplied ? activeFilterBorder : subtleBorder,
                },
              ]}>
              <ListFilter
                size={17.5}
                strokeWidth={2}
                color={
                  filtersApplied ? theme.primaryColour : theme.primaryTextColor
                }
              />
              {activeFilterCount > 0 ? (
                <View
                  style={[
                    styles.filterBadge,
                    { backgroundColor: theme.primaryColour },
                  ]}>
                  <CustomText
                    fontSize={9}
                    weight="Bold"
                    overrideColor
                    color="#FFFFFF">
                    {activeFilterCount > 9 ? '9+' : String(activeFilterCount)}
                  </CustomText>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* Inset Search Bar */}
        <View style={styles.searchBarWrap}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: searchFocused
                  ? theme.primaryBackgroundDefaultColor
                  : headerIconBg,
                borderColor: searchFocused ? theme.primaryColour : 'transparent',
              },
            ]}>
            <Search
              size={15.5}
              strokeWidth={2}
              color={searchFocused ? theme.primaryColour : theme.tertiaryTextColor}
            />
            <TextInput
              value={searchQuery}
              onChangeText={val => dispatch(setWorklogSearchQuery(val))}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Search worklogs..."
              placeholderTextColor={theme.placeholderTextColor}
              returnKeyType="search"
              style={[styles.searchInput, { color: theme.primaryTextColor }]}
            />
            {searchQuery ? (
              <TouchableOpacity
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                onPress={() => dispatch(setWorklogSearchQuery(''))}>
                <X size={15} color={theme.tertiaryTextColor} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Applied Filters Summary Chips */}
        {appliedChips.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.appliedRow}>
            {appliedChips.map(chip => (
              <View
                key={chip.id}
                style={[
                  styles.appliedChip,
                  {
                    backgroundColor: activeFilterBg,
                    borderColor: activeFilterBorder,
                  },
                ]}>
                <CustomText
                  variant="XSmall"
                  fontSize={11}
                  color={theme.secondaryTextColor}>
                  {`${chip.group}:`}
                </CustomText>
                <CustomText
                  variant="XSmall"
                  fontSize={11}
                  weight="Semibold"
                  color={theme.primaryTextColor}>
                  {chip.label}
                </CustomText>
                <TouchableOpacity
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  onPress={chip.onRemove}>
                  <X size={12} strokeWidth={2.2} color={theme.primaryColour} />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleResetFilters}
              style={[
                styles.clearAllBtn,
                {
                  borderColor: subtleBorder,
                  backgroundColor: headerIconBg,
                },
              ]}>
              <CustomText
                variant="XSmall"
                fontSize={11}
                weight="Semibold"
                color={theme.secondaryTextColor}>
                Clear All
              </CustomText>
            </TouchableOpacity>
          </ScrollView>
        ) : null}
      </View>

      {/* Content Area */}
      <View style={[styles.flex, { backgroundColor: listCanvasBg }]}>
        {isLoadingInitial ? (
          <View style={styles.skeletonWrap}>
            {[0, 1, 2, 3].map(idx => (
              <View
                key={idx}
                style={[
                  styles.skeletonCard,
                  {
                    borderColor: subtleBorder,
                    backgroundColor: skeletonCardBg,
                  },
                ]}>
                <View style={styles.skeletonRowBetween}>
                  <ShimmerBox width={92} height={22} borderRadius={999} />
                  <ShimmerBox width={56} height={22} borderRadius={999} />
                </View>
                <ShimmerBox width="90%" height={15} borderRadius={5} />
                <ShimmerBox width="62%" height={14} borderRadius={5} />
                <View style={styles.skeletonRow}>
                  <ShimmerBox width={88} height={22} borderRadius={8} />
                  <ShimmerBox width={118} height={22} borderRadius={8} />
                </View>
                <View
                  style={[
                    styles.skeletonBottom,
                    { borderTopColor: subtleBorder },
                  ]}>
                  <ShimmerBox width={104} height={20} borderRadius={10} />
                  <ShimmerBox width={78} height={14} borderRadius={4} />
                </View>
              </View>
            ))}
          </View>
        ) : status === StateEnum.error && worklogs.length === 0 ? (
          <ErrorState
            message={error || 'Unable to load worklogs. Please try again.'}
            onRetry={onRefresh}
          />
        ) : worklogs.length === 0 ? (
          searchQuery.trim() || filtersApplied ? (
            <EmptyState
              illustration={
                <Search size={42} color={theme.tertiaryTextColor} />
              }
              title={
                searchQuery.trim()
                  ? `No matches for "${searchQuery.trim()}"`
                  : 'No matching worklogs'
              }
              description="We couldn’t find any worklogs matching your search or filters. Try adjusting them."
              secondaryActionLabel={
                filtersApplied ? 'Clear filters' : undefined
              }
              onSecondaryActionPress={
                filtersApplied ? handleResetFilters : undefined
              }
            />
          ) : (
            <EmptyState
              illustration={
                <Timer size={46} color={theme.primaryColour} />
              }
              title="No worklogs yet"
              description="Track the time you spend across projects and work items to stay on top of progress."
              actionLabel={isAuthorizedUser ? 'Add Worklog' : undefined}
              onActionPress={
                isAuthorizedUser
                  ? () => {
                      setEditingWorklog(null);
                      setFormVisible(true);
                    }
                  : undefined
              }
            />
          )
        ) : activeLayout === 'spreadsheet' ? (
          renderSpreadsheetView()
        ) : (
          <FlatList
            data={worklogs}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContent}
            onScroll={handleScrollActivity}
            onScrollBeginDrag={handleScrollActivity}
            onMomentumScrollBegin={handleScrollActivity}
            scrollEventThrottle={16}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.primaryColour}
              />
            }
            onEndReached={onLoadMore}
            onEndReachedThreshold={0.4}
            renderItem={({ item, index }) => {
              const memberMeta = item.created_by
                ? memberMap.get(item.created_by)
                : undefined;
              return (
                <AnimatedListItem
                  index={index}
                  staggerMs={32}
                  maxStaggerIndex={8}
                  translateY={10}>
                  <WorklogCard
                    worklog={item}
                    displayProperties={displayProperties}
                    resolvedUserName={memberMeta?.name}
                    resolvedUserAvatar={memberMeta?.avatar}
                    onPress={() => openDetail(item)}
                    onMorePress={() => setActionWorklog(item)}
                  />
                </AnimatedListItem>
              );
            }}
            ListFooterComponent={
              isFetchingMore ? (
                <View style={styles.footerLoader}>
                  <ActivityIndicator size="small" color={theme.primaryColour} />
                </View>
              ) : undefined
            }
          />
        )}
      </View>

      {/* Total Working Time Footer */}
      {worklogs.length > 0 ? (
        <WorklogFooterBar
          totalMinutes={totalWorkedMinutes}
          bottomInset={insets.bottom}
        />
      ) : null}

      {/* Floating Action Button (matches MyIssuesScreen animation & placement) */}
      {canCreateWorklog ? (
        <Animated.View
          pointerEvents={isScrolling ? 'none' : 'box-none'}
          style={[
            styles.fabWrap,
            {
              bottom:
                Math.max(insets.bottom, 10) + (worklogs.length > 0 ? 74 : 16),
              opacity: fabAnim,
              transform: [
                {
                  scale: fabAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1],
                  }),
                },
                {
                  translateY: fabAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            },
          ]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Add worklog"
            activeOpacity={0.85}
            onPress={() => {
              setEditingWorklog(null);
              setFormVisible(true);
            }}
            style={[
              styles.fabButton,
              {
                backgroundColor: theme.primaryColour,
                shadowColor: theme.primaryColour,
              },
            ]}>
            <Plus size={24} strokeWidth={2.3} color="#FFFFFF" />
          </TouchableOpacity>
        </Animated.View>
      ) : null}

      {/* Create / Update Worklog Modal Sheet */}
      <WorklogFormSheet
        visible={formVisible}
        onClose={() => {
          setFormVisible(false);
          setEditingWorklog(null);
        }}
        worklog={editingWorklog}
      />

      {/* Filter Sheet */}
      <WorklogFilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        filters={filters}
        isAuthorizedFilter={isAuthorizedFilter}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
      />

      {/* Display & Sort Sheet */}
      <WorklogDisplaySheet
        visible={displaySheetVisible}
        onClose={() => setDisplaySheetVisible(false)}
        displayProperties={displayProperties}
        orderBy={orderBy}
        activeLayout={activeLayout}
        onToggleProperty={handleToggleDisplayProp}
        onChangeOrderBy={next => dispatch(setWorklogOrderBy(next))}
        onChangeLayout={layout => dispatch(setWorklogLayout(layout))}
      />

      {/* Quick Actions Sheet */}
      <WorklogActionsSheet
        visible={Boolean(actionWorklog)}
        worklog={actionWorklog}
        canModify={
          Boolean(currentUserId) &&
          actionWorklog?.created_by === currentUserId
        }
        onClose={() => setActionWorklog(null)}
        onViewDetails={openDetail}
        onEdit={item => {
          setEditingWorklog(item);
          setFormVisible(true);
        }}
        onCopyLink={handleCopyLink}
        onDelete={handleDeletePrompt}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  topChrome: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    marginRight: 8,
  },
  backBtn: {
    padding: 4,
    marginLeft: -4,
  },
  headerTitle: {
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    position: 'relative',
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3.5,
  },
  searchBarWrap: {
    paddingHorizontal: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  appliedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  appliedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clearAllBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 152,
  },
  tableListContent: {
    paddingBottom: 152,
  },
  fabWrap: {
    position: 'absolute',
    right: 18,
    zIndex: 20,
  },
  fabButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  skeletonWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    gap: 10,
  },
  skeletonCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  skeletonRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  skeletonBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderBottomWidth: 1,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableCell: {
    height: '100%',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  tableHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 4,
  },
  tableUserCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tableActionHeader: {
    width: 40,
  },
  tableActionCell: {
    width: 40,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
