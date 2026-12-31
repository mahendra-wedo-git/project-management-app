import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import {
  Check,
  Contrast,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  Link2,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Triangle,
  X,
} from 'lucide-react-native';
import { pick } from '@react-native-documents/picker';
import { APIs } from '../../api/endpoints';
import { uploadMultipart } from '../../api/httpClient';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';
import { IssueDetailSkeleton } from '../../components/ShimmerLoader';
import { StateGroupIcon } from '../../components/StateAndPriorityIcons';
import { TicketTypeIcon } from '../../components/TicketTypeIcon';
import { IssueActivityWorklogTabs } from '../../components/worklog/IssueActivityWorklogTabs';
import {
  TICKET_PRIORITIES,
  TicketContextRow,
  TicketParentTag,
  TicketPropertyChips,
  renderTicketPriorityIcon,
} from '../../components/issues/TicketFormShared';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  addIssuesToCycle,
  fetchCyclesByView,
  removeIssueFromCycle,
} from '../../store/slices/cyclesSlice';
import {
  addIssueComment,
  addIssueLink,
  deleteIssue,
  deleteIssueLink,
  fetchIssueActivityAndComments,
  fetchIssueDetail,
  fetchIssues,
  fetchMyIssues,
  fetchSubIssues,
  searchProjectIssues,
  updateIssue,
} from '../../store/slices/issuesSlice';
import { changeIssueModules, fetchModules } from '../../store/slices/modulesSlice';
import {
  fetchEstimates,
  fetchLabels,
  fetchProjectMemberMe,
  fetchProjectMembers,
  fetchStates,
  fetchTicketTypes,
} from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import { HttpMethod, StateEnum, ToastType } from '../../types/enums';
import type { CycleItem, EstimatePoint, IssueItem } from '../../types/models';
import { stripHtml, wrapHtml } from '../../utils/htmlUtils';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import {
  canCreateProjectEntity,
  canDeleteIssue,
  canEditIssue,
  canEditIssueDueDate,
  resolveRoleLevel,
} from '../../utils/permissions';
import { formatShortDate } from '../../utils/timeManager';
import { addLinkSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Route = RouteProp<RootStackParamList, 'IssueDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

type SheetType =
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
  | 'addLink'
  | null;

export const IssueDetailScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { projectId, issueId, title: initialTitle, isArchive } = route.params;

  const dispatch = useAppDispatch();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const currentUser = useAppSelector(s => s.profile.userProfile);
  const userId = currentUser.id;
  const issue = useAppSelector(s => s.issues.issueDetail);
  const status = useAppSelector(s => s.issues.issueDetailStatus);
  const activity = useAppSelector(s => s.issues.issueActivity);
  const comments = useAppSelector(s => s.issues.issueComments);
  const commentsStatus = useAppSelector(s => s.issues.commentsStatus);
  const subIssues = useAppSelector(s => s.issues.subIssues);
  const searchIssuesResults = useAppSelector(s => s.issues.searchIssuesResults);
  const projects = useAppSelector(s => s.projects.projects);
  const currentProject = useAppSelector(s => s.projects.currentProject);
  const projectRole = useAppSelector(s => s.projects.role);
  const projectRawRole = useAppSelector(s => s.projects.rawRole);
  const roleByProjectId = useAppSelector(s => s.projects.roleByProjectId);
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const labels = useAppSelector(s => s.projects.labels);
  const estimates = useAppSelector(s => s.projects.estimates);
  const ticketTypes = useAppSelector(s => s.projects.ticketTypes);
  const ticketTypesStatus = useAppSelector(s => s.projects.ticketTypesStatus);
  const favoriteCycles = useAppSelector(s => s.cycles.favoriteCycles);
  const allCycles = useAppSelector(s => s.cycles.allCycles);
  const modules = useAppSelector(s => s.modules.modules);

  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [sheet, setSheet] = useState<SheetType>(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [labelQuery, setLabelQuery] = useState('');
  const [parentQuery, setParentQuery] = useState('');
  const [parentSearching, setParentSearching] = useState(false);

  const linkForm = useForm<{ url: string; title: string }>({
    resolver: yupResolver(addLinkSchema as any),
    defaultValues: { url: '', title: '' },
  });

  const activeProject = useMemo(() => {
    const matched = projects.find(p => p.id === projectId);
    if (matched) return matched;
    if (currentProject?.id === projectId) return currentProject;
    if (issue?.id === issueId && issue?.project_detail?.id === projectId) {
      return issue.project_detail as any;
    }
    return null;
  }, [projects, projectId, currentProject, issue?.id, issue?.project_detail, issueId]);

  const effectiveProjectRole = resolveRoleLevel(
    roleByProjectId[projectId] || projectRawRole,
    projectRole,
  );
  const currentWorkspaceMember = useMemo(
    () => workspaceMembers.find(m => m.member?.id === userId),
    [workspaceMembers, userId],
  );
  const creatorWorkspaceMember = useMemo(
    () => workspaceMembers.find(m => m.member?.id === issue?.created_by),
    [workspaceMembers, issue?.created_by],
  );
  const issueStateGroup = useMemo(() => {
    const st = issue?.state ? statesMap[issue.state] : undefined;
    return st?.group ?? issue?.state_detail?.group ?? null;
  }, [issue?.state, issue?.state_detail?.group, statesMap]);
  const isLoaded = Boolean(issue && issue.id === issueId);
  const canModifyIssue =
    isLoaded &&
    canEditIssue({
      projectRole: effectiveProjectRole,
      isArchive,
      stateGroup: issueStateGroup,
      departmentName: (currentWorkspaceMember as any)?.department_name ??
        (currentWorkspaceMember as any)?.department?.name ??
        (typeof (currentWorkspaceMember as any)?.department === 'string'
          ? (currentWorkspaceMember as any).department
          : null),
    });
  const canRemoveIssue =
    isLoaded &&
    canDeleteIssue({
      projectRole: effectiveProjectRole,
      isArchive,
      createdBy: issue?.created_by,
      currentUserId: userId,
      stateGroup: issueStateGroup,
      departmentName: (currentWorkspaceMember as any)?.department_name ??
        (currentWorkspaceMember as any)?.department?.name ??
        (typeof (currentWorkspaceMember as any)?.department === 'string'
          ? (currentWorkspaceMember as any).department
          : null),
    });
  const canChangeDueDate =
    canModifyIssue &&
    canEditIssueDueDate({
      editorRole:
        Number(currentWorkspaceMember?.role ?? 0) || effectiveProjectRole,
      creatorRole: Number(creatorWorkspaceMember?.role ?? 0) || null,
      isArchive,
    });
  const canAssignSprint =
    canModifyIssue && canCreateProjectEntity(effectiveProjectRole, 'cycle');
  const canAssignModules =
    canModifyIssue && canCreateProjectEntity(effectiveProjectRole, 'module');

  // Hydrate issue details + project metadata on mount or issue change
  useEffect(() => {
    if (!slug || !projectId || !issueId) return;
    dispatch(fetchIssueDetail({ slug, projectId, issueId }));
    dispatch(fetchIssueActivityAndComments({ slug, projectId, issueId }));
    dispatch(fetchSubIssues({ slug, projectId, issueId }));
    dispatch(fetchStates({ slug, projectId }));
    dispatch(fetchProjectMemberMe({ slug, projectId }));
    dispatch(fetchProjectMembers({ slug, projectId, currentUserId: userId }));
    dispatch(fetchLabels({ slug, projectId }));
    dispatch(fetchTicketTypes({ slug, projectId }));
    dispatch(fetchEstimates({ slug, projectId }));
    dispatch(fetchModules({ slug, projectId }));
    dispatch(fetchCyclesByView({ slug, projectId, query: 'all' }));
  }, [slug, projectId, issueId, userId, dispatch]);

  const loadedIssueId = issue?.id;
  const loadedIssueName = issue?.name;
  const loadedIssueDescHtml = issue?.description_html;

  useEffect(() => {
    if (loadedIssueId === issueId) {
      setEditTitle(loadedIssueName ?? '');
      setEditDesc(stripHtml(loadedIssueDescHtml));
    }
  }, [loadedIssueId, loadedIssueName, loadedIssueDescHtml, issueId]);

  // Search parent candidates when parent sheet opens or search query changes
  useEffect(() => {
    if (sheet !== 'parent' || !slug || !projectId) return;
    let active = true;
    const timer = setTimeout(async () => {
      setParentSearching(true);
      try {
        await dispatch(
          searchProjectIssues({
            slug,
            projectId,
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
  }, [sheet, parentQuery, slug, projectId, dispatch]);

  const closeSheet = useCallback(() => {
    setSheet(null);
    setMemberQuery('');
    setLabelQuery('');
  }, []);

  const refreshIssueAndLists = useCallback(async () => {
    if (!slug) return;
    await dispatch(fetchIssueDetail({ slug, projectId, issueId }));
    dispatch(fetchIssues({ slug, projectId }));
    dispatch(fetchIssueActivityAndComments({ slug, projectId, issueId }));
    if (userId) {
      dispatch(fetchMyIssues({ slug, userId }));
    }
  }, [slug, projectId, issueId, userId, dispatch]);

  const patchIssue = async (data: Record<string, any>) => {
    if (!slug || !canModifyIssue) return;
    try {
      await dispatch(updateIssue({ slug, projectId, issueId, data })).unwrap();
      dispatch(fetchIssues({ slug, projectId }));
      dispatch(fetchIssueActivityAndComments({ slug, projectId, issueId }));
      if (userId) {
        dispatch(fetchMyIssues({ slug, userId }));
      }
    } catch (err: any) {
      dispatch(
        showToast({
          message: typeof err === 'string' ? err : 'Failed to update ticket',
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleUploadAttachment = async () => {
    if (!slug || !canModifyIssue) return;
    try {
      const [file] = await pick({ allowMultiSelection: false });
      if (!file?.uri) return;
      const formData = new FormData();
      formData.append('asset', {
        uri: file.uri,
        name: file.name ?? 'attachment',
        type: file.type ?? 'application/octet-stream',
      } as any);
      formData.append('attributes', JSON.stringify({}));
      await uploadMultipart({
        url: APIs.issueAttachments(slug, projectId, issueId),
        formData,
        method: HttpMethod.post,
      });
      dispatch(fetchIssueDetail({ slug, projectId, issueId }));
      dispatch(
        showToast({ message: 'Attachment uploaded', type: ToastType.success }),
      );
    } catch {}
  };

  const handleDelete = () => {
    if (!canRemoveIssue) return;
    Alert.alert('Delete Ticket', 'Are you sure you want to delete this ticket?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          try {
            await dispatch(deleteIssue({ slug, projectId, issueId })).unwrap();
            dispatch(fetchIssues({ slug, projectId }));
            if (userId) {
              dispatch(fetchMyIssues({ slug, userId }));
            }
            navigation.goBack();
          } catch (err: any) {
            dispatch(
              showToast({
                message:
                  typeof err === 'string' ? err : 'Failed to delete ticket',
                type: ToastType.failure,
              }),
            );
          }
        },
      },
    ]);
  };

  const activeTicketTypes = useMemo(() => {
    const active = ticketTypes.filter(t => t.is_active !== false);
    return active.length > 0 ? active : ticketTypes;
  }, [ticketTypes]);

  const currentTicketType = useMemo(() => {
    const typeId = issue?.ticket_type_id ?? issue?.type_id;
    if (!typeId) {
      return (
        activeTicketTypes.find(t => t.is_default) ??
        activeTicketTypes.find(t => t.name?.toLowerCase() === 'task') ??
        null
      );
    }
    return activeTicketTypes.find(t => t.id === typeId) ?? null;
  }, [issue?.ticket_type_id, issue?.type_id, activeTicketTypes]);

  const statesList = useMemo(
    () =>
      Object.values(statesMap).sort(
        (a, b) => (a.sequence ?? 0) - (b.sequence ?? 0),
      ),
    [statesMap],
  );

  const cyclesList = useMemo<CycleItem[]>(() => {
    const map = new Map<string, CycleItem>();
    [...favoriteCycles, ...allCycles].forEach(c => {
      if (c?.id && !map.has(c.id)) {
        map.set(c.id, c);
      }
    });
    return Array.from(map.values());
  }, [favoriteCycles, allCycles]);

  const currentCycle = useMemo(() => {
    if (!issue?.cycle_id) return null;
    return cyclesList.find(c => c.id === issue.cycle_id) ?? null;
  }, [cyclesList, issue?.cycle_id]);

  const currentModuleIds = useMemo(
    () => issue?.module_ids ?? [],
    [issue?.module_ids],
  );

  const currentModules = useMemo(
    () => modules.filter(m => currentModuleIds.includes(m.id)),
    [modules, currentModuleIds],
  );

  const estimatePoints = useMemo<EstimatePoint[]>(() => {
    if (!activeProject?.estimate || estimates.length === 0) return [];
    const activeEstimate =
      estimates.find(e => e.id === activeProject.estimate) ?? estimates[0];
    return [...(activeEstimate?.points ?? [])].sort((a, b) => a.key - b.key);
  }, [activeProject?.estimate, estimates]);

  const currentEstimatePoint = useMemo(() => {
    if (issue?.estimate_point == null) return null;
    const target = String(issue.estimate_point);
    return (
      estimatePoints.find(p => (p.id ?? String(p.key)) === target) ?? null
    );
  }, [estimatePoints, issue?.estimate_point]);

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

  const parentCandidates = useMemo(
    () => searchIssuesResults.filter(item => item.id !== issueId),
    [searchIssuesResults, issueId],
  );

  const resolvedState =
    (issue?.state ? statesMap[issue.state] : undefined) ?? issue?.state_detail;

  const resolvedAssignees = useMemo(() => {
    if ((issue?.assignee_details ?? []).length > 0) {
      return issue!.assignee_details!;
    }
    const ids = issue?.assignees ?? issue?.assignee_ids ?? [];
    if (ids.length === 0) return [];
    return projectMembers
      .map(m => m.member)
      .filter(m => Boolean(m?.id && ids.includes(m.id)));
  }, [issue, projectMembers]);

  const resolvedLabels = useMemo(() => {
    if ((issue?.label_details ?? []).length > 0) {
      return issue!.label_details!;
    }
    const ids = issue?.labels ?? issue?.label_ids ?? [];
    if (ids.length === 0) return [];
    return labels.filter(l => ids.includes(l.id));
  }, [issue, labels]);

  const parentIdentifier = useMemo(() => {
    const pd = issue?.parent_detail;
    if (!issue?.parent_id && !pd?.id) {
      return null;
    }
    if (!pd || (!pd.id && !pd.sequence_id)) {
      return 'Parent ticket';
    }
    const projIdent =
      pd.project_detail?.identifier || activeProject?.identifier || 'TICKET';
    return pd.sequence_id ? `${projIdent}-${pd.sequence_id}` : 'Parent ticket';
  }, [issue?.parent_detail, issue?.parent_id, activeProject?.identifier]);

  const appBarTitle =
    (issue?.project_detail?.identifier || activeProject?.identifier) &&
    issue?.sequence_id
      ? `${issue?.project_detail?.identifier || activeProject?.identifier}-${issue.sequence_id}`
      : initialTitle ?? 'Ticket';

  const issueLinks: any[] = issue?.issue_link ?? issue?.links ?? [];
  const attachments: any[] =
    issue?.issue_attachments ?? issue?.issue_attachment ?? [];

  const startDateOnly = issue?.start_date ? issue.start_date.slice(0, 10) : '';
  const targetDateOnly = issue?.target_date ? issue.target_date.slice(0, 10) : '';

  const showCycleRow =
    activeProject?.cycle_view !== false &&
    (canAssignSprint || Boolean(issue?.cycle_id));
  const showModuleRow =
    activeProject?.module_view !== false &&
    (canAssignModules || (issue?.module_ids?.length ?? 0) > 0);
  const showEstimateRow =
    Boolean(activeProject?.estimate) && estimatePoints.length > 0;

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          backgroundColor: theme.primaryBackgroundDefaultColor,
        },
      ]}>
      <CustomAppBar
        title={appBarTitle}
        onLeftPress={() => navigation.goBack()}
        actions={
          canRemoveIssue ? (
            <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
              <Trash2 size={20} color={theme.textErrorColor} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      {status === StateEnum.loading && (!issue || issue.id !== issueId) ? (
        <IssueDetailSkeleton />
      ) : status === StateEnum.error && !issue ? (
        <EmptyState
          title="Ticket unavailable"
          description="This ticket may have been deleted."
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Synced Project > Ticket Type breadcrumb row */}
            <TicketContextRow
              project={activeProject ?? issue?.project_detail}
              projectFallbackName={
                issue?.project_detail?.name || issue?.project_detail?.identifier
              }
              ticketType={currentTicketType}
              ticketTypeLoading={ticketTypesStatus === StateEnum.loading}
              ticketTypeSelectable={
                canModifyIssue && activeTicketTypes.length > 0
              }
              onTicketTypePress={() => canModifyIssue && setSheet('ticketType')}
            />

            {/* Synced Parent Tag pill */}
            {issue?.parent_id ? (
              <TicketParentTag
                label={parentIdentifier || 'Parent ticket'}
                name={issue.parent_detail?.name}
                onPress={
                  issue.parent_detail?.id
                    ? () =>
                        navigation.push('IssueDetail', {
                          projectId:
                            issue.parent_detail?.project_id ??
                            issue.parent_detail?.project ??
                            projectId,
                          issueId: issue.parent_detail!.id!,
                          title: parentIdentifier ?? 'Parent',
                        })
                    : () => setSheet('parent')
                }
                onRemove={
                  canModifyIssue
                    ? () => patchIssue({ parent_id: null })
                    : undefined
                }
              />
            ) : null}

            {/* Synced Title Box */}
            <View
              style={[
                styles.titleBox,
                {
                  borderColor: theme.borderSubtle01Color,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <TextInput
                value={editTitle}
                onChangeText={setEditTitle}
                editable={canModifyIssue}
                onEndEditing={() => {
                  if (
                    canModifyIssue &&
                    editTitle.trim() &&
                    editTitle.trim() !== issue?.name
                  ) {
                    patchIssue({ name: editTitle.trim() });
                  }
                }}
                multiline
                style={[styles.titleInput, { color: theme.primaryTextColor }]}
                placeholder="Title"
                placeholderTextColor={theme.placeholderTextColor}
              />
            </View>

            {/* Synced Description Box */}
            <View
              style={[
                styles.descBox,
                {
                  borderColor: theme.borderSubtle01Color,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <TextInput
                value={editDesc}
                onChangeText={setEditDesc}
                editable={canModifyIssue}
                onEndEditing={() => {
                  const trimmed = editDesc.trim();
                  const prevDesc = stripHtml(issue?.description_html).trim();
                  if (canModifyIssue && trimmed !== prevDesc) {
                    patchIssue({ description_html: wrapHtml(editDesc) });
                  }
                }}
                multiline
                textAlignVertical="top"
                style={[styles.descInput, { color: theme.primaryTextColor }]}
                placeholder="Add description..."
                placeholderTextColor={theme.placeholderTextColor}
              />
            </View>

            {/* Synced Property Chips Row */}
            <View style={styles.chipsSection}>
              <TicketPropertyChips
                selectedState={resolvedState}
                priority={issue?.priority || 'none'}
                selectedAssignees={resolvedAssignees}
                selectedLabels={resolvedLabels}
                startDate={issue?.start_date}
                targetDate={issue?.target_date}
                showCycle={showCycleRow}
                selectedCycle={currentCycle}
                hasCycleId={Boolean(issue?.cycle_id)}
                showModules={showModuleRow}
                selectedModules={currentModules}
                showEstimate={showEstimateRow}
                selectedEstimate={currentEstimatePoint}
                parentLabel={parentIdentifier}
                onPressState={() => canModifyIssue && setSheet('state')}
                onPressPriority={() => canModifyIssue && setSheet('priority')}
                onPressAssignees={() => canModifyIssue && setSheet('assignees')}
                onPressLabels={() => canModifyIssue && setSheet('labels')}
                onPressStartDate={() => canModifyIssue && setSheet('startDate')}
                onPressDueDate={() => canChangeDueDate && setSheet('dueDate')}
                onPressSprint={() => canAssignSprint && setSheet('sprint')}
                onPressModules={() => canAssignModules && setSheet('modules')}
                onPressEstimate={() => canModifyIssue && setSheet('estimate')}
                onPressParent={() => canModifyIssue && setSheet('parent')}
              />
            </View>

            {/* Sub-Issues */}
            <View
              style={[
                styles.divider,
                { borderTopColor: theme.borderSubtle01Color },
              ]}
            />
            <View style={styles.subHeader}>
              <View style={styles.rowStart}>
                <GitBranch size={16} color={theme.primaryTextColor} />
                <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
                  {`Sub-issues (${subIssues.length})`}
                </CustomText>
              </View>
              {canModifyIssue ? (
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('CreateIssue', {
                      projectId,
                      parentId: issueId,
                    })
                  }>
                  <Plus size={18} color={theme.primaryColour} />
                </TouchableOpacity>
              ) : null}
            </View>
            {subIssues.map(sub => (
              <TouchableOpacity
                key={sub.id}
                onPress={() =>
                  navigation.push('IssueDetail', {
                    projectId,
                    issueId: sub.id,
                    title: `${sub.project_detail?.identifier ?? activeProject?.identifier ?? ''}-${sub.sequence_id}`,
                  })
                }
                style={[
                  styles.subRow,
                  { borderColor: theme.borderSubtle01Color },
                ]}>
                <StateGroupIcon
                  group={sub.state_detail?.group}
                  color={sub.state_detail?.color}
                  size={15}
                />
                <CustomText
                  variant="Small"
                  style={[styles.ml8, styles.flex]}
                  numberOfLines={1}>
                  {sub.name}
                </CustomText>
              </TouchableOpacity>
            ))}

            {/* Links */}
            <View style={styles.subHeader}>
              <View style={styles.rowStart}>
                <Link2 size={16} color={theme.primaryTextColor} />
                <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
                  {`Links (${issueLinks.length})`}
                </CustomText>
              </View>
              <TouchableOpacity onPress={() => setSheet('addLink')}>
                <Plus size={18} color={theme.primaryColour} />
              </TouchableOpacity>
            </View>
            {issueLinks.map((lnk: any) => (
              <View
                key={lnk.id}
                style={[
                  styles.subRow,
                  styles.rowBetween,
                  { borderColor: theme.borderSubtle01Color },
                ]}>
                <TouchableOpacity
                  onPress={() => lnk.url && Linking.openURL(lnk.url)}
                  style={[styles.rowStart, styles.flex]}>
                  <ExternalLink size={15} color={theme.primaryColour} />
                  <CustomText
                    variant="Small"
                    style={[styles.ml8, styles.flex]}
                    numberOfLines={1}>
                    {lnk.title || lnk.url}
                  </CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    slug &&
                    dispatch(
                      deleteIssueLink({
                        slug,
                        projectId,
                        issueId,
                        linkId: lnk.id,
                      }),
                    )
                  }>
                  <Trash2 size={15} color={theme.textErrorColor} />
                </TouchableOpacity>
              </View>
            ))}

            {/* Attachments */}
            <View style={styles.subHeader}>
              <View style={styles.rowStart}>
                <Paperclip size={16} color={theme.primaryTextColor} />
                <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
                  {`Attachments (${attachments.length})`}
                </CustomText>
              </View>
              <TouchableOpacity onPress={handleUploadAttachment}>
                <Plus size={18} color={theme.primaryColour} />
              </TouchableOpacity>
            </View>
            {attachments.map((att: any) => (
              <TouchableOpacity
                key={att.id}
                onPress={() => att.asset && Linking.openURL(att.asset)}
                style={[
                  styles.subRow,
                  { borderColor: theme.borderSubtle01Color },
                ]}>
                <CustomText variant="XSmall" color={theme.primaryColour}>
                  {att.attributes?.name ?? att.asset?.split('/').pop() ?? 'File'}
                </CustomText>
              </TouchableOpacity>
            ))}

            {/* Activity & Worklog Tabs (matches timely-fronted) */}
            <IssueActivityWorklogTabs
              projectId={projectId}
              issueId={issueId}
              activity={activity}
              comments={comments}
              isActivityLoading={commentsStatus === StateEnum.loading}
              labels={labels}
              subIssues={subIssues}
              onSubmitComment={async text => {
                if (!slug) return;
                await dispatch(
                  addIssueComment({
                    slug,
                    projectId,
                    issueId,
                    comment_html: wrapHtml(text),
                  }),
                );
              }}
              onWorklogChanged={() => {
                if (slug) {
                  dispatch(fetchIssueDetail({ slug, projectId, issueId }));
                }
              }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Ticket Type Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'ticketType'}
        onClose={closeSheet}
        title="Ticket type"
        snapPoints={['45%']}>
        {activeTicketTypes.map(typeItem => {
          const isSelected = currentTicketType?.id === typeItem.id;
          return (
            <TouchableOpacity
              key={typeItem.id}
              onPress={() => {
                patchIssue({ ticket_type_id: typeItem.id });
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
                  <CustomText variant="Small" weight="Medium">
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
        })}
      </AppBottomSheet>

      {/* State Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'state'}
        onClose={closeSheet}
        title="Select state"
        snapPoints={['50%']}>
        {statesList.map(st => (
          <TouchableOpacity
            key={st.id}
            onPress={() => {
              patchIssue({ state: st.id, state_id: st.id });
              closeSheet();
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <View style={styles.rowStart}>
              <StateGroupIcon group={st.group} color={st.color} size={17} />
              <CustomText variant="Small" weight="Medium" style={styles.ml8}>
                {st.name}
              </CustomText>
            </View>
            {issue?.state === st.id ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      {/* Priority Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'priority'}
        onClose={closeSheet}
        title="Select priority"
        snapPoints={['42%']}>
        {TICKET_PRIORITIES.map(p => (
          <TouchableOpacity
            key={p.key}
            onPress={() => {
              patchIssue({ priority: p.key });
              closeSheet();
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <View style={styles.rowStart}>
              {renderTicketPriorityIcon(p.key, theme.tertiaryTextColor)}
              <CustomText variant="Small" weight="Medium" style={styles.ml8}>
                {p.label}
              </CustomText>
            </View>
            {(issue?.priority || 'none') === p.key ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      {/* Assignees Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'assignees'}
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

        {filteredMembers.map(m => {
          const memberId = String(m.member?.id || m.id || '');
          const label = getMemberDisplayLabel(m.member);
          const isMe = isCurrentUserMember(m.member);
          const currentIds = issue?.assignees ?? [];
          const active = currentIds.includes(memberId);
          return (
            <TouchableOpacity
              key={memberId}
              onPress={() => {
                const next = active
                  ? currentIds.filter(x => x !== memberId)
                  : [...currentIds, memberId];
                patchIssue({ assignees: next, assignee_ids: next });
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={[styles.rowStart, styles.memberRowLeft]}>
                <MemberAvatar
                  avatar={m.member?.avatar_url || m.member?.avatar}
                  name={label}
                  size={30}
                  rounded
                />
                <View style={styles.memberTextCol}>
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    numberOfLines={1}
                    color={theme.primaryTextColor}>
                    {label}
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
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Labels Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'labels'}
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

        {filteredLabels.map(l => {
          const currentIds = issue?.labels ?? [];
          const active = currentIds.includes(l.id);
          return (
            <TouchableOpacity
              key={l.id}
              onPress={() => {
                const next = active
                  ? currentIds.filter(x => x !== l.id)
                  : [...currentIds, l.id];
                patchIssue({ labels: next, label_ids: next });
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.rowStart}>
                <View
                  style={[
                    styles.labelDot,
                    { backgroundColor: l.color || theme.primaryColour },
                  ]}
                />
                <CustomText variant="Small" weight="Medium" style={styles.ml8}>
                  {l.name}
                </CustomText>
              </View>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Start Date Calendar Sheet */}
      <AppBottomSheet
        visible={sheet === 'startDate'}
        onClose={closeSheet}
        title="Start date"
        snapPoints={['62%']}>
        <Calendar
          current={startDateOnly || undefined}
          maxDate={targetDateOnly || undefined}
          markedDates={
            startDateOnly
              ? {
                  [startDateOnly]: {
                    selected: true,
                    selectedColor: theme.primaryColour,
                  },
                }
              : undefined
          }
          onDayPress={day => {
            patchIssue({ start_date: day.dateString });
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
        {startDateOnly ? (
          <TouchableOpacity
            onPress={() => {
              patchIssue({ start_date: null });
              closeSheet();
            }}
            style={[
              styles.clearDateBtn,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Clear start date
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </AppBottomSheet>

      {/* Due Date Calendar Sheet */}
      <AppBottomSheet
        visible={sheet === 'dueDate'}
        onClose={closeSheet}
        title="Due date"
        snapPoints={['62%']}>
        <Calendar
          current={targetDateOnly || startDateOnly || undefined}
          minDate={startDateOnly || undefined}
          markedDates={
            targetDateOnly
              ? {
                  [targetDateOnly]: {
                    selected: true,
                    selectedColor: theme.primaryColour,
                  },
                }
              : undefined
          }
          onDayPress={day => {
            patchIssue({ target_date: day.dateString });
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
        {targetDateOnly ? (
          <TouchableOpacity
            onPress={() => {
              patchIssue({ target_date: null });
              closeSheet();
            }}
            style={[
              styles.clearDateBtn,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Clear due date
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </AppBottomSheet>

      {/* Sprint (Cycle) Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'sprint'}
        onClose={closeSheet}
        title="Sprint"
        snapPoints={['55%']}>
        {issue?.cycle_id ? (
          <TouchableOpacity
            onPress={async () => {
              if (!slug || !issue.cycle_id) return;
              closeSheet();
              await dispatch(
                removeIssueFromCycle({
                  slug,
                  projectId,
                  cycleId: issue.cycle_id,
                  issueId,
                }),
              );
              await refreshIssueAndLists();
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
            const active = issue?.cycle_id === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={async () => {
                  if (!slug) return;
                  closeSheet();
                  if (active) return;
                  await dispatch(
                    addIssuesToCycle({
                      slug,
                      projectId,
                      cycleId: c.id,
                      issues: [issueId],
                    }),
                  );
                  await refreshIssueAndLists();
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
                      <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
                        {`${c.start_date ? formatShortDate(c.start_date) : '—'} → ${
                          c.end_date ? formatShortDate(c.end_date) : '—'
                        }`}
                      </CustomText>
                    ) : null}
                  </View>
                </View>
                {active ? <Check size={18} color={theme.primaryColour} /> : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Modules Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'modules'}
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
            const active = currentModuleIds.includes(mod.id);
            return (
              <TouchableOpacity
                key={mod.id}
                onPress={async () => {
                  if (!slug) return;
                  const nextModules = active
                    ? currentModuleIds.filter(id => id !== mod.id)
                    : [...currentModuleIds, mod.id];
                  const removed = active ? [mod.id] : [];
                  await dispatch(
                    changeIssueModules({
                      slug,
                      projectId,
                      issueId,
                      modules: nextModules,
                      removedModules: removed,
                    }),
                  );
                  await refreshIssueAndLists();
                }}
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
                {active ? <Check size={18} color={theme.primaryColour} /> : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Estimate Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'estimate'}
        onClose={closeSheet}
        title="Estimate"
        snapPoints={['48%']}>
        {issue?.estimate_point != null ? (
          <TouchableOpacity
            onPress={() => {
              patchIssue({ estimate_point: null });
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
          const active = String(issue?.estimate_point ?? '') === pointKey;
          return (
            <TouchableOpacity
              key={pointKey}
              onPress={() => {
                patchIssue({ estimate_point: pointKey });
                closeSheet();
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetRowLeft}>
                <Triangle size={15} color={theme.primaryColour} />
                <CustomText variant="Small" weight="Medium">
                  {pt.value}
                </CustomText>
              </View>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Parent Ticket Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'parent'}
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

        {issue?.parent_id ? (
          <TouchableOpacity
            onPress={() => {
              patchIssue({ parent_id: null });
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
        ) : parentCandidates.length === 0 ? (
          <View style={styles.emptySheet}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              No matching tickets found
            </CustomText>
          </View>
        ) : (
          parentCandidates.map((candidate: IssueItem) => {
            const active = issue?.parent_id === candidate.id;
            const projIdent =
              candidate.project_detail?.identifier ||
              activeProject?.identifier ||
              'TICKET';
            const issueKey = `${projIdent}-${candidate.sequence_id}`;
            return (
              <TouchableOpacity
                key={candidate.id}
                onPress={() => {
                  patchIssue({ parent_id: candidate.id });
                  closeSheet();
                }}
                style={[
                  styles.sheetRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <View style={[styles.rowStart, styles.memberRowLeft]}>
                  <StateGroupIcon
                    group={candidate.state_detail?.group ?? 'backlog'}
                    color={candidate.state_detail?.color}
                    size={15}
                  />
                  <View style={[styles.memberTextCol, styles.ml8]}>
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
                      {candidate.name}
                    </CustomText>
                  </View>
                </View>
                {active ? (
                  <Check size={18} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      {/* Add Link Bottom Sheet */}
      <AppBottomSheet
        visible={sheet === 'addLink'}
        onClose={closeSheet}
        title="Add Link">
        <FormInput
          control={linkForm.control}
          name="url"
          label="URL"
          required
          autoCapitalize="none"
          placeholder="https://..."
        />
        <FormInput
          control={linkForm.control}
          name="title"
          label="Title"
          required
          placeholder="Design doc"
        />
        <CustomButton
          text="Add Link"
          onPress={linkForm.handleSubmit(async vals => {
            if (!slug) return;
            await dispatch(
              addIssueLink({
                slug,
                projectId,
                issueId,
                url: vals.url.trim(),
                title: vals.title.trim(),
              }),
            );
            linkForm.reset();
            closeSheet();
          })}
        />
      </AppBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  deleteBtn: { padding: 6 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
  },
  titleBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    justifyContent: 'center',
    marginBottom: 12,
  },
  titleInput: {
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  descBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 130,
    marginBottom: 16,
  },
  descInput: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 110,
    paddingVertical: 0,
  },
  chipsSection: {
    marginTop: 2,
    marginBottom: 18,
  },
  divider: {
    borderTopWidth: 1,
    marginBottom: 4,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  rowStart: { flexDirection: 'row', alignItems: 'center' },
  memberRowLeft: { flex: 1, marginRight: 10 },
  memberTextCol: { flex: 1, marginLeft: 10 },
  rowBetween: { justifyContent: 'space-between' },
  ml6: { marginLeft: 6 },
  ml8: { marginLeft: 8 },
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
  labelDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  clearDateBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  emptySheet: {
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
