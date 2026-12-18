import React, { useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Search, Star } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { ProjectLogo } from '../../components/Avatar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import {
  SwipeableTabs,
  type SwipeableTabItem,
} from '../../components/SwipeableTabs';
import { GlobalSearchSheet } from '../../sheets/GlobalSearchSheet';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchProjects,
  joinProject,
  setCurrentProject,
  toggleFavoriteProject,
} from '../../store/slices/projectsSlice';
import { Role, StateEnum, ToastType } from '../../types/enums';
import { showToast } from '../../store/slices/uiSlice';
import { formatShortDate } from '../../utils/timeManager';
import type { ProjectModel } from '../../types/models';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const PROJECT_TABS: SwipeableTabItem[] = [
  { key: 'projects', label: 'Projects' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'unjoined', label: 'Unjoined' },
];

export const ProjectsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.workspace.role);
  const projects = useAppSelector(s => s.projects.projects);
  const projectsStatus = useAppSelector(s => s.projects.projectsStatus);

  const [tabIdx, setTabIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const isAdminOrMember = role === Role.admin || role === Role.member;

  useEffect(() => {
    if (slug && projects.length === 0 && projectsStatus !== StateEnum.loading) {
      dispatch(fetchProjects({ slug }));
    }
    // Fetch on screen mount or workspace change when projects are empty
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, slug]);

  const onRefresh = async () => {
    if (!slug) return;
    setRefreshing(true);
    await dispatch(fetchProjects({ slug }));
    setRefreshing(false);
  };

  const joined = projects.filter(p => p.is_member !== false);
  const favorites = projects.filter(p => p.is_favorite);
  const unjoined = projects.filter(p => p.is_member === false);
  const tabLists = [joined, favorites, unjoined];

  const renderTabPage = (idx: number, data: ProjectModel[]) => {
    if (projectsStatus === StateEnum.error && projects.length === 0) {
      return <ErrorState onRetry={onRefresh} />;
    }
    if (
      (projectsStatus === StateEnum.loading ||
        projectsStatus === StateEnum.empty) &&
      projects.length === 0
    ) {
      return <ShimmerCardList count={6} />;
    }
    return (
      <FlatList
        nestedScrollEnabled
        style={styles.flex}
        data={data}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={
          data.length === 0 ? styles.emptyListContent : styles.listContent
        }
        ListEmptyComponent={
          <EmptyState
            illustration={<SvgAssets.emptyProject width={130} height={130} />}
            title={
              idx === 1
                ? 'No Favorite Projects'
                : idx === 2
                ? 'No Unjoined Projects'
                : 'No Projects Yet'
            }
            description={
              idx === 0
                ? 'Projects help organize issues, cycles, and modules for your team.'
                : idx === 1
                ? 'Star projects to pin them to your favorites.'
                : 'All available workspace projects have already been joined.'
            }
            actionLabel={
              idx === 0 && isAdminOrMember ? 'Add Project' : undefined
            }
            onActionPress={
              idx === 0 && isAdminOrMember
                ? () => navigation.navigate('CreateProject')
                : undefined
            }
          />
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primaryColour}
          />
        }
      />
    );
  };

  const openProject = (proj: ProjectModel) => {
    dispatch(setCurrentProject(proj));
    navigation.navigate('ProjectDetail', { projectId: proj.id });
  };

  const renderItem = ({ item }: { item: ProjectModel }) => (
    <TouchableOpacity
      onPress={() => openProject(item)}
      style={[
        styles.row,
        { borderBottomColor: theme.borderSubtle01Color },
      ]}>
      <ProjectLogo project={item} size={40} />
      <View style={styles.rowBody}>
        <CustomText variant="Medium" weight="Semibold" numberOfLines={1}>
          {item.name}
        </CustomText>
        <CustomText
          variant="XSmall"
          color={theme.placeholderTextColor}
          numberOfLines={1}>
          {`${item.identifier} · ${formatShortDate(item.created_at)}`}
        </CustomText>
      </View>

      {item.is_member === false ? (
        <CustomButton
          text="Join"
          loading={joiningId === item.id}
          onPress={async () => {
            if (!slug) return;
            setJoiningId(item.id);
            const res = await dispatch(joinProject({ slug, projectId: item.id }));
            setJoiningId(null);
            if (joinProject.fulfilled.match(res)) {
              dispatch(
                showToast({
                  message: 'Joined project successfully',
                  type: ToastType.success,
                }),
              );
            }
          }}
          style={styles.joinBtn}
        />
      ) : (
        <TouchableOpacity
          onPress={() => {
            if (!slug) return;
            dispatch(
              toggleFavoriteProject({
                slug,
                projectId: item.id,
                isFavorite: Boolean(item.is_favorite),
              }),
            );
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Star
            size={20}
            color={item.is_favorite ? '#F59E0B' : theme.placeholderTextColor}
            fill={item.is_favorite ? '#F59E0B' : 'transparent'}
          />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <View style={styles.header}>
        <CustomText variant="H4" weight="Semibold">
          Projects
        </CustomText>
        <View style={styles.actions}>
          {isAdminOrMember ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('CreateProject')}
              style={[
                styles.circleBtn,
                { backgroundColor: theme.primaryBackgroundSelectedColour },
              ]}>
              <Plus size={20} color={theme.secondaryTextColor} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={() => setSearchOpen(true)}
            style={[
              styles.circleBtn,
              { backgroundColor: theme.primaryBackgroundSelectedColour },
            ]}>
            <Search size={20} color={theme.secondaryTextColor} />
          </TouchableOpacity>
        </View>
      </View>

      <SwipeableTabs
        tabs={PROJECT_TABS}
        activeIndex={tabIdx}
        onChangeIndex={setTabIdx}>
        {tabLists.map((data, idx) => renderTabPage(idx, data))}
      </SwipeableTabs>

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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 12,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 10,
  },
  tabIndicator: {
    height: 3,
    width: '70%',
    borderRadius: 3,
    marginTop: 10,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 112,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 112,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  rowBody: {
    flex: 1,
    marginHorizontal: 12,
  },
  joinBtn: {
    width: 78,
    height: 34,
  },
});
