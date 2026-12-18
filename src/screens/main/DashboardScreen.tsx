import React, { useEffect, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, Plus, Search } from 'lucide-react-native';
import { ImageAssets, SvgAssets } from '../../assets';
import { ActivityGraphWidget } from '../../components/ActivityGraphWidget';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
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
import { Role, StateEnum } from '../../types/enums';
import { MONTH_LIST, formatShortDate } from '../../utils/timeManager';
import type { HomeTabParamList, RootStackParamList } from '../../navigation/types';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<HomeTabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const GRID_CARDS = [
  { label: 'Issues assigned to you', key: 'assigned_issues_count' },
  { label: 'Pending Issues', key: 'pending_issues_count' },
  { label: 'Completed Issues', key: 'completed_issues_count' },
  { label: 'Due by this week', key: 'issues_due_week_count' },
];

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const profile = useAppSelector(s => s.profile.userProfile);
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const role = useAppSelector(s => s.workspace.role);
  const dashboardData = useAppSelector(s => s.workspace.dashboardData);
  const issuesClosedByMonth = useAppSelector(
    s => s.workspace.issuesClosedByMonth,
  );
  const selectedMonth = useAppSelector(s => s.workspace.selectedMonth);
  const projects = useAppSelector(s => s.projects.projects);
  const projectsStatus = useAppSelector(s => s.projects.projectsStatus);
  const webUrl = useAppSelector(s => s.config.data.webUrl);
  const unreadInbox = useAppSelector(s => s.notifications.counts.total);

  const [refreshing, setRefreshing] = useState(false);
  const [wsSheetOpen, setWsSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);

  useEffect(() => {
    if (selectedWorkspace.slug) {
      dispatch(fetchDashboard({ slug: selectedWorkspace.slug }));
      dispatch(
        fetchIssuesClosedByMonth({
          slug: selectedWorkspace.slug,
          month: selectedMonth,
        }),
      );
    }
  }, [selectedWorkspace.slug, selectedMonth, dispatch]);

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

  const overdueIssues: any[] = dashboardData.overdue_issues ?? [];
  const upcomingIssues: any[] = dashboardData.upcoming_issues ?? [];
  const stateDistribution: any[] = dashboardData.state_distribution ?? [];
  const completedIssues: any[] = issuesClosedByMonth.completed_issues ?? [];
  const isAdminOrMember = role === Role.admin || role === Role.member;

  const totalStateCount = stateDistribution.reduce(
    (sum, s) => sum + Number(s?.state_count ?? 0),
    0,
  );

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
          {selectedWorkspace.logo ? (
            <Image
              source={{ uri: selectedWorkspace.logo }}
              style={styles.wsLogo}
            />
          ) : (
            <View
              style={[
                styles.wsLogo,
                styles.wsLogoFallback,
                { backgroundColor: getPaletteColor(0) },
              ]}>
              <CustomText
                variant="Small"
                weight="Semibold"
                overrideColor
                color="#FFFFFF">
                {(selectedWorkspace.name || 'W')[0].toUpperCase()}
              </CustomText>
            </View>
          )}
          <CustomText
            variant="H6"
            weight="Semibold"
            numberOfLines={1}
            style={styles.wsName}>
            {selectedWorkspace.name || 'Workspace'}
          </CustomText>
          <ChevronDown size={18} color={theme.primaryTextColor} />
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open inbox"
            onPress={() => navigation.navigate('Inbox')}
            style={[
              styles.searchBtn,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            <SvgAssets.notification
              width={20}
              height={20}
              color={theme.primaryTextColor}
            />
            {unreadInbox > 0 ? (
              <View
                style={[
                  styles.inboxBadge,
                  { backgroundColor: theme.primaryColour },
                ]}>
                <CustomText
                  fontSize={9}
                  weight="Bold"
                  overrideColor
                  color="#FFFFFF">
                  {unreadInbox > 99 ? '99+' : String(unreadInbox)}
                </CustomText>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={() => setSearchOpen(true)}
            style={[
              styles.searchBtn,
              { backgroundColor: theme.tertiaryBackgroundDefaultColor },
            ]}>
            <Search size={18} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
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
            {`${greeting}, ${firstName}`}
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
              {now.toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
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
              Organize issues, cycles, and modules inside a project.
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
        {projects.length > 0 ? (
          <View style={styles.grid}>
            {GRID_CARDS.map(card => (
              <View
                key={card.key}
                style={[
                  styles.gridCard,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText
                  variant="H4"
                  weight="Bold"
                  color={theme.primaryTextColor}>
                  {String(dashboardData[card.key] ?? 0)}
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}
                  style={styles.mt4}>
                  {card.label}
                </CustomText>
              </View>
            ))}
          </View>
        ) : null}

        {/* Activity Heatmap */}
        <ActivityGraphWidget activityData={dashboardData.user_activity} />

        {/* Overdue Issues */}
        {overdueIssues.length > 0 ? (
          <View style={styles.section}>
            <CustomText variant="Medium" weight="Semibold" style={styles.mb10}>
              Overdue Issues
            </CustomText>
            <View
              style={[
                styles.box,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              {overdueIssues.slice(0, 6).map((issue, idx) => (
                <TouchableOpacity
                  key={`${issue.id}-${idx}`}
                  onPress={() =>
                    navigation.navigate('IssueDetail', {
                      projectId: issue.project_id ?? issue.project,
                      issueId: issue.id,
                      title: `${issue.project__identifier ?? ''}-${issue.sequence_id ?? ''}`,
                    })
                  }
                  style={[
                    styles.issueRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    numberOfLines={1}
                    style={styles.flex1}>
                    {issue.name}
                  </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.textErrorColor}>
                    {formatShortDate(issue.target_date)}
                  </CustomText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}

        {/* Upcoming Issues */}
        {upcomingIssues.length > 0 ? (
          <View style={styles.section}>
            <CustomText variant="Medium" weight="Semibold" style={styles.mb10}>
              Upcoming Issues
            </CustomText>
            <View
              style={[
                styles.box,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              {upcomingIssues.slice(0, 6).map((issue, idx) => (
                <TouchableOpacity
                  key={`${issue.id}-${idx}`}
                  onPress={() =>
                    navigation.navigate('IssueDetail', {
                      projectId: issue.project_id ?? issue.project,
                      issueId: issue.id,
                      title: `${issue.project__identifier ?? ''}-${issue.sequence_id ?? ''}`,
                    })
                  }
                  style={[
                    styles.issueRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    numberOfLines={1}
                    style={styles.flex1}>
                    {issue.name}
                  </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.placeholderTextColor}>
                    {formatShortDate(issue.target_date)}
                  </CustomText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}

        {/* Issues by States */}
        {stateDistribution.length > 0 ? (
          <View style={styles.section}>
            <CustomText variant="Medium" weight="Semibold" style={styles.mb10}>
              Issues by State
            </CustomText>
            <View
              style={[
                styles.box,
                { borderColor: theme.borderSubtle01Color, padding: 14 },
              ]}>
              {stateDistribution.map((st, idx) => {
                const count = Number(st?.state_count ?? 0);
                const pct =
                  totalStateCount > 0 ? (count / totalStateCount) * 100 : 0;
                return (
                  <View key={idx} style={styles.stateBarRow}>
                    <View style={styles.stateLabelRow}>
                      <CustomText variant="Small" weight="Medium">
                        {st.state_group ?? st.name ?? 'State'}
                      </CustomText>
                      <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                        {`${count} (${Math.round(pct)}%)`}
                      </CustomText>
                    </View>
                    <View
                      style={[
                        styles.barTrack,
                        { backgroundColor: theme.tertiaryBackgroundDefaultColor },
                      ]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.max(4, pct)}%`,
                            backgroundColor: getPaletteColor(idx),
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Issues Closed This Month */}
        <View style={styles.section}>
          <View style={styles.closedHeader}>
            <CustomText variant="Medium" weight="Semibold">
              Issues Closed by You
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
            style={[
              styles.box,
              { borderColor: theme.borderSubtle01Color, padding: 14 },
            ]}>
            <CustomText variant="H4" weight="Bold" color={theme.primaryColour}>
              {String(completedIssues.length)}
            </CustomText>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              {`Issues closed in ${MONTH_LIST[(selectedMonth - 1 + 12) % 12]}`}
            </CustomText>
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
    gap: 8,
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
  wsLogoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wsName: {
    marginRight: 6,
    maxWidth: 200,
  },
  searchBtn: {
    position: 'relative',
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inboxBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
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
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt14: { marginTop: 14 },
  mb10: { marginBottom: 10 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  gridCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  section: {
    marginTop: 22,
  },
  box: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  issueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  flex1: { flex: 1, marginRight: 10 },
  stateBarRow: {
    marginBottom: 12,
  },
  stateLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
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
  monthRow: {
    height: 46,
    justifyContent: 'center',
    borderBottomWidth: 1,
  },
});
