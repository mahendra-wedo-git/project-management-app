import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LayoutGrid, Pencil, SlidersHorizontal } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  emptyFilters,
  fetchIssues,
  moveIssueLocally,
  setViewConfig,
  updateIssue,
} from '../../../store/slices/issuesSlice';
import { fetchViewDetail } from '../../../store/slices/viewsSlice';
import { ProjectView, StateEnum } from '../../../types/enums';
import {
  canCreateProjectEntity,
  canEditView,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { IssueFilters, IssueItem, IssueViewConfig } from '../../../types/models';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { ShimmerCardList } from '../../../components/ShimmerLoader';
import { CalendarIssuesView } from '../../../components/issues/CalendarIssuesView';
import { KanbanBoardView } from '../../../components/issues/KanbanBoardView';
import { ListIssuesView } from '../../../components/issues/ListIssuesView';
import { SpreadsheetIssuesView } from '../../../components/issues/SpreadsheetIssuesView';
import { FilterSheet } from '../../../sheets/FilterSheet';
import { ViewsAndLayoutSheet } from '../../../sheets/ViewsAndLayoutSheet';

type Props = NativeStackScreenProps<RootStackParamList, 'ViewDetail'>;

export const ViewDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId, viewId, title } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const viewFromList = useAppSelector(s => s.views.views.find(v => v.id === viewId));
  const viewDetail = useAppSelector(s => s.views.viewDetail);
  const view = viewFromList || viewDetail;
  const {
    viewConfig,
    issuesStatus,
    rawIssues,
    groupedIssues,
    groupOrdering,
  } = useAppSelector(s => s.issues);
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canEditViewAction =
    canCreateProjectEntity(effectiveProjectRole, 'view') &&
    canEditView(view?.owned_by, currentUserId);
  const canEditIssue = canCreateProjectEntity(effectiveProjectRole, 'issue');

  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [layoutSheetVisible, setLayoutSheetVisible] = useState(false);

  useEffect(() => {
    if (!slug) return;
    if (!viewFromList) {
      dispatch(fetchViewDetail({ slug, projectId, viewId }));
    }
  }, [dispatch, slug, projectId, viewId, viewFromList]);

  useEffect(() => {
    if (!view?.query_data) return;
    const q = view.query_data;
    dispatch(
      setViewConfig({
        filters: {
          ...emptyFilters,
          assignees: q.assignees || [],
          created_by: q.created_by || [],
          labels: q.labels || [],
          priority: q.priority || [],
          state: q.state || [],
          start_date: q.start_date || [],
          target_date: q.target_date || [],
        },
      }),
    );
  }, [dispatch, view?.id, view?.query_data]);

  useEffect(() => {
    if (!slug) return;
    dispatch(fetchIssues({ slug, projectId }));
  }, [dispatch, slug, projectId, viewConfig]);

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
    if (!slug || !canEditIssue) return;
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

  const renderIssueBody = () => {
    if (issuesStatus === StateEnum.loading && rawIssues.length === 0) {
      return <ShimmerCardList count={5} />;
    }
    switch (viewConfig.projectView) {
      case ProjectView.list:
        return (
          <ListIssuesView
            groupedIssues={groupedIssues}
            groupOrdering={groupOrdering}
            groupBy={viewConfig.groupBY}
            displayProperties={viewConfig.displayProperties}
            onIssuePress={openIssue}
            refreshing={issuesStatus === StateEnum.loading}
            onRefresh={() => slug && dispatch(fetchIssues({ slug, projectId }))}
          />
        );
      case ProjectView.calendar:
        return (
          <CalendarIssuesView
            issues={rawIssues}
            displayProperties={viewConfig.displayProperties}
            onIssuePress={openIssue}
          />
        );
      case ProjectView.spreadsheet:
        return (
          <SpreadsheetIssuesView
            issues={rawIssues}
            displayProperties={viewConfig.displayProperties}
            onIssuePress={openIssue}
          />
        );
      default:
        return (
          <KanbanBoardView
            groupedIssues={groupedIssues}
            groupOrdering={groupOrdering}
            groupBy={viewConfig.groupBY}
            displayProperties={viewConfig.displayProperties}
            onIssuePress={openIssue}
            onMoveIssue={handleMoveIssue}
          />
        );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title={view?.name || title || 'View'}
        onLeftPress={() => navigation.goBack()}
        actions={
          canEditViewAction ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateView', { projectId, viewId })}
              style={styles.iconBtn}>
              <Pencil size={18} color={theme.primaryTextColor} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      <View
        style={[
          styles.toolbar,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderBottomColor: theme.borderSubtle01Color,
          },
        ]}>
        <TouchableOpacity
          onPress={() => setLayoutSheetVisible(true)}
          style={[styles.toolBtn, { borderColor: theme.borderSubtle01Color }]}>
          <LayoutGrid size={15} color={theme.primaryTextColor} />
          <CustomText variant="Small">Layout</CustomText>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setFilterSheetVisible(true)}
          style={[styles.toolBtn, { borderColor: theme.borderSubtle01Color }]}>
          <SlidersHorizontal size={15} color={theme.primaryTextColor} />
          <CustomText variant="Small">
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </CustomText>
        </TouchableOpacity>
      </View>

      <View style={styles.flex}>{renderIssueBody()}</View>

      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        filters={viewConfig.filters}
        onApply={(next: IssueFilters) => dispatch(setViewConfig({ filters: next }))}
      />
      <ViewsAndLayoutSheet
        visible={layoutSheetVisible}
        onClose={() => setLayoutSheetVisible(false)}
        config={viewConfig}
        onApply={(next: IssueViewConfig) => dispatch(setViewConfig(next))}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  iconBtn: { padding: 4 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  padded: { padding: 16 },
});
