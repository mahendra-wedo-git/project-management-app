import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search } from 'lucide-react-native';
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
import { showToast } from '../../store/slices/uiSlice';
import { GroupBY, ProjectView, Role, StateEnum, ToastType } from '../../types/enums';
import type { IssueFilters, IssueItem, IssueViewConfig } from '../../types/models';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import { SwipeableTabs } from '../../components/SwipeableTabs';
import { CalendarIssuesView } from '../../components/issues/CalendarIssuesView';
import { IssuesControlBar } from '../../components/issues/IssuesControlBar';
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

export const MyIssuesScreen: React.FC = () => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const workspaceRole = useAppSelector(s => s.workspace.role);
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

  const canCreate = workspaceRole === Role.admin || workspaceRole === Role.member;

  const loadIssues = useCallback(() => {
    if (!slug || !userId) return;
    dispatch(fetchMyIssues({ slug, userId, tab: myIssuesTab }));
  }, [dispatch, slug, userId, myIssuesTab]);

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

  const handleCreateIssue = () => {
    if (projects.length === 0) {
      dispatch(
        showToast({
          message: 'You do not have any projects yet. Try creating one first.',
          type: ToastType.warning,
        }),
      );
      return;
    }
    navigation.navigate('CreateIssue', {
      projectId: projects[0].id,
      fromMyIssues: true,
    });
  };

  const renderContent = () => {
    if (myIssuesStatus === StateEnum.loading && myIssuesRaw.length === 0) {
      return <ShimmerCardList count={5} />;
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
            refreshing={myIssuesStatus === StateEnum.loading}
            onRefresh={loadIssues}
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
          <TouchableOpacity onPress={() => setSearchVisible(true)} style={styles.iconBtn}>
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
            <ShimmerCardList key={tab.key} count={5} />
          ),
        )}
      </SwipeableTabs>

      <IssuesControlBar
        canCreate={canCreate}
        showDisplay={myIssuesConfig.projectView !== ProjectView.calendar}
        activeFilterCount={activeFilterCount}
        onCreatePress={handleCreateIssue}
        onLayoutPress={() => setLayoutVisible(true)}
        onDisplayPress={() => setDisplayVisible(true)}
        onFilterPress={() => setFilterVisible(true)}
      />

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
  safe: { flex: 1, paddingBottom: 100 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: { padding: 4 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
});
