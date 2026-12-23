import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppWindow, Funnel, List, Search } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchMyIssues,
  setMyIssuesConfig,
  setMyIssuesTab,
} from '../../store/slices/issuesSlice';
import { fetchProjects } from '../../store/slices/projectsSlice';
import { GroupBY, ProjectView, StateEnum } from '../../types/enums';
import type { IssueFilters, IssueItem, IssueViewConfig } from '../../types/models';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ShimmerBox } from '../../components/ShimmerLoader';
import { SwipeableTabs } from '../../components/SwipeableTabs';
import { CalendarIssuesView } from '../../components/issues/CalendarIssuesView';
import { KanbanBoardView } from '../../components/issues/KanbanBoardView';
import { ListIssuesView } from '../../components/issues/ListIssuesView';
import { SpreadsheetIssuesView } from '../../components/issues/SpreadsheetIssuesView';
import { DisplaySheet } from '../../sheets/DisplaySheet';
import { FilterSheet } from '../../sheets/FilterSheet';
import { GlobalSearchSheet } from '../../sheets/GlobalSearchSheet';
import { LayoutSheet } from '../../sheets/LayoutSheet';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const TABS: Array<{ key: 'assigned' | 'created' | 'subscribed'; label: string }> = [
  { key: 'assigned', label: 'Assigned' },
  { key: 'created', label: 'Created' },
  { key: 'subscribed', label: 'Subscribed' },
];

const SKELETON_GROUPS = [3, 4, 5];

