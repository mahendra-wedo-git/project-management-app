import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgAssets } from '../../assets';
import { CustomAppBar } from '../../components/CustomAppBar';
import { EmptyState } from '../../components/EmptyState';
import { ListIssuesView } from '../../components/issues/ListIssuesView';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchIssues } from '../../store/slices/issuesSlice';
import { StateEnum } from '../../types/enums';
import type { RootStackParamList } from '../../navigation/types';

type Route = RouteProp<RootStackParamList, 'ArchivedIssues'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

export const ArchivedIssuesScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { projectId } = route.params;
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const archivedIssues = useAppSelector(s => s.issues.archivedIssues);
  const archivedGrouped = useAppSelector(s => s.issues.archivedGrouped);
  const archivedOrdering = useAppSelector(s => s.issues.archivedOrdering);
  const archivedStatus = useAppSelector(s => s.issues.archivedStatus);
  const viewConfig = useAppSelector(s => s.issues.viewConfig);

  useEffect(() => {
    if (slug && projectId) {
      dispatch(fetchIssues({ slug, projectId, archived: true }));
    }
  }, [slug, projectId, dispatch]);

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Archived Issues"
        onLeftPress={() => navigation.goBack()}
      />

      {archivedStatus === StateEnum.loading ? (
        <ShimmerCardList count={5} />
      ) : archivedIssues.length === 0 ? (
        <EmptyState
          illustration={<SvgAssets.issueArchive width={130} height={130} />}
          title="Archived Issues will be shown here"
          description="All issues in completed or cancelled groups for the configured period can be viewed here."
        />
      ) : (
        <ListIssuesView
          groupedIssues={archivedGrouped}
          groupOrdering={archivedOrdering}
          groupBy={viewConfig.groupBY}
          displayProperties={viewConfig.displayProperties}
          onIssuePress={issue =>
            navigation.navigate('IssueDetail', {
              projectId,
              issueId: issue.id,
              isArchive: true,
              title: `${issue.project_detail?.identifier ?? ''}-${issue.sequence_id}`,
            })
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
});
