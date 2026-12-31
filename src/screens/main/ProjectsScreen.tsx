import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Check,
  Funnel,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { MemberAvatar } from '../../components/Avatar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { StateGroupIcon } from '../../components/StateAndPriorityIcons';
import {
  SwipeableTabs,
  type SwipeableTabItem,
} from '../../components/SwipeableTabs';
import {
  DEFAULT_PROJECT_DISPLAY_PROPS,
  ProjectCardSkeleton,
  ProjectListCard,
  type ProjectDisplayProps,
} from '../../components/projects/ProjectListCard';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchProjects,
  fetchWorkspaceProjectLabels,
  fetchWorkspaceProjectStates,
  joinProject,
  setCurrentProject,
  toggleFavoriteProject,
  updateProject,
} from '../../store/slices/projectsSlice';
import { fetchWorkspaceMembers } from '../../store/slices/workspaceSlice';
import { StateEnum, ToastType } from '../../types/enums';
import {
  canCreateProject,
  canEditProject,
  resolveRoleLevel,
} from '../../utils/permissions';
import { showToast } from '../../store/slices/uiSlice';
import type { ProjectModel } from '../../types/models';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type ProjectOrderBy =
  | '-created_at'
  | 'created_at'
  | 'name'
  | '-name'
  | '-members_length'
  | 'state'
  | 'priority';

interface ProjectFilterState {
  myProjects: boolean;
  access: string[];
  state: string[];
  priority: string[];
  lead: string[];
  labels: string[];
}

const EMPTY_PROJECT_FILTERS: ProjectFilterState = {
  myProjects: false,
  access: [],
  state: [],
  priority: [],
  lead: [],
  labels: [],
};

const PROJECT_TABS: SwipeableTabItem[] = [
  { key: 'projects', label: 'Projects' },
  { key: 'favorites', label: 'Favorites' },
  // { key: 'unjoined', label: 'Unjoined' },
];

const PRIORITIES: Array<{ key: string; label: string }> = [
  { key: 'urgent', label: 'Urgent' },
  { key: 'high', label: 'High' },
  { key: 'medium', label: 'Medium' },
  { key: 'low', label: 'Low' },
  { key: 'none', label: 'None' },
];

const ORDER_OPTIONS: Array<{
  key: ProjectOrderBy;
  label: string;
  workflowOnly?: boolean;
}> = [
  { key: '-created_at', label: 'Created date (newest)' },
  { key: 'created_at', label: 'Created date (oldest)' },
  { key: 'name', label: 'Name (A → Z)' },
  { key: '-name', label: 'Name (Z → A)' },
  { key: '-members_length', label: 'Most members' },
  { key: 'state', label: 'State', workflowOnly: true },
  { key: 'priority', label: 'Priority', workflowOnly: true },
];

const DISPLAY_PROPERTY_ITEMS: Array<{
  key: keyof ProjectDisplayProps;
  label: string;
}> = [
  { key: 'state', label: 'State' },
  { key: 'priority', label: 'Priority' },
  { key: 'lead', label: 'Lead' },
  { key: 'labels', label: 'Labels' },
  { key: 'date', label: 'Start & Deadline dates' },
];

function toggleInArray(arr: string[], val: string): string[] {
  return arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val];
}

function getLeadId(project: ProjectModel): string | null {
  if (!project.project_lead) return null;
  if (typeof project.project_lead === 'string') return project.project_lead;
  return project.project_lead.id ?? null;
}

