import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Archive, Settings } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchAllCycleViews } from '../../store/slices/cyclesSlice';
import {
  fetchIssues,
  moveIssueLocally,
  resetProjectIssues,
  saveIssueDisplayProperties,
  saveProjectViewConfig,
  setViewConfig,
  updateIssue,
} from '../../store/slices/issuesSlice';
import { fetchModules } from '../../store/slices/modulesSlice';
import { fetchPages } from '../../store/slices/pagesSlice';
import {
  fetchEstimates,
  fetchLabels,
  fetchProjectDetail,
  fetchProjectMemberMe,
  fetchProjectMembers,
  fetchStates,
  joinProject,
  resetActiveProjectData,
} from '../../store/slices/projectsSlice';
import { fetchViews } from '../../store/slices/viewsSlice';
import { GroupBY, ProjectView, StateEnum } from '../../types/enums';
import {
  canAccessAnyProjectSettings,
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../utils/permissions';
import type { IssueFilters, IssueItem, IssueViewConfig } from '../../types/models';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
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
import { LayoutSheet } from '../../sheets/LayoutSheet';
import { CyclesTabContent } from './cycles/CyclesTabContent';
import { ModulesTabContent } from './modules/ModulesTabContent';
import { PagesTabContent } from './pages/PagesTabContent';
import { ViewsTabContent } from './views/ViewsTabContent';

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectDetail'>;

type TabKey = 'issues' | 'cycles' | 'modules' | 'views' | 'pages';

export const ProjectDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId, initialTab } = route.params;
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const {
    projects,
    currentProject,
    role,
    rawRole: projectRawRole,
    statesStatus,
    projectDetailStatus,
  } = useAppSelector(s => s.projects);
  const {
    viewConfig,
    issuesStatus,
    rawIssues,
    groupedIssues,
    groupOrdering,
  } = useAppSelector(s => s.issues);

  const project = useMemo(
    () =>
      currentProject?.id === projectId
        ? currentProject
        : projects.find(p => p.id === projectId) || currentProject,
    [currentProject, projects, projectId],
  );

  const tabs = useMemo(() => {
    const list: { key: TabKey; label: string }[] = [{ key: 'issues', label: 'Issues' }];
    // if (project?.cycle_view !== false) list.push({ key: 'cycles', label: 'Cycles' });
    if (project?.module_view !== false) list.push({ key: 'modules', label: 'Modules' });
    if (project?.issue_views_view !== false) list.push({ key: 'views', label: 'Views' });
    if (project?.page_view !== false) list.push({ key: 'pages', label: 'Pages' });
    return list;
  }, [project]);

  const [selectedTab, setSelectedTab] = useState<TabKey>(
    tabs[initialTab || 0]?.key || 'issues',
  );
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [layoutSheetVisible, setLayoutSheetVisible] = useState(false);
  const [displaySheetVisible, setDisplaySheetVisible] = useState(false);

  const loadProjectData = useCallback(() => {
    if (!slug) return;
    dispatch(resetActiveProjectData(projectId));
    dispatch(resetProjectIssues(projectId));
    dispatch(fetchProjectDetail({ slug, projectId }));
    dispatch(fetchProjectMemberMe({ slug, projectId }));
    dispatch(fetchProjectMembers({ slug, projectId, currentUserId }));
    dispatch(fetchStates({ slug, projectId }));
    dispatch(fetchLabels({ slug, projectId }));
    dispatch(fetchEstimates({ slug, projectId }));
    dispatch(fetchAllCycleViews({ slug, projectId }));
    dispatch(fetchModules({ slug, projectId }));
    dispatch(fetchViews({ slug, projectId }));
    dispatch(fetchPages({ slug, projectId }));
  }, [dispatch, slug, projectId, currentUserId]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  useEffect(() => {
    if (!slug) return;
    dispatch(fetchIssues({ slug, projectId }));
  }, [dispatch, slug, projectId, viewConfig]);

  const effectiveProjectRole = resolveRoleLevel(projectRawRole, role);
  const canEdit = canCreateProjectEntity(effectiveProjectRole, 'issue');
  const canCreateView = canCreateProjectEntity(effectiveProjectRole, 'view');
  const canOpenSettings = canAccessAnyProjectSettings(effectiveProjectRole);

  const activeFilterCount = useMemo(() => {
    const f = viewConfig.filters;
    return [
      f.assignees,
      f.created_by,
      f.labels,
      f.priority,
      f.state,
      f.start_date,
      f.target_date,
    ].reduce((acc, arr) => acc + (arr && arr.length > 0 ? 1 : 0), 0);
  }, [viewConfig.filters]);

  const openIssue = (issue: IssueItem) => {
    navigation.navigate('IssueDetail', {
      projectId,
      issueId: issue.id,
      title: issue.name,
    });
  };

  const handleMoveIssue = async (issue: IssueItem, toGroupKey: string) => {
    if (!slug || !canEdit) return;
    const fromGroup = issue.state || '';
    if (fromGroup === toGroupKey) return;
    dispatch(moveIssueLocally({ issueId: issue.id, fromGroup, toGroup: toGroupKey }));
    await dispatch(
      updateIssue({
        slug,
        projectId,
        issueId: issue.id,
        data: { state: toGroupKey },
      }),
    );
  };

  const handleApplyLayout = (next: IssueViewConfig) => {
    dispatch(setViewConfig(next));
    if (slug) {
      dispatch(saveProjectViewConfig({ slug, projectId, config: next }));
      dispatch(
        saveIssueDisplayProperties({
          slug,
          projectId,
          displayProperties: next.displayProperties,
        }),
      );
    }
  };

  const handleSelectLayout = (nextView: ProjectView) => {
    const nextConfig: IssueViewConfig = {
      ...viewConfig,
      projectView: nextView,
      groupBY:
        nextView === ProjectView.kanban && viewConfig.groupBY === GroupBY.none
          ? GroupBY.state
          : viewConfig.groupBY,
    };
    handleApplyLayout(nextConfig);
  };

  const handleApplyFilters = (next: IssueFilters) => {
    const updated = { ...viewConfig, filters: next };
    dispatch(setViewConfig({ filters: next }));
    if (slug) {
      dispatch(saveProjectViewConfig({ slug, projectId, config: updated }));
    }
  };

  const renderIssuesTab = () => (
    <View style={styles.flex}>
      {issuesStatus === StateEnum.loading && rawIssues.length === 0 ? (
        <ShimmerCardList count={5} />
      ) : viewConfig.projectView === ProjectView.list ? (
        <ListIssuesView
          groupedIssues={groupedIssues}
          groupOrdering={groupOrdering}
          groupBy={viewConfig.groupBY}
          displayProperties={viewConfig.displayProperties}
          onIssuePress={openIssue}
          onQuickCreatePress={
            canEdit
              ? () => navigation.navigate('CreateIssue', { projectId })
              : undefined
          }
          refreshing={issuesStatus === StateEnum.loading}
          onRefresh={() => slug && dispatch(fetchIssues({ slug, projectId }))}
        />
      ) : viewConfig.projectView === ProjectView.calendar ? (
        <CalendarIssuesView
          issues={rawIssues}
          displayProperties={viewConfig.displayProperties}
          onIssuePress={openIssue}
        />
      ) : viewConfig.projectView === ProjectView.spreadsheet ? (
        <SpreadsheetIssuesView
          issues={rawIssues}
          displayProperties={viewConfig.displayProperties}
          onIssuePress={openIssue}
        />
      ) : (
        <KanbanBoardView
          groupedIssues={groupedIssues}
          groupOrdering={groupOrdering}
          groupBy={viewConfig.groupBY}
          displayProperties={viewConfig.displayProperties}
          onIssuePress={openIssue}
          onMoveIssue={canEdit ? handleMoveIssue : undefined}
          onQuickCreatePress={
            canEdit
              ? () => navigation.navigate('CreateIssue', { projectId })
              : undefined
          }
        />
      )}
    </View>
  );

  const renderRestricted = () => (
    <View style={styles.restrictedWrap}>
      <EmptyState
        title="You are not a member of this project"
        description="Join this public project to view and collaborate on its issues, cycles, and pages."
      />
      <CustomButton
        text="Join Project"
        onPress={async () => {
          if (!slug) return;
          await dispatch(joinProject({ slug, projectId }));
          loadProjectData();
        }}
      />
    </View>
  );

  const showBottomControls =
    selectedTab === 'issues' &&
    statesStatus !== StateEnum.restricted &&
    !(projectDetailStatus === StateEnum.error && !project);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title={project?.name || 'Project'}
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
        actions={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => navigation.navigate('ArchivedIssues', { projectId })}
              style={styles.iconBtn}>
              <Archive size={19} color={theme.primaryTextColor} />
            </TouchableOpacity>
            {canOpenSettings ? (
              <TouchableOpacity
                onPress={() => navigation.navigate('ProjectSettings', { projectId })}
                style={styles.iconBtn}>
                <Settings size={19} color={theme.primaryTextColor} />
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      {statesStatus === StateEnum.restricted ? (
        renderRestricted()
      ) : projectDetailStatus === StateEnum.error && !project ? (
        <View style={styles.restrictedWrap}>
          <EmptyState
            title="Could not load project"
            description="Check your connection and try again."
            actionLabel="Retry"
            onActionPress={loadProjectData}
          />
        </View>
      ) : (
        <SwipeableTabs
          tabs={tabs}
          activeIndex={Math.max(
            0,
            tabs.findIndex(t => t.key === selectedTab),
          )}
          onChangeIndex={idx => {
            const next = tabs[idx]?.key;
            if (next) {
              setSelectedTab(next);
            }
          }}
          scrollableTabBar
          lazy
          swipeEnabled={
            selectedTab !== 'issues' ||
            (viewConfig.projectView !== ProjectView.kanban &&
              viewConfig.projectView !== ProjectView.spreadsheet)
          }>
          {tabs.map(tab => {
            if (tab.key === 'issues') {
              return (
                <View key="issues" style={styles.flex}>
                  {renderIssuesTab()}
                </View>
              );
            }
            if (tab.key === 'cycles') {
              return <CyclesTabContent key="cycles" projectId={projectId} />;
            }
            if (tab.key === 'modules') {
              return <ModulesTabContent key="modules" projectId={projectId} />;
            }
            if (tab.key === 'views') {
              return <ViewsTabContent key="views" projectId={projectId} />;
            }
            return <PagesTabContent key="pages" projectId={projectId} />;
          })}
        </SwipeableTabs>
      )}

      {showBottomControls ? (
        <IssuesControlBar
          canCreate={canEdit}
          showDisplay={viewConfig.projectView !== ProjectView.calendar}
          activeFilterCount={activeFilterCount}
          bottomInset={insets.bottom}
          onCreatePress={() => navigation.navigate('CreateIssue', { projectId })}
          onLayoutPress={() => setLayoutSheetVisible(true)}
          onDisplayPress={() => setDisplaySheetVisible(true)}
          onFilterPress={() => setFilterSheetVisible(true)}
        />
      ) : null}

      <LayoutSheet
        visible={layoutSheetVisible}
        onClose={() => setLayoutSheetVisible(false)}
        currentView={viewConfig.projectView}
        onSelect={handleSelectLayout}
      />
      <DisplaySheet
        visible={displaySheetVisible}
        onClose={() => setDisplaySheetVisible(false)}
        config={viewConfig}
        hasEstimate={Boolean(project?.estimate)}
        onApply={handleApplyLayout}
        onSetDefault={handleApplyLayout}
      />
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        filters={viewConfig.filters}
        onApply={handleApplyFilters}
        onSaveView={
          canCreateView
            ? nextFilters => {
                handleApplyFilters(nextFilters);
                setFilterSheetVisible(false);
                navigation.navigate('CreateView', { projectId });
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { padding: 4 },
  padded: { padding: 16 },
  restrictedWrap: { flex: 1, padding: 24, justifyContent: 'center', gap: 16 },
});