const ListViewSkeleton: React.FC = () => {
  const theme = useTheme();
  const shimmerPillStyle = useMemo(
    () => ({
      marginLeft: 12,
      backgroundColor: theme.isDark
        ? theme.tertiaryBackgroundDefaultColor
        : theme.borderSubtle01Color,
    }),
    [theme.isDark, theme.tertiaryBackgroundDefaultColor, theme.borderSubtle01Color],
  );

  const shimmerFillStyle = useMemo(
    () => ({
      backgroundColor: theme.isDark
        ? theme.tertiaryBackgroundDefaultColor
        : theme.borderSubtle01Color,
    }),
    [theme.isDark, theme.tertiaryBackgroundDefaultColor, theme.borderSubtle01Color],
  );

  return (
    <ScrollView
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      style={styles.flex}
      contentContainerStyle={styles.skeletonScroll}>
      {SKELETON_GROUPS.map((rowCount, groupIdx) => (
        <View key={`skeleton-group-${groupIdx}`} style={styles.fullWidth}>
          <View
            style={[
              styles.skeletonGroupHeader,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderBottomColor: theme.borderSubtle01Color,
              },
            ]}>
            <ShimmerBox
              height={14}
              width={88}
              borderRadius={4}
              style={shimmerFillStyle}
            />
            <ShimmerBox
              height={22}
              width={28}
              borderRadius={11}
              style={shimmerPillStyle}
            />
          </View>
          {Array.from({ length: rowCount }).map((_, rowIdx) => (
            <View
              key={`skeleton-row-${groupIdx}-${rowIdx}`}
              style={[
                styles.skeletonRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <ShimmerBox
                height={18}
                width={18}
                borderRadius={9}
                style={shimmerFillStyle}
              />
              <ShimmerBox
                height={13}
                width={68}
                borderRadius={4}
                style={shimmerFillStyle}
              />
              <View style={styles.skeletonTitleWrap}>
                <ShimmerBox
                  height={14}
                  width="100%"
                  borderRadius={4}
                  style={shimmerFillStyle}
                />
              </View>
              <ShimmerBox
                height={28}
                width={28}
                borderRadius={5}
                style={shimmerFillStyle}
              />
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
};

export const MyIssuesScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userId = useAppSelector(s => s.profile.userProfile?.id || '');
  const projects = useAppSelector(s => s.projects.projects);
  const {
    myIssuesRaw,
    myIssuesGrouped,
    myIssuesOrdering,
    myIssuesConfig,
    myIssuesTab,
    myIssuesStatus,
  } = useAppSelector(s => s.issues);

  const [filterVisible, setFilterVisible] = useState(false);
  const [layoutVisible, setLayoutVisible] = useState(false);
  const [displayVisible, setDisplayVisible] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const loadIssues = useCallback(() => {
    if (!slug || !userId) return Promise.resolve();
    return dispatch(fetchMyIssues({ slug, userId, tab: myIssuesTab }));
  }, [dispatch, slug, userId, myIssuesTab]);

  const handleRefresh = useCallback(async () => {
    setManualRefreshing(true);
    try {
      await loadIssues();
    } finally {
      setManualRefreshing(false);
    }
  }, [loadIssues]);

  useEffect(() => {
    if (slug && projects.length === 0) {
      dispatch(fetchProjects({ slug }));
    }
  }, [dispatch, slug, projects.length]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues, myIssuesConfig]);

  const activeFilterCount = useMemo(() => {
    const f = myIssuesConfig.filters;
    return [
      f.assignees,
      f.created_by,
      f.labels,
      f.priority,
      f.state,
      f.start_date,
      f.target_date,
    ].reduce((acc, arr) => acc + (arr && arr.length > 0 ? 1 : 0), 0);
  }, [myIssuesConfig.filters]);

  const openIssue = (issue: IssueItem) => {
    const pid = issue.project || projects[0]?.id || '';
    if (!pid) return;
    navigation.navigate('IssueDetail', {
      projectId: pid,
      issueId: issue.id,
      title: issue.name,
    });
  };

  const renderContent = () => {
    if (myIssuesStatus === StateEnum.loading && !manualRefreshing) {
      return <ListViewSkeleton />;
    }

    if (projects.length === 0 && myIssuesRaw.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <EmptyState
            title="No issues assigned yet"
            description="Issues assigned to you, created by you, or subscribed by you appear here."
          />
        </View>
      );
    }

    switch (myIssuesConfig.projectView) {
      case ProjectView.list:
        return (
          <ListIssuesView
            groupedIssues={myIssuesGrouped}
            groupOrdering={myIssuesOrdering}
            groupBy={myIssuesConfig.groupBY}
            displayProperties={myIssuesConfig.displayProperties}
            onIssuePress={openIssue}
            refreshing={manualRefreshing}
            onRefresh={handleRefresh}
          />
        );
      case ProjectView.calendar:
        return (
          <CalendarIssuesView
            issues={myIssuesRaw}
            displayProperties={myIssuesConfig.displayProperties}
            onIssuePress={openIssue}
          />
        );
      case ProjectView.spreadsheet:
        return (
          <SpreadsheetIssuesView
            issues={myIssuesRaw}
            displayProperties={myIssuesConfig.displayProperties}
            onIssuePress={openIssue}
          />
        );
      default:
        return (
          <KanbanBoardView
            groupedIssues={myIssuesGrouped}
            groupOrdering={myIssuesOrdering}
            groupBy={myIssuesConfig.groupBY}
            displayProperties={myIssuesConfig.displayProperties}
            onIssuePress={openIssue}
          />
        );
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <View style={[styles.header, { borderBottomColor: theme.borderSubtle01Color }]}>
        <CustomText variant="H4" weight="Bold">
          My Issues
        </CustomText>
        <View style={styles.headerActions}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Layout"
            onPress={() => setLayoutVisible(true)}
            style={styles.iconBtn}>
            <List size={20} color={theme.primaryTextColor} />
          </TouchableOpacity>
          {myIssuesConfig.projectView !== ProjectView.calendar ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Display"
              onPress={() => setDisplayVisible(true)}
              style={styles.iconBtn}>
              <AppWindow size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Filters"
            onPress={() => setFilterVisible(true)}
            style={styles.iconBtn}>
            <Funnel
              size={20}
              color={
                activeFilterCount > 0 ? theme.primaryColour : theme.primaryTextColor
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
                  {String(activeFilterCount)}
                </CustomText>
              </View>
            ) : null}
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={() => setSearchVisible(true)}
            style={styles.iconBtn}>
            <Search size={20} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>
      </View>

      <SwipeableTabs
        tabs={TABS}
        activeIndex={Math.max(
          0,
          TABS.findIndex(t => t.key === myIssuesTab),
        )}
        onChangeIndex={idx => dispatch(setMyIssuesTab(TABS[idx].key))}
        swipeEnabled={
          myIssuesConfig.projectView !== ProjectView.kanban &&
          myIssuesConfig.projectView !== ProjectView.spreadsheet
        }>
        {TABS.map(tab =>
          tab.key === myIssuesTab ? (
            <View key={tab.key} style={styles.flex}>
              {renderContent()}
            </View>
          ) : (
            <ListViewSkeleton key={tab.key} />
          ),
        )}
      </SwipeableTabs>

      <FilterSheet
        visible={filterVisible}
        onClose={() => setFilterVisible(false)}
        filters={myIssuesConfig.filters}
        hideStateFilter
        hideAssigneeFilter
        onApply={(next: IssueFilters) => dispatch(setMyIssuesConfig({ filters: next }))}
      />
      <LayoutSheet
        visible={layoutVisible}
        onClose={() => setLayoutVisible(false)}
        currentView={myIssuesConfig.projectView}
        onSelect={nextView =>
          dispatch(
            setMyIssuesConfig({
              projectView: nextView,
              groupBY:
                nextView === ProjectView.kanban &&
                  myIssuesConfig.groupBY === GroupBY.none
                  ? GroupBY.stateGroups
                  : myIssuesConfig.groupBY,
            }),
          )
        }
      />
      <DisplaySheet
        visible={displayVisible}
        onClose={() => setDisplayVisible(false)}
        config={myIssuesConfig}
        isMyIssues
        onApply={(next: IssueViewConfig) => dispatch(setMyIssuesConfig(next))}
        onSetDefault={(next: IssueViewConfig) =>
          dispatch(setMyIssuesConfig(next))
        }
      />
      <GlobalSearchSheet
        visible={searchVisible}
        onClose={() => setSearchVisible(false)}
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, paddingBottom: 92 },
  flex: { flex: 1 },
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
    gap: 12,
  },
  iconBtn: {
    position: 'relative',
    padding: 4,
  },
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -3,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  fullWidth: {
    width: '100%',
  },
  skeletonScroll: {
    flexGrow: 1,
    width: '100%',
    paddingBottom: 16,
  },
  skeletonGroupHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  skeletonRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  skeletonTitleWrap: {
    flex: 1,
  },
});