export const ProjectsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const role = useAppSelector(s => s.workspace.role);
  const workspaceRawRole = useAppSelector(s => s.workspace.rawRole);
  const webUrl = useAppSelector(s => s.config.data.webUrl);
  const {
    projects,
    projectsStatus,
    workspaceProjectStates,
    workspaceProjectLabels,
    roleByProjectId,
  } = useAppSelector(s => s.projects);

  const [tabIdx, setTabIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const [orderBy, setOrderBy] = useState<ProjectOrderBy>('-created_at');
  const [displayProps, setDisplayProps] = useState<ProjectDisplayProps>(
    DEFAULT_PROJECT_DISPLAY_PROPS,
  );
  const [filters, setFilters] = useState<ProjectFilterState>(
    EMPTY_PROJECT_FILTERS,
  );

  const [displaySheetOpen, setDisplaySheetOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [editingField, setEditingField] = useState<{
    project: ProjectModel;
    field: 'state' | 'priority' | 'lead' | 'labels';
  } | null>(null);

  const effectiveWorkspaceRole = resolveRoleLevel(workspaceRawRole, role);
  const isAdminOrMember = canCreateProject(effectiveWorkspaceRole);
  const getProjectCanEdit = useCallback(
    (proj: ProjectModel) => {
      const projRole = Number(
        roleByProjectId[proj.id] ||
          (proj as any).member_role ||
          effectiveWorkspaceRole ||
          0,
      );
      return canEditProject(
        projRole,
        (proj as any).archived_at,
        proj.is_member,
      );
    },
    [roleByProjectId, effectiveWorkspaceRole],
  );
  const statesEnabled =
    Boolean(selectedWorkspace?.enable_project_states) ||
    workspaceProjectStates.length > 0 ||
    projects.some(p => Boolean(p.state));

  const loadAll = useCallback(async () => {
    if (!slug) return;
    await Promise.all([
      dispatch(fetchProjects({ slug })),
      dispatch(fetchWorkspaceProjectStates(slug)),
      dispatch(fetchWorkspaceProjectLabels(slug)),
      workspaceMembers.length === 0
        ? dispatch(fetchWorkspaceMembers(slug))
        : Promise.resolve(),
    ]);
  }, [dispatch, slug, workspaceMembers.length]);

  useEffect(() => {
    if (slug) {
      loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const onRefresh = async () => {
    if (!slug) return;
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const activeFilterCount = useMemo(() => {
    let count = filters.myProjects ? 1 : 0;
    count += filters.access.length;
    count += filters.state.length;
    count += filters.priority.length;
    count += filters.lead.length;
    count += filters.labels.length;
    return count;
  }, [filters]);

  const filterAndOrder = useCallback(
    (source: ProjectModel[]): ProjectModel[] => {
      const q = searchQuery.trim().toLowerCase();
      const stateRank = new Map<string, number>();
      workspaceProjectStates.forEach((st, idx) => stateRank.set(st.id, idx));

      const filtered = source.filter(p => {
        if (p.archived_at) return false;
        if (q) {
          const matchesQuery =
            p.name.toLowerCase().includes(q) ||
            p.identifier.toLowerCase().includes(q);
          if (!matchesQuery) return false;
        }
        if (filters.myProjects && p.is_member === false) return false;
        if (
          filters.access.length > 0 &&
          !filters.access.includes(String(p.network ?? 2))
        ) {
          return false;
        }
        if (
          statesEnabled &&
          filters.state.length > 0 &&
          (!p.state || !filters.state.includes(p.state))
        ) {
          return false;
        }
        if (
          statesEnabled &&
          filters.priority.length > 0 &&
          !filters.priority.includes(String(p.priority ?? 'none').toLowerCase())
        ) {
          return false;
        }
        if (filters.lead.length > 0) {
          const lid = getLeadId(p);
          if (!lid || !filters.lead.includes(lid)) return false;
        }
        if (statesEnabled && filters.labels.length > 0) {
          const pids: string[] = Array.isArray(p.label_ids)
            ? p.label_ids
            : Array.isArray(p.labels)
            ? p.labels
            : [];
          if (!filters.labels.some(id => pids.includes(id))) return false;
        }
        return true;
      });

      return [...filtered].sort((a, b) => {
        switch (orderBy) {
          case 'name':
            return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
          case '-name':
            return b.name.toLowerCase().localeCompare(a.name.toLowerCase());
          case 'created_at':
            return String(a.created_at ?? '').localeCompare(
              String(b.created_at ?? ''),
            );
          case '-created_at':
            return String(b.created_at ?? '').localeCompare(
              String(a.created_at ?? ''),
            );
          case '-members_length':
            return (
              (Array.isArray(b.members) ? b.members.length : 0) -
              (Array.isArray(a.members) ? a.members.length : 0)
            );
          case 'state':
            return (
              (a.state ? stateRank.get(a.state) ?? 999 : 999) -
              (b.state ? stateRank.get(b.state) ?? 999 : 999)
            );
          case 'priority': {
            const pa = PRIORITIES.findIndex(
              p => p.key === String(a.priority ?? 'none').toLowerCase(),
            );
            const pb = PRIORITIES.findIndex(
              p => p.key === String(b.priority ?? 'none').toLowerCase(),
            );
            return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
          }
          default:
            return 0;
        }
      });
    },
    [
      searchQuery,
      filters,
      orderBy,
      statesEnabled,
      workspaceProjectStates,
    ],
  );

  const tabLists = useMemo(() => {
    const joined = filterAndOrder(projects.filter(p => p.is_member !== false));
    const favorites = filterAndOrder(projects.filter(p => Boolean(p.is_favorite)));
    // const unjoined = filterAndOrder(projects.filter(p => p.is_member === false));
    return [joined, favorites]; // , unjoined
  }, [projects, filterAndOrder]);

  const openProject = (proj: ProjectModel) => {
    dispatch(setCurrentProject(proj));
    navigation.navigate('ProjectDetail', { projectId: proj.id });
  };

  const handleJoin = async (projectId: string) => {
    if (!slug) return;
    setJoiningId(projectId);
    const res = await dispatch(joinProject({ slug, projectId }));
    setJoiningId(null);
    if (joinProject.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: 'Joined project successfully',
          type: ToastType.success,
        }),
      );
    }
  };

  const handleToggleFavorite = (proj: ProjectModel) => {
    if (!slug) return;
    dispatch(
      toggleFavoriteProject({
        slug,
        projectId: proj.id,
        isFavorite: Boolean(proj.is_favorite),
      }),
    );
  };

  const handleProjectFieldUpdate = async (
    proj: ProjectModel,
    data: Record<string, any>,
  ) => {
    if (!slug || !getProjectCanEdit(proj)) return;
    const res = await dispatch(
      updateProject({ slug, projectId: proj.id, data }),
    );
    if (updateProject.rejected.match(res)) {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Could not update project.'),
          type: ToastType.failure,
        }),
      );
    }
  };

  const renderProjectCard = ({
    item,
    index,
  }: {
    item: ProjectModel;
    index: number;
  }) => (
    <AnimatedListItem
      index={index}
      staggerMs={38}
      maxStaggerIndex={6}
      translateY={12}>
      <ProjectListCard
        project={item}
        workspaceSlug={slug}
        webUrl={webUrl}
        states={workspaceProjectStates}
        labels={workspaceProjectLabels}
        workspaceMembers={workspaceMembers}
        showWorkflowProperties={statesEnabled}
        displayProps={displayProps}
        canEdit={getProjectCanEdit(item)}
        joining={joiningId === item.id}
        onPress={() => openProject(item)}
        onToggleFavorite={() => handleToggleFavorite(item)}
        onJoinPress={() => handleJoin(item.id)}
        onEditField={field => setEditingField({ project: item, field })}
      />
    </AnimatedListItem>
  );

  const renderEmpty = (idx: number) => (
    <EmptyState
      illustration={<SvgAssets.emptyProject width={130} height={130} />}
      title={
        activeFilterCount > 0 || searchQuery.trim().length > 0
          ? 'No matching projects'
          : idx === 1
          ? 'No Favorite Projects'
          : idx === 2
          ? 'No Unjoined Projects'
          : 'No Projects Yet'
      }
      description={
        activeFilterCount > 0 || searchQuery.trim().length > 0
          ? 'Try clearing your search or filters.'
          : idx === 0
          ? 'Projects help organize tickets, cycles, and modules for your team.'
          : idx === 1
          ? 'Star projects to pin them to your favorites.'
          : 'All available workspace projects have already been joined.'
      }
      actionLabel={
        activeFilterCount > 0
          ? 'Clear Filters'
          : idx === 0 && isAdminOrMember
          ? 'Add Project'
          : undefined
      }
      onActionPress={
        activeFilterCount > 0
          ? () => setFilters(EMPTY_PROJECT_FILTERS)
          : idx === 0 && isAdminOrMember
          ? () => navigation.navigate('CreateProject')
          : undefined
      }
    />
  );

  const renderTabPage = (idx: number, data: ProjectModel[]) => {
    if (projectsStatus === StateEnum.error && projects.length === 0) {
      return <ErrorState onRetry={onRefresh} />;
    }
    if (
      (projectsStatus === StateEnum.loading ||
        projectsStatus === StateEnum.empty) &&
      projects.length === 0
    ) {
      return (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}>
          {Array.from({ length: 4 }).map((_, sIdx) => (
            <ProjectCardSkeleton key={`proj-skel-${sIdx}`} />
          ))}
        </ScrollView>
      );
    }

    return (
      <FlatList
        nestedScrollEnabled
        style={styles.flex}
        data={data}
        keyExtractor={item => item.id}
        renderItem={renderProjectCard}
        contentContainerStyle={
          data.length === 0 ? styles.emptyListContent : styles.listContent
        }
        ListEmptyComponent={renderEmpty(idx)}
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

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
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
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.backBtn}>
            <ArrowLeft size={22} color={theme.primaryTextColor} />
          </TouchableOpacity>
          <CustomText variant="H4" weight="Semibold" numberOfLines={1}>
            Projects
          </CustomText>
        </View>
        <View style={styles.actions}>
          {isAdminOrMember ? (
            <AnimatedScalePressable
              scaleTo={0.88}
              accessibilityRole="button"
              accessibilityLabel="Create project"
              onPress={() => navigation.navigate('CreateProject')}
              style={styles.iconBtn}>
              <Plus size={20} color={theme.primaryTextColor} />
            </AnimatedScalePressable>
          ) : null}
          <AnimatedScalePressable
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel="Display and sort"
            onPress={() => setDisplaySheetOpen(true)}
            style={styles.iconBtn}>
            <SlidersHorizontal size={19} color={theme.primaryTextColor} />
          </AnimatedScalePressable>
          <AnimatedScalePressable
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel="Filters"
            onPress={() => setFilterSheetOpen(true)}
            style={styles.iconBtn}>
            <Funnel
              size={19}
              color={
                activeFilterCount > 0
                  ? theme.primaryColour
                  : theme.primaryTextColor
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
          </AnimatedScalePressable>
          <AnimatedScalePressable
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel="Search projects"
            onPress={() => {
              setSearchOpen(prev => {
                if (prev) setSearchQuery('');
                return !prev;
              });
            }}
            style={styles.iconBtn}>
            <Search
              size={20}
              color={searchOpen ? theme.primaryColour : theme.primaryTextColor}
            />
          </AnimatedScalePressable>
        </View>
      </View>

      {searchOpen ? (
        <View
          style={[
            styles.searchBarWrap,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderBottomColor: theme.borderSubtle01Color,
            },
          ]}>
          <Search size={16} color={theme.placeholderTextColor} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search projects by name or key..."
            placeholderTextColor={theme.placeholderTextColor}
            autoFocus
            style={[styles.searchInput, { color: theme.primaryTextColor }]}
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color={theme.placeholderTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {activeFilterCount > 0 ? (
        <View
          style={[
            styles.appliedFiltersBar,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderBottomColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="XSmall" color={theme.secondaryTextColor}>
            {`${activeFilterCount} filter${activeFilterCount > 1 ? 's' : ''} applied`}
          </CustomText>
          <TouchableOpacity
            onPress={() => setFilters(EMPTY_PROJECT_FILTERS)}>
            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={theme.primaryColour}>
              Clear all
            </CustomText>
          </TouchableOpacity>
        </View>
      ) : null}

      <SwipeableTabs
        tabs={PROJECT_TABS}
        activeIndex={tabIdx}
        onChangeIndex={setTabIdx}>
        {tabLists.map((data, idx) => renderTabPage(idx, data))}
      </SwipeableTabs>

      {/* Display & Sort Sheet */}
      <AppBottomSheet
        visible={displaySheetOpen}
        onClose={() => setDisplaySheetOpen(false)}
        title="Display & Sort"
        snapPoints={['72%']}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <CustomText
            variant="Small"
            weight="Semibold"
            color={theme.secondaryTextColor}
            style={styles.sheetSectionLabel}>
            Order by
          </CustomText>
          {ORDER_OPTIONS.filter(
            opt => !opt.workflowOnly || statesEnabled,
          ).map(opt => {
            const active = orderBy === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setOrderBy(opt.key)}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderDisabledColor },
                ]}>
                <CustomText
                  variant="Small"
                  weight={active ? 'Semibold' : 'Regular'}
                  color={active ? theme.primaryColour : theme.primaryTextColor}>
                  {opt.label}
                </CustomText>
                {active ? <Check size={16} color={theme.primaryColour} /> : null}
              </TouchableOpacity>
            );
          })}

          {statesEnabled ? (
            <>
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.secondaryTextColor}
                style={styles.sheetSectionLabelSpaced}>
                Display properties
              </CustomText>
              {DISPLAY_PROPERTY_ITEMS.map(item => {
                const enabled = displayProps[item.key];
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() =>
                      setDisplayProps(prev => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    style={[
                      styles.sheetRow,
                      { borderBottomColor: theme.borderDisabledColor },
                    ]}>
                    <CustomText variant="Small">{item.label}</CustomText>
                    {enabled ? (
                      <Check size={16} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </>
          ) : null}
        </ScrollView>
      </AppBottomSheet>

      {/* Filters Sheet */}
      <AppBottomSheet
        visible={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Projects"
        snapPoints={['75%']}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <TouchableOpacity
            onPress={() =>
              setFilters(prev => ({ ...prev, myProjects: !prev.myProjects }))
            }
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderDisabledColor },
            ]}>
            <CustomText variant="Small" weight="Medium">
              My Projects Only
            </CustomText>
            {filters.myProjects ? (
              <Check size={16} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>

          <CustomText
            variant="Small"
            weight="Semibold"
            color={theme.secondaryTextColor}
            style={styles.sheetSectionLabelSpaced}>
            Access
          </CustomText>
          <View style={styles.filterChipsWrap}>
            {[
              { key: '2', label: 'Public' },
              { key: '0', label: 'Private' },
            ].map(opt => {
              const selected = filters.access.includes(opt.key);
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() =>
                    setFilters(prev => ({
                      ...prev,
                      access: toggleInArray(prev.access, opt.key),
                    }))
                  }
                  style={[
                    styles.filterChip,
                    {
                      borderColor: selected
                        ? theme.primaryColour
                        : theme.borderSubtle01Color,
                      backgroundColor: selected
                        ? theme.primaryBackgroundSelectedColour
                        : theme.primaryBackgroundDefaultColor,
                    },
                  ]}>
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={
                      selected ? theme.primaryColour : theme.primaryTextColor
                    }>
                    {opt.label}
                  </CustomText>
                </TouchableOpacity>
              );
            })}
          </View>

          {statesEnabled && workspaceProjectStates.length > 0 ? (
            <>
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.secondaryTextColor}
                style={styles.sheetSectionLabelSpaced}>
                State
              </CustomText>
              <View style={styles.filterChipsWrap}>
                {workspaceProjectStates.map(st => {
                  const selected = filters.state.includes(st.id);
                  return (
                    <TouchableOpacity
                      key={st.id}
                      onPress={() =>
                        setFilters(prev => ({
                          ...prev,
                          state: toggleInArray(prev.state, st.id),
                        }))
                      }
                      style={[
                        styles.filterChip,
                        {
                          borderColor: selected
                            ? theme.primaryColour
                            : theme.borderSubtle01Color,
                          backgroundColor: selected
                            ? theme.primaryBackgroundSelectedColour
                            : theme.primaryBackgroundDefaultColor,
                        },
                      ]}>
                      <StateGroupIcon
                        group={st.group}
                        color={st.color}
                        size={12}
                      />
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={
                          selected ? theme.primaryColour : theme.primaryTextColor
                        }>
                        {st.name}
                      </CustomText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          {statesEnabled ? (
            <>
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.secondaryTextColor}
                style={styles.sheetSectionLabelSpaced}>
                Priority
              </CustomText>
              <View style={styles.filterChipsWrap}>
                {PRIORITIES.map(pr => {
                  const selected = filters.priority.includes(pr.key);
                  return (
                    <TouchableOpacity
                      key={pr.key}
                      onPress={() =>
                        setFilters(prev => ({
                          ...prev,
                          priority: toggleInArray(prev.priority, pr.key),
                        }))
                      }
                      style={[
                        styles.filterChip,
                        {
                          borderColor: selected
                            ? theme.primaryColour
                            : theme.borderSubtle01Color,
                          backgroundColor: selected
                            ? theme.primaryBackgroundSelectedColour
                            : theme.primaryBackgroundDefaultColor,
                        },
                      ]}>
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={
                          selected ? theme.primaryColour : theme.primaryTextColor
                        }>
                        {pr.label}
                      </CustomText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          {statesEnabled && workspaceProjectLabels.length > 0 ? (
            <>
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.secondaryTextColor}
                style={styles.sheetSectionLabelSpaced}>
                Labels
              </CustomText>
              <View style={styles.filterChipsWrap}>
                {workspaceProjectLabels.map(lbl => {
                  const selected = filters.labels.includes(lbl.id);
                  return (
                    <TouchableOpacity
                      key={lbl.id}
                      onPress={() =>
                        setFilters(prev => ({
                          ...prev,
                          labels: toggleInArray(prev.labels, lbl.id),
                        }))
                      }
                      style={[
                        styles.filterChip,
                        {
                          borderColor: selected
                            ? theme.primaryColour
                            : theme.borderSubtle01Color,
                          backgroundColor: selected
                            ? theme.primaryBackgroundSelectedColour
                            : theme.primaryBackgroundDefaultColor,
                        },
                      ]}>
                      <View
                        style={[
                          styles.labelDot,
                          { backgroundColor: lbl.color || theme.primaryColour },
                        ]}
                      />
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={
                          selected ? theme.primaryColour : theme.primaryTextColor
                        }>
                        {lbl.name}
                      </CustomText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          {activeFilterCount > 0 ? (
            <CustomButton
              text="Clear All Filters"
              filled={false}
              onPress={() => setFilters(EMPTY_PROJECT_FILTERS)}
              style={styles.clearBtn}
            />
          ) : null}
        </ScrollView>
      </AppBottomSheet>

      {/* Quick Workflow Property Editor Sheet */}
      <AppBottomSheet
        visible={editingField !== null}
        onClose={() => setEditingField(null)}
        title={
          editingField?.field === 'state'
            ? 'Update Project State'
            : editingField?.field === 'priority'
            ? 'Update Priority'
            : editingField?.field === 'lead'
            ? 'Assign Project Lead'
            : 'Update Labels'
        }
        snapPoints={['55%']}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {editingField?.field === 'state'
            ? workspaceProjectStates.map(st => {
                const selected = editingField.project.state === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    onPress={() => {
                      handleProjectFieldUpdate(editingField.project, {
                        state: st.id,
                      });
                      setEditingField(null);
                    }}
                    style={[
                      styles.sheetRow,
                      { borderBottomColor: theme.borderDisabledColor },
                    ]}>
                    <View style={styles.sheetRowLeft}>
                      <StateGroupIcon
                        group={st.group}
                        color={st.color}
                        size={16}
                      />
                      <CustomText variant="Small">{st.name}</CustomText>
                    </View>
                    {selected ? (
                      <Check size={16} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            : null}

          {editingField?.field === 'priority'
            ? PRIORITIES.map(pr => {
                const selected =
                  String(editingField.project.priority ?? 'none').toLowerCase() ===
                  pr.key;
                return (
                  <TouchableOpacity
                    key={pr.key}
                    onPress={() => {
                      handleProjectFieldUpdate(editingField.project, {
                        priority: pr.key,
                      });
                      setEditingField(null);
                    }}
                    style={[
                      styles.sheetRow,
                      { borderBottomColor: theme.borderDisabledColor },
                    ]}>
                    <CustomText variant="Small">{pr.label}</CustomText>
                    {selected ? (
                      <Check size={16} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            : null}

          {editingField?.field === 'lead'
            ? workspaceMembers.map(m => {
                const selected =
                  getLeadId(editingField.project) === m.member.id;
                return (
                  <TouchableOpacity
                    key={m.member.id}
                    onPress={() => {
                      handleProjectFieldUpdate(editingField.project, {
                        project_lead: selected ? null : m.member.id,
                      });
                      setEditingField(null);
                    }}
                    style={[
                      styles.sheetRow,
                      { borderBottomColor: theme.borderDisabledColor },
                    ]}>
                    <View style={styles.sheetRowLeft}>
                      <MemberAvatar
                        avatar={m.member.avatar}
                        name={m.member.display_name || m.member.email}
                        size={26}
                        rounded
                      />
                      <CustomText variant="Small">
                        {m.member.display_name || m.member.email}
                      </CustomText>
                    </View>
                    {selected ? (
                      <Check size={16} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            : null}

          {editingField?.field === 'labels'
            ? workspaceProjectLabels.map(lbl => {
                const currentIds: string[] = Array.isArray(
                  editingField.project.label_ids,
                )
                  ? editingField.project.label_ids
                  : Array.isArray(editingField.project.labels)
                  ? editingField.project.labels
                  : [];
                const selected = currentIds.includes(lbl.id);
                return (
                  <TouchableOpacity
                    key={lbl.id}
                    onPress={() => {
                      const nextIds = toggleInArray(currentIds, lbl.id);
                      handleProjectFieldUpdate(editingField.project, {
                        label_ids: nextIds,
                      });
                      setEditingField(prev =>
                        prev
                          ? {
                              ...prev,
                              project: {
                                ...prev.project,
                                label_ids: nextIds,
                                labels: nextIds,
                              },
                            }
                          : null,
                      );
                    }}
                    style={[
                      styles.sheetRow,
                      { borderBottomColor: theme.borderDisabledColor },
                    ]}>
                    <View style={styles.sheetRowLeft}>
                      <View
                        style={[
                          styles.labelDot,
                          { backgroundColor: lbl.color || theme.primaryColour },
                        ]}
                      />
                      <CustomText variant="Small">{lbl.name}</CustomText>
                    </View>
                    {selected ? (
                      <Check size={16} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            : null}
        </ScrollView>
      </AppBottomSheet>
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
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
    marginRight: 8,
  },
  backBtn: {
    padding: 4,
    marginLeft: -4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  appliedFiltersBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 28,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  sheetRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sheetSectionLabel: {
    marginTop: 4,
    marginBottom: 6,
  },
  sheetSectionLabelSpaced: {
    marginTop: 18,
    marginBottom: 8,
  },
  filterChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  labelDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  clearBtn: {
    marginTop: 20,
    marginBottom: 16,
  },
});
