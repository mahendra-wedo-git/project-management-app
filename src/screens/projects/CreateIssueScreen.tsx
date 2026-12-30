import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Calendar } from 'react-native-calendars';
import {
  Check,
  CircleCheckBig,
  Contrast,
  LayoutGrid,
  Search,
  Triangle,
  X,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import {
  TICKET_PRIORITIES,
  TicketContextRow,
  TicketParentTag,
  TicketPropertyChips,
  decodeProjectEmoji,
  renderTicketPriorityIcon,
} from '../../components/issues/TicketFormShared';
import { StateGroupIcon } from '../../components/StateAndPriorityIcons';
import { TicketTypeIcon } from '../../components/TicketTypeIcon';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { addIssuesToCycle, fetchCyclesByView } from '../../store/slices/cyclesSlice';
import {
  createIssue,
  fetchIssues,
  fetchMyIssues,
  fetchSubIssues,
  searchProjectIssues,
} from '../../store/slices/issuesSlice';
import { changeIssueModules, fetchModules } from '../../store/slices/modulesSlice';
import {
  fetchEstimates,
  fetchLabels,
  fetchProjectMembers,
  fetchStates,
  fetchTicketTypes,
} from '../../store/slices/projectsSlice';
import { StateEnum } from '../../types/enums';
import type {
  CycleItem,
  EstimatePoint,
  IssueItem,
  StateItem,
  TicketTypeItem,
} from '../../types/models';
import { formatShortDate } from '../../utils/timeManager';
import { createIssueSchema } from '../../validation/schemas';

type Route = RouteProp<RootStackParamList, 'CreateIssue'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

type FormValues = {
  name: string;
  description?: string;
  priority: string;
  state?: string;
  startDate?: string | null;
  targetDate?: string | null;
};

type ActiveSheet =
  | 'project'
  | 'ticketType'
  | 'state'
  | 'priority'
  | 'assignees'
  | 'labels'
  | 'startDate'
  | 'dueDate'
  | 'sprint'
  | 'modules'
  | 'estimate'
  | 'parent'
  | null;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export const CreateIssueScreen: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();

  const initialRouteProjectId = route.params?.projectId;
  const initialRouteCycleId = route.params?.cycleId;
  const initialRouteModuleId = route.params?.moduleId;
  const initialRouteParentId = route.params?.parentId;
  const fromMyIssues = route.params?.fromMyIssues;

  const currentUser = useAppSelector(s => s.profile.userProfile);
  const currentWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const projects = useAppSelector(s => s.projects.projects);
  const currentProject = useAppSelector(s => s.projects.currentProject);
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const labels = useAppSelector(s => s.projects.labels);
  const estimates = useAppSelector(s => s.projects.estimates);
  const ticketTypes = useAppSelector(s => s.projects.ticketTypes);
  const ticketTypesStatus = useAppSelector(s => s.projects.ticketTypesStatus);
  const favoriteCycles = useAppSelector(s => s.cycles.favoriteCycles);
  const allCycles = useAppSelector(s => s.cycles.allCycles);
  const modules = useAppSelector(s => s.modules.modules);
  const searchIssuesResults = useAppSelector(s => s.issues.searchIssuesResults);
  const currentIssueDetail = useAppSelector(s => s.issues.issueDetail);
  const rawIssues = useAppSelector(s => s.issues.rawIssues);

  const slug = currentWorkspace?.slug ?? '';
  const defaultProjectId =
    initialRouteProjectId || currentProject?.id || projects[0]?.id || '';

  const [selectedProjectId, setSelectedProjectId] = useState(defaultProjectId);
  const [selectedTicketTypeId, setSelectedTicketTypeId] = useState('');
  const [selectedStateId, setSelectedStateId] = useState('');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState(
    initialRouteCycleId ?? '',
  );
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>(
    initialRouteModuleId ? [initialRouteModuleId] : [],
  );
  const [selectedEstimatePointId, setSelectedEstimatePointId] = useState('');
  const [selectedParent, setSelectedParent] = useState<{
    id: string;
    label: string;
    name?: string;
  } | null>(() => {
    if (!initialRouteParentId) return null;
    const match =
      (currentIssueDetail?.id === initialRouteParentId
        ? currentIssueDetail
        : null) ?? rawIssues.find(i => i.id === initialRouteParentId);
    if (match) {
      const ident =
        match.project_detail?.identifier ||
        projects.find(p => p.id === match.project_id)?.identifier ||
        'TICKET';
      return {
        id: initialRouteParentId,
        label: match.sequence_id ? `${ident}-${match.sequence_id}` : 'Parent ticket',
        name: match.name,
      };
    }
    return { id: initialRouteParentId, label: 'Parent ticket' };
  });

  const [createMore, setCreateMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [labelQuery, setLabelQuery] = useState('');
  const [parentQuery, setParentQuery] = useState('');
  const [parentSearching, setParentSearching] = useState(false);

  const didMountProjectEffect = useRef(false);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleInputRef = useRef<any>(null);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(createIssueSchema) as any,
    defaultValues: {
      name: '',
      description: '',
      priority: 'none',
      state: '',
      startDate: null,
      targetDate: null,
    },
  });

  const watchedPriority = watch('priority');
  const watchedStartDate = watch('startDate');
  const watchedTargetDate = watch('targetDate');

  const activeProject = useMemo(
    () =>
      projects.find(p => p.id === selectedProjectId) ??
      currentProject ??
      projects[0] ??
      null,
    [projects, selectedProjectId, currentProject],
  );

  // Sync defaultProjectId if projects loaded asynchronously
  useEffect(() => {
    if (!selectedProjectId && defaultProjectId) {
      setSelectedProjectId(defaultProjectId);
    }
  }, [selectedProjectId, defaultProjectId]);

  // Fetch project metadata whenever selected project changes
  useEffect(() => {
    if (!slug || !selectedProjectId) return;

    if (didMountProjectEffect.current) {
      setSelectedStateId('');
      setSelectedTicketTypeId('');
      setAssigneeIds([]);
      setLabelIds([]);
      setSelectedCycleId('');
      setSelectedModuleIds([]);
      setSelectedEstimatePointId('');
      setSelectedParent(null);
      setValue('state', '');
    } else {
      didMountProjectEffect.current = true;
    }

    dispatch(fetchStates({ slug, projectId: selectedProjectId }));
    dispatch(fetchProjectMembers({ slug, projectId: selectedProjectId }));
    dispatch(fetchLabels({ slug, projectId: selectedProjectId }));
    dispatch(fetchTicketTypes({ slug, projectId: selectedProjectId }));
    dispatch(
      fetchCyclesByView({ slug, projectId: selectedProjectId, query: 'all' }),
    );
    dispatch(fetchModules({ slug, projectId: selectedProjectId }));
    dispatch(fetchEstimates({ slug, projectId: selectedProjectId }));
  }, [slug, selectedProjectId, dispatch, setValue]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // States sorted in workflow order
  const statesList = useMemo<StateItem[]>(() => {
    return Object.values(statesMap).sort(
      (a, b) => (a.sequence ?? 0) - (b.sequence ?? 0),
    );
  }, [statesMap]);

  // Auto-select default state when states load
  useEffect(() => {
    if (statesList.length === 0) return;
    const stillValid = statesList.some(s => s.id === selectedStateId);
    if (!stillValid) {
      const def =
        statesList.find(s => s.default) ||
        statesList.find(s => s.group === 'unstarted') ||
        statesList[0];
      if (def) {
        setSelectedStateId(def.id);
        setValue('state', def.id);
      }
    }
  }, [statesList, selectedStateId, setValue]);

  // Active ticket types
  const activeTicketTypes = useMemo<TicketTypeItem[]>(() => {
    const active = ticketTypes.filter(t => t.is_active !== false);
    return active.length > 0 ? active : ticketTypes;
  }, [ticketTypes]);

  // Auto-select default ticket type ("Task" or is_default or first)
  useEffect(() => {
    if (activeTicketTypes.length === 0) return;
    const stillValid = activeTicketTypes.some(t => t.id === selectedTicketTypeId);
    if (!stillValid) {
      const def =
        activeTicketTypes.find(t => t.is_default) ||
        activeTicketTypes.find(t => t.name?.toLowerCase() === 'task') ||
        activeTicketTypes[0];
      if (def) {
        setSelectedTicketTypeId(def.id);
      }
    }
  }, [activeTicketTypes, selectedTicketTypeId]);

  // Combined unique cycles (favoriteCycles + allCycles from cyclesSlice query='all')
  const cyclesList = useMemo<CycleItem[]>(() => {
    const map = new Map<string, CycleItem>();
    [...favoriteCycles, ...allCycles].forEach(c => {
      if (c?.id && !map.has(c.id)) {
        map.set(c.id, c);
      }
    });
    return Array.from(map.values());
  }, [favoriteCycles, allCycles]);

  // Active estimate points
  const estimatePoints = useMemo<EstimatePoint[]>(() => {
    if (!activeProject?.estimate || estimates.length === 0) return [];
    const activeEstimate =
      estimates.find(e => e.id === activeProject.estimate) ?? estimates[0];
    return [...(activeEstimate?.points ?? [])].sort((a, b) => a.key - b.key);
  }, [activeProject?.estimate, estimates]);

  // Parent search fetch when Parent sheet opens or search query changes
  useEffect(() => {
    if (activeSheet !== 'parent' || !slug || !selectedProjectId) return;
    let active = true;
    const timer = setTimeout(async () => {
      setParentSearching(true);
      try {
        await dispatch(
          searchProjectIssues({
            slug,
            projectId: selectedProjectId,
            query: parentQuery.trim(),
          }),
        );
      } finally {
        if (active) {
          setParentSearching(false);
        }
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeSheet, parentQuery, slug, selectedProjectId, dispatch]);

  const selectedState = statesMap[selectedStateId];
  const selectedTicketType = useMemo(
    () => activeTicketTypes.find(t => t.id === selectedTicketTypeId) ?? null,
    [activeTicketTypes, selectedTicketTypeId],
  );
  const selectedCycle = useMemo(
    () => cyclesList.find(c => c.id === selectedCycleId) ?? null,
    [cyclesList, selectedCycleId],
  );
  const selectedEstimatePoint = useMemo(
    () =>
      estimatePoints.find(
        p => (p.id ?? String(p.key)) === selectedEstimatePointId,
      ) ?? null,
    [estimatePoints, selectedEstimatePointId],
  );

  const selectedAssignees = useMemo(
    () =>
      projectMembers.filter(
        m => m.member?.id && assigneeIds.includes(m.member.id),
      ),
    [projectMembers, assigneeIds],
  );

  const selectedLabels = useMemo(
    () => labels.filter(l => labelIds.includes(l.id)),
    [labels, labelIds],
  );

  const isCurrentUserMember = useCallback(
    (memberObj?: { id?: string; email?: string } | null) => {
      if (!memberObj) return false;
      if (currentUser?.id && memberObj.id === currentUser.id) return true;
      if (
        currentUser?.email &&
        memberObj.email &&
        memberObj.email.toLowerCase() === currentUser.email.toLowerCase()
      ) {
        return true;
      }
      return false;
    },
    [currentUser?.id, currentUser?.email],
  );

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    const list = !q
      ? [...projectMembers]
      : projectMembers.filter(m => {
          const name = (m.member?.display_name || '').toLowerCase();
          const email = (m.member?.email || '').toLowerCase();
          const isMe = isCurrentUserMember(m.member);
          return (
            name.includes(q) ||
            email.includes(q) ||
            (isMe && 'you'.includes(q))
          );
        });
    return list.sort((a, b) => {
      const aMe = isCurrentUserMember(a.member) ? 1 : 0;
      const bMe = isCurrentUserMember(b.member) ? 1 : 0;
      return bMe - aMe;
    });
  }, [projectMembers, memberQuery, isCurrentUserMember]);

  const filteredLabels = useMemo(() => {
    const q = labelQuery.trim().toLowerCase();
    if (!q) return labels;
    return labels.filter(l => l.name.toLowerCase().includes(q));
  }, [labels, labelQuery]);

  const toggleAssignee = useCallback((userId: string) => {
    setAssigneeIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId],
    );
  }, []);

  const toggleLabel = useCallback((labelId: string) => {
    setLabelIds(prev =>
      prev.includes(labelId)
        ? prev.filter(id => id !== labelId)
        : [...prev, labelId],
    );
  }, []);

  const toggleModule = useCallback((moduleId: string) => {
    setSelectedModuleIds(prev =>
      prev.includes(moduleId)
        ? prev.filter(id => id !== moduleId)
        : [...prev, moduleId],
    );
  }, []);

  const closeSheet = useCallback(() => {
    setActiveSheet(null);
    setMemberQuery('');
    setLabelQuery('');
  }, []);

  const resetFormForCreateMore = useCallback(() => {
    const defaultState =
      statesList.find(s => s.default) ||
      statesList.find(s => s.group === 'unstarted') ||
      statesList[0];
    const defaultStateId = defaultState?.id ?? selectedStateId;
    reset({
      name: '',
      description: '',
      priority: 'none',
      state: defaultStateId,
      startDate: null,
      targetDate: null,
    });
    setSelectedStateId(defaultStateId);
    setAssigneeIds([]);
    setLabelIds([]);
    setSelectedCycleId(initialRouteCycleId ?? '');
    setSelectedModuleIds(initialRouteModuleId ? [initialRouteModuleId] : []);
    setSelectedEstimatePointId('');
    setSelectedParent(
      initialRouteParentId
        ? { id: initialRouteParentId, label: 'Parent ticket' }
        : null,
    );
    setTimeout(() => {
      titleInputRef.current?.focus();
    }, 120);
  }, [
    reset,
    statesList,
    selectedStateId,
    initialRouteCycleId,
    initialRouteModuleId,
    initialRouteParentId,
  ]);

  const onSubmit = async (values: FormValues) => {
    if (!slug || !selectedProjectId) {
      Alert.alert('Select a project', 'Please choose a project first.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, any> = {
        name: values.name.trim(),
        description_html: values.description?.trim()
          ? `<p>${escapeHtml(values.description.trim()).replace(/\n/g, '</p><p>')}</p>`
          : '<p></p>',
        priority: values.priority || 'none',
        state: selectedStateId || values.state || undefined,
        state_id: selectedStateId || values.state || undefined,
        assignees: assigneeIds,
        assignee_ids: assigneeIds,
        labels: labelIds,
        label_ids: labelIds,
        start_date: values.startDate || null,
        target_date: values.targetDate || null,
      };

      if (selectedTicketTypeId) {
        payload.ticket_type_id = selectedTicketTypeId;
      }
      if (selectedEstimatePointId) {
        payload.estimate_point = selectedEstimatePointId;
      }
      if (selectedParent?.id) {
        payload.parent_id = selectedParent.id;
      }

      const created = await dispatch(
        createIssue({ slug, projectId: selectedProjectId, data: payload }),
      ).unwrap();

      if (created?.id) {
        if (selectedCycleId) {
          await dispatch(
            addIssuesToCycle({
              slug,
              projectId: selectedProjectId,
              cycleId: selectedCycleId,
              issues: [created.id],
            }),
          );
        }
        if (selectedModuleIds.length > 0) {
          await dispatch(
            changeIssueModules({
              slug,
              projectId: selectedProjectId,
              issueId: created.id,
              modules: selectedModuleIds,
              removedModules: [],
            }),
          );
        }
      }

      // Refresh issue lists & parent sub-issues if created as a sub-issue
      dispatch(fetchIssues({ slug, projectId: selectedProjectId }));
      const effectiveParentId = selectedParent?.id || initialRouteParentId;
      if (effectiveParentId) {
        dispatch(
          fetchSubIssues({
            slug,
            projectId: selectedProjectId,
            issueId: effectiveParentId,
          }),
        );
      }
      if ((fromMyIssues || currentUser?.id) && currentUser?.id) {
        dispatch(fetchMyIssues({ slug, userId: currentUser.id }));
      }

      if (createMore) {
        resetFormForCreateMore();
        const ident = activeProject?.identifier
          ? `${activeProject.identifier}-${created?.sequence_id ?? ''}`.replace(
              /-$/,
              '',
            )
          : 'Ticket';
        setCreatedNotice(`${ident} created`);
        if (noticeTimerRef.current) {
          clearTimeout(noticeTimerRef.current);
        }
        noticeTimerRef.current = setTimeout(() => {
          setCreatedNotice(null);
        }, 3000);
      } else {
        navigation.goBack();
      }
    } catch (err: any) {
      Alert.alert(
        'Failed to create ticket',
        typeof err === 'string' ? err : 'Please verify your fields and retry.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const showCycleChip = activeProject?.cycle_view !== false;
  const showModuleChip = activeProject?.module_view !== false;
  const showEstimateChip =
    Boolean(activeProject?.estimate) && estimatePoints.length > 0;
  const selectedModulesList = useMemo(
    () => modules.filter(m => selectedModuleIds.includes(m.id)),
    [modules, selectedModuleIds],
  );

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          backgroundColor: theme.primaryBackgroundDefaultColor,
        },
      ]}>
      <CustomAppBar
        title="Create new ticket"
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Success toast banner when Create more is enabled */}
          {createdNotice ? (
            <View
              style={[
                styles.noticeBanner,
                {
                  backgroundColor: theme.primaryBackgroundSelectedColour,
                  borderColor: theme.primaryColour,
                },
              ]}>
              <CircleCheckBig size={16} color={theme.primaryColour} />
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.primaryColour}>
                {createdNotice} — ready for next ticket
              </CustomText>
            </View>
          ) : null}

          {/* Project > Ticket Type breadcrumb selector row */}
          <TicketContextRow
            project={activeProject}
            onProjectPress={() => setActiveSheet('project')}
            ticketType={selectedTicketType}
            ticketTypeLoading={ticketTypesStatus === StateEnum.loading}
            ticketTypeSelectable={activeTicketTypes.length > 0}
            onTicketTypePress={() => setActiveSheet('ticketType')}
          />

          {/* Selected Parent Tag */}
          {selectedParent ? (
            <TicketParentTag
              label={selectedParent.label}
              name={selectedParent.name}
              onRemove={() => setSelectedParent(null)}
            />
          ) : null}

          {/* Title Input */}
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={styles.inputSection}>
                <View
                  style={[
                    styles.titleBox,
                    {
                      borderColor: errors.name
                        ? theme.textErrorColor
                        : theme.borderSubtle01Color,
                      backgroundColor: theme.primaryBackgroundDefaultColor,
                    },
                  ]}>
                  <TextInput
                    ref={titleInputRef}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Title"
                    placeholderTextColor={theme.placeholderTextColor}
                    style={[
                      styles.titleInput,
                      { color: theme.primaryTextColor },
                    ]}
                    returnKeyType="next"
                  />
                </View>
                {errors.name?.message ? (
                  <CustomText
                    variant="XSmall"
                    color={theme.textErrorColor}
                    style={styles.errorText}>
                    {String(errors.name.message)}
                  </CustomText>
                ) : null}
              </View>
            )}
          />

          {/* Description Input */}
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <View
                style={[
                  styles.descBox,
                  {
                    borderColor: theme.borderSubtle01Color,
                    backgroundColor: theme.primaryBackgroundDefaultColor,
                  },
                ]}>
                <TextInput
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Add description..."
                  placeholderTextColor={theme.placeholderTextColor}
                  multiline
                  textAlignVertical="top"
                  style={[
                    styles.descInput,
                    { color: theme.primaryTextColor },
                  ]}
                />
              </View>
            )}
          />

          {/* Property Chips Row */}
          <View style={styles.chipsSection}>
            <TicketPropertyChips
              selectedState={selectedState}
              priority={watchedPriority || 'none'}
              selectedAssignees={selectedAssignees.map(m => m.member)}
              selectedLabels={selectedLabels}
              startDate={watchedStartDate}
              targetDate={watchedTargetDate}
              showCycle={showCycleChip}
              selectedCycle={selectedCycle}
              hasCycleId={Boolean(selectedCycleId)}
              showModules={showModuleChip}
              selectedModules={selectedModulesList}
              showEstimate={showEstimateChip}
              selectedEstimate={selectedEstimatePoint}
              parentLabel={selectedParent?.label}
              onPressState={() => setActiveSheet('state')}
              onPressPriority={() => setActiveSheet('priority')}
              onPressAssignees={() => setActiveSheet('assignees')}
              onPressLabels={() => setActiveSheet('labels')}
              onPressStartDate={() => setActiveSheet('startDate')}
              onPressDueDate={() => setActiveSheet('dueDate')}
              onPressSprint={() => setActiveSheet('sprint')}
              onPressModules={() => setActiveSheet('modules')}
              onPressEstimate={() => setActiveSheet('estimate')}
              onPressParent={() => setActiveSheet('parent')}
            />
          </View>
        </ScrollView>

        {/* Pinned Footer Bar */}
        <View
          style={[
            styles.footerBar,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              borderTopColor: theme.borderSubtle01Color,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setCreateMore(prev => !prev)}
            style={styles.createMoreRow}>
            <Switch
              value={createMore}
              onValueChange={setCreateMore}
              trackColor={{
                false: theme.borderSubtle01Color,
                true: theme.primaryColour,
              }}
              thumbColor="#FFFFFF"
            />
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.primaryTextColor}>
              Create more
            </CustomText>
          </TouchableOpacity>

          <View style={styles.footerActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={submitting}
              onPress={() => navigation.goBack()}
              style={[
                styles.discardBtn,
                {
                  borderColor: theme.borderSubtle01Color,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.primaryTextColor}>
                Discard
              </CustomText>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={submitting}
              onPress={() => {
                handleSubmit(onSubmit)();
              }}
              style={[
                styles.saveBtn,
                { backgroundColor: theme.primaryColour },
                submitting && styles.saveBtnDisabled,
              ]}>
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <CustomText
                  variant="Small"
                  weight="Semibold"
                  overrideColor
                  color="#FFFFFF">
                  Save
                </CustomText>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Project Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'project'}
        onClose={closeSheet}
        title="Select project"
        snapPoints={['55%']}>
        {projects.map(p => {
          const isSelected = p.id === selectedProjectId;
          const emoji = decodeProjectEmoji(p);
          return (
            <TouchableOpacity
              key={p.id}
              onPress={() => {
                setSelectedProjectId(p.id);
                closeSheet();
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetRowLeft}>
                <View style={styles.projectSheetIconWrap}>
                  {emoji ? (
                    <CustomText fontSize={18}>{emoji}</CustomText>
                  ) : (
                    <View
                      style={[
                        styles.projectBadgeFallback,
                        { backgroundColor: theme.primaryColour },
                      ]}>
                      <CustomText
                        variant="XSmall"
                        weight="Bold"
                        overrideColor
                        color="#FFFFFF">
                        {(p.identifier || p.name || 'P')
                          .slice(0, 1)
                          .toUpperCase()}
                      </CustomText>
                    </View>
                  )}
                </View>
                <View style={styles.flex}>
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {p.name}
                    </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.tertiaryTextColor}>
                    {p.identifier}
                  </CustomText>
                </View>
              </View>
              {isSelected ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Ticket Type Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'ticketType'}
        onClose={closeSheet}
        title="Ticket type"
        snapPoints={['45%']}>
        {activeTicketTypes.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No ticket types available
            </CustomText>
          </View>
        ) : (
          activeTicketTypes.map(typeItem => {
            const isSelected = typeItem.id === selectedTicketTypeId;
            return (
              <TouchableOpacity
                key={typeItem.id}
                onPress={() => {
                  setSelectedTicketTypeId(typeItem.id);
                  closeSheet();
                }}
                style={[
                  styles.sheetRow,
                  styles.ticketTypeRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                  isSelected && {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                  },
                ]}>
                <View style={styles.sheetRowLeft}>
                  <TicketTypeIcon
                    ticketType={typeItem}
                    size={14}
                    boxSize={24}
                  />
                  <View style={styles.flex}>
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      color={theme.primaryTextColor}>
                      {typeItem.name}
                    </CustomText>
                    {typeItem.description ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.tertiaryTextColor}
                        numberOfLines={1}>
                        {typeItem.description}
                      </CustomText>
                    ) : null}
                  </View>
                </View>
                {isSelected ? (
                  <Check size={16} color={theme.primaryTextColor} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* State Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'state'}
        onClose={closeSheet}
        title="Select state"
        snapPoints={['50%']}>
        {statesList.map(st => {
          const isSelected = st.id === selectedStateId;
          return (
            <TouchableOpacity
              key={st.id}
              onPress={() => {
                setSelectedStateId(st.id);
                setValue('state', st.id);
                closeSheet();
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetRowLeft}>
                <StateGroupIcon group={st.group} color={st.color} size={17} />
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.primaryTextColor}>
                  {st.name}
                </CustomText>
              </View>
              {isSelected ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Priority Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'priority'}
        onClose={closeSheet}
        title="Select priority"
        snapPoints={['42%']}>
        {TICKET_PRIORITIES.map(p => {
          const isSelected = (watchedPriority || 'none') === p.key;
          return (
            <TouchableOpacity
              key={p.key}
              onPress={() => {
                setValue('priority', p.key);
                closeSheet();
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetRowLeft}>
                {renderTicketPriorityIcon(p.key, theme.tertiaryTextColor)}
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.primaryTextColor}>
                  {p.label}
                </CustomText>
              </View>
              {isSelected ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Assignees Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'assignees'}
        onClose={closeSheet}
        title="Assignees"
        snapPoints={['65%']}>
        <View
          style={[
            styles.sheetSearchBox,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <Search size={15} color={theme.tertiaryTextColor} />
          <TextInput
            value={memberQuery}
            onChangeText={setMemberQuery}
            placeholder="Search members..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.sheetSearchInput, { color: theme.primaryTextColor }]}
          />
          {memberQuery ? (
            <TouchableOpacity onPress={() => setMemberQuery('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>

        {filteredMembers.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No members found
            </CustomText>
          </View>
        ) : (
          filteredMembers.map(m => {
            const uid = m.member?.id ?? '';
            const isSelected = uid ? assigneeIds.includes(uid) : false;
            const isMe = isCurrentUserMember(m.member);
            return (
              <TouchableOpacity
                key={uid || m.id}
                onPress={() => uid && toggleAssignee(uid)}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.sheetRowLeft}>
                  <MemberAvatar
                    avatar={m.member?.avatar_url || m.member?.avatar}
                    name={m.member?.display_name || m.member?.email}
                    size={30}
                    rounded
                  />
                  <View style={styles.flex}>
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {m.member?.display_name || m.member?.email}
                      {isMe ? ' (You)' : ''}
                    </CustomText>
                    {m.member?.email && m.member?.display_name ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.tertiaryTextColor}
                        numberOfLines={1}>
                        {m.member.email}
                      </CustomText>
                    ) : null}
                  </View>
                </View>
                {isSelected ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Labels Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'labels'}
        onClose={closeSheet}
        title="Labels"
        snapPoints={['60%']}>
        <View
          style={[
            styles.sheetSearchBox,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <Search size={15} color={theme.tertiaryTextColor} />
          <TextInput
            value={labelQuery}
            onChangeText={setLabelQuery}
            placeholder="Search labels..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.sheetSearchInput, { color: theme.primaryTextColor }]}
          />
          {labelQuery ? (
            <TouchableOpacity onPress={() => setLabelQuery('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>

        {filteredLabels.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No labels found
            </CustomText>
          </View>
        ) : (
          filteredLabels.map(l => {
            const isSelected = labelIds.includes(l.id);
            return (
              <TouchableOpacity
                key={l.id}
                onPress={() => toggleLabel(l.id)}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.sheetRowLeft}>
                  <View
                    style={[
                      styles.labelSheetDot,
                      { backgroundColor: l.color || theme.primaryColour },
                    ]}
                  />
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    color={theme.primaryTextColor}>
                    {l.name}
                  </CustomText>
                </View>
                {isSelected ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Start Date Calendar Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'startDate'}
        onClose={closeSheet}
        title="Start date"
        snapPoints={['62%']}>
        <Calendar
          current={watchedStartDate || undefined}
          maxDate={watchedTargetDate || undefined}
          markedDates={
            watchedStartDate
              ? {
                  [watchedStartDate]: {
                    selected: true,
                    selectedColor: theme.primaryColour,
                  },
                }
              : undefined
          }
          onDayPress={day => {
            setValue('startDate', day.dateString);
            closeSheet();
          }}
          theme={{
            backgroundColor: theme.primaryBackgroundDefaultColor,
            calendarBackground: theme.primaryBackgroundDefaultColor,
            textSectionTitleColor: theme.placeholderTextColor,
            dayTextColor: theme.primaryTextColor,
            todayTextColor: theme.primaryColour,
            monthTextColor: theme.primaryTextColor,
            arrowColor: theme.primaryColour,
          }}
        />
        {watchedStartDate ? (
          <TouchableOpacity
            onPress={() => {
              setValue('startDate', null);
              closeSheet();
            }}
            style={[
              styles.clearDateBtn,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText variant="Small" weight="Medium" color={theme.textErrorColor}>
              Clear start date
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </AppBottomSheet>

      {/* Due Date Calendar Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'dueDate'}
        onClose={closeSheet}
        title="Due date"
        snapPoints={['62%']}>
        <Calendar
          current={watchedTargetDate || watchedStartDate || undefined}
          minDate={watchedStartDate || undefined}
          markedDates={
            watchedTargetDate
              ? {
                  [watchedTargetDate]: {
                    selected: true,
                    selectedColor: theme.primaryColour,
                  },
                }
              : undefined
          }
          onDayPress={day => {
            setValue('targetDate', day.dateString);
            closeSheet();
          }}
          theme={{
            backgroundColor: theme.primaryBackgroundDefaultColor,
            calendarBackground: theme.primaryBackgroundDefaultColor,
            textSectionTitleColor: theme.placeholderTextColor,
            dayTextColor: theme.primaryTextColor,
            todayTextColor: theme.primaryColour,
            monthTextColor: theme.primaryTextColor,
            arrowColor: theme.primaryColour,
          }}
        />
        {watchedTargetDate ? (
          <TouchableOpacity
            onPress={() => {
              setValue('targetDate', null);
              closeSheet();
            }}
            style={[
              styles.clearDateBtn,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText variant="Small" weight="Medium" color={theme.textErrorColor}>
              Clear due date
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </AppBottomSheet>

      {/* Sprint (Cycle) Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'sprint'}
        onClose={closeSheet}
        title="Sprint"
        snapPoints={['55%']}>
        {selectedCycleId ? (
          <TouchableOpacity
            onPress={() => {
              setSelectedCycleId('');
              closeSheet();
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Clear sprint
            </CustomText>
          </TouchableOpacity>
        ) : null}

        {cyclesList.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No sprints in this project
            </CustomText>
          </View>
        ) : (
          cyclesList.map(c => {
            const isSelected = c.id === selectedCycleId;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => {
                  setSelectedCycleId(c.id);
                  closeSheet();
                }}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.sheetRowLeft}>
                  <Contrast size={16} color={theme.primaryColour} />
                  <View style={styles.flex}>
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {c.name}
                    </CustomText>
                    {c.start_date || c.end_date ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.tertiaryTextColor}>
                        {`${c.start_date ? formatShortDate(c.start_date) : '—'} → ${
                          c.end_date ? formatShortDate(c.end_date) : '—'
                        }`}
                      </CustomText>
                    ) : null}
                  </View>
                </View>
                {isSelected ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Modules Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'modules'}
        onClose={closeSheet}
        title="Modules"
        snapPoints={['55%']}>
        {modules.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No modules in this project
            </CustomText>
          </View>
        ) : (
          modules.map(mod => {
            const isSelected = selectedModuleIds.includes(mod.id);
            return (
              <TouchableOpacity
                key={mod.id}
                onPress={() => toggleModule(mod.id)}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.sheetRowLeft}>
                  <LayoutGrid size={16} color={theme.primaryColour} />
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    color={theme.primaryTextColor}
                    numberOfLines={1}>
                    {mod.name}
                  </CustomText>
                </View>
                {isSelected ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Estimate Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'estimate'}
        onClose={closeSheet}
        title="Estimate"
        snapPoints={['48%']}>
        {selectedEstimatePointId ? (
          <TouchableOpacity
            onPress={() => {
              setSelectedEstimatePointId('');
              closeSheet();
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Clear estimate
            </CustomText>
          </TouchableOpacity>
        ) : null}

        {estimatePoints.map(pt => {
          const pointKey = pt.id ?? String(pt.key);
          const isSelected = pointKey === selectedEstimatePointId;
          return (
            <TouchableOpacity
              key={pointKey}
              onPress={() => {
                setSelectedEstimatePointId(pointKey);
                closeSheet();
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetRowLeft}>
                <Triangle size={15} color={theme.primaryColour} />
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.primaryTextColor}>
                  {pt.value}
                </CustomText>
              </View>
              {isSelected ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Add Parent Bottom Sheet */}
      <AppBottomSheet
        visible={activeSheet === 'parent'}
        onClose={closeSheet}
        title="Add parent ticket"
        snapPoints={['65%']}>
        <View
          style={[
            styles.sheetSearchBox,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <Search size={15} color={theme.tertiaryTextColor} />
          <TextInput
            value={parentQuery}
            onChangeText={setParentQuery}
            placeholder="Search tickets in project..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.sheetSearchInput, { color: theme.primaryTextColor }]}
          />
          {parentQuery ? (
            <TouchableOpacity onPress={() => setParentQuery('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>

        {selectedParent ? (
          <TouchableOpacity
            onPress={() => {
              setSelectedParent(null);
              closeSheet();
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Remove parent ticket
            </CustomText>
          </TouchableOpacity>
        ) : null}

        {parentSearching ? (
          <View style={styles.emptySheet}>
            <ActivityIndicator size="small" color={theme.primaryColour} />
          </View>
        ) : searchIssuesResults.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No matching tickets found
            </CustomText>
          </View>
        ) : (
          searchIssuesResults.map((issue: IssueItem) => {
            const isSelected = selectedParent?.id === issue.id;
            const projIdent =
              issue.project_detail?.identifier ||
              activeProject?.identifier ||
              'TICKET';
            const issueKey = `${projIdent}-${issue.sequence_id}`;
            return (
              <TouchableOpacity
                key={issue.id}
                onPress={() => {
                  setSelectedParent({
                    id: issue.id,
                    label: issueKey,
                    name: issue.name,
                  });
                  closeSheet();
                }}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={styles.sheetRowLeft}>
                  <StateGroupIcon
                    group={issue.state_detail?.group ?? 'backlog'}
                    color={issue.state_detail?.color}
                    size={15}
                  />
                  <View style={styles.flex}>
                    <CustomText
                      variant="XSmall"
                      weight="Medium"
                      color={theme.tertiaryTextColor}>
                      {issueKey}
                    </CustomText>
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {issue.name}
                    </CustomText>
                  </View>
                </View>
                {isSelected ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  projectBadgeFallback: {
    width: 20,
    height: 20,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectSheetIconWrap: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputSection: {
    marginBottom: 12,
  },
  titleBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    justifyContent: 'center',
  },
  titleInput: {
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  errorText: {
    marginTop: 4,
    marginLeft: 2,
  },
  descBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 165,
    marginBottom: 16,
  },
  descInput: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 140,
    paddingVertical: 0,
  },
  chipsSection: {
    marginTop: 2,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  createMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  discardBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
    minWidth: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  ticketTypeRow: {
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  sheetRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 10,
  },
  sheetSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    marginBottom: 8,
  },
  sheetSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  emptySheet: {
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelSheetDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  clearDateBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
});
