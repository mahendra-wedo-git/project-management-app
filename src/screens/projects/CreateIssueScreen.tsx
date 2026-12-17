import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown } from 'lucide-react-native';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import {
  PriorityBadge,
  StateGroupIcon,
} from '../../components/StateAndPriorityIcons';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { addIssuesToCycle } from '../../store/slices/cyclesSlice';
import { createIssue, fetchIssues, fetchMyIssues } from '../../store/slices/issuesSlice';
import { addIssuesToModule } from '../../store/slices/modulesSlice';
import { fetchLabels, fetchProjectMembers, fetchStates } from '../../store/slices/projectsSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import { wrapHtml } from '../../utils/htmlUtils';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import { createIssueSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Route = RouteProp<RootStackParamList, 'CreateIssue'>;

const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none'];

interface FormValues {
  name: string;
  description?: string;
  priority: string;
  state?: string;
  startDate?: string | null;
  targetDate?: string | null;
}

export const CreateIssueScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const userId = useAppSelector(s => s.profile.userProfile.id);
  const projects = useAppSelector(s => s.projects.projects);
  const currentProject = useAppSelector(s => s.projects.currentProject);
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const labels = useAppSelector(s => s.projects.labels);

  const initialProjId =
    route.params?.projectId ?? currentProject?.id ?? projects[0]?.id ?? '';
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjId);
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [sheet, setSheet] = useState<
    'project' | 'state' | 'priority' | 'assignees' | 'labels' | null
  >(null);

  const statesList = Object.values(statesMap);
  const defaultStateId =
    statesList.find(s => s.default)?.id ?? statesList[0]?.id ?? '';

  const { control, handleSubmit, setValue, watch } = useForm<FormValues>({
    resolver: yupResolver(createIssueSchema as any),
    defaultValues: {
      name: '',
      description: '',
      priority: 'none',
      state: defaultStateId,
      startDate: '',
      targetDate: '',
    },
  });

  useEffect(() => {
    if (slug && selectedProjectId) {
      dispatch(fetchStates({ slug, projectId: selectedProjectId }));
      dispatch(fetchProjectMembers({ slug, projectId: selectedProjectId }));
      dispatch(fetchLabels({ slug, projectId: selectedProjectId }));
    }
  }, [slug, selectedProjectId, dispatch]);

  useEffect(() => {
    if (!watch('state') && defaultStateId) {
      setValue('state', defaultStateId);
    }
  }, [defaultStateId, setValue, watch]);

  const currentPriority = watch('priority');
  const currentStateId = watch('state');
  const currentState = currentStateId ? statesMap[currentStateId] : undefined;
  const activeProj = projects.find(p => p.id === selectedProjectId);

  const onSubmit = async (values: FormValues) => {
    if (!slug || !selectedProjectId) return;
    setSubmitting(true);
    try {
      const payload: Record<string, any> = {
        name: values.name.trim(),
        description_html: wrapHtml(values.description ?? ''),
        priority: values.priority,
        state: values.state || defaultStateId || undefined,
        assignees: selectedAssignees,
        labels: selectedLabels,
        start_date: values.startDate?.trim() ? values.startDate.trim() : null,
        target_date: values.targetDate?.trim()
          ? values.targetDate.trim()
          : null,
        ...(route.params?.parentId ? { parent: route.params.parentId } : {}),
      };

      const res = await dispatch(
        createIssue({ slug, projectId: selectedProjectId, data: payload }),
      );
      if (createIssue.fulfilled.match(res)) {
        const createdId = res.payload.id;
        if (route.params?.cycleId && createdId) {
          await dispatch(
            addIssuesToCycle({
              slug,
              projectId: selectedProjectId,
              cycleId: route.params.cycleId,
              issues: [createdId],
            }),
          );
        }
        if (route.params?.moduleId && createdId) {
          await dispatch(
            addIssuesToModule({
              slug,
              projectId: selectedProjectId,
              moduleId: route.params.moduleId,
              issues: [createdId],
            }),
          );
        }
        dispatch(fetchIssues({ slug, projectId: selectedProjectId }));
        if (route.params?.fromMyIssues && userId) {
          dispatch(fetchMyIssues({ slug, userId }));
        }
        dispatch(
          showToast({
            message: 'Issue created successfully',
            type: ToastType.success,
          }),
        );
        navigation.goBack();
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Failed to create issue'),
            type: ToastType.failure,
          }),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Create Issue"
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <TouchableOpacity
          onPress={() => setSheet('project')}
          style={[
            styles.projectChip,
            { borderColor: theme.borderSubtle01Color },
          ]}>
          <CustomText variant="Small" weight="Semibold">
            {activeProj ? `${activeProj.identifier} · ${activeProj.name}` : 'Select Project'}
          </CustomText>
          <ChevronDown size={16} color={theme.placeholderTextColor} />
        </TouchableOpacity>

        <FormInput
          control={control}
          name="name"
          label="Issue Title"
          required
          placeholder="Enter issue title"
        />

        <FormInput
          control={control}
          name="description"
          label="Description"
          multiline
          placeholder="Add description..."
        />

        <View style={styles.propsGrid}>
          <TouchableOpacity
            onPress={() => setSheet('state')}
            style={[
              styles.propChip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <StateGroupIcon
              group={currentState?.group}
              color={currentState?.color}
              size={15}
            />
            <CustomText variant="XSmall" style={styles.ml6}>
              {currentState?.name ?? 'State'}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setSheet('priority')}
            style={[
              styles.propChip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <PriorityBadge priority={currentPriority} size={20} />
            <CustomText variant="XSmall" style={styles.ml6}>
              {currentPriority}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (projectMembers.length === 0 && slug && selectedProjectId) {
                dispatch(
                  fetchProjectMembers({ slug, projectId: selectedProjectId }),
                );
              }
              setSheet('assignees');
            }}
            style={[
              styles.propChip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText variant="XSmall">
              {selectedAssignees.length > 0
                ? `${selectedAssignees.length} Assignees`
                : 'Assignees'}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setSheet('labels')}
            style={[
              styles.propChip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText variant="XSmall">
              {selectedLabels.length > 0
                ? `${selectedLabels.length} Labels`
                : 'Labels'}
            </CustomText>
          </TouchableOpacity>
        </View>

        <View style={styles.datesRow}>
          <View style={styles.dateCol}>
            <FormInput
              control={control}
              name="startDate"
              label="Start Date (YYYY-MM-DD)"
              placeholder="2026-12-16"
            />
          </View>
          <View style={styles.dateCol}>
            <FormInput
              control={control}
              name="targetDate"
              label="Due Date (YYYY-MM-DD)"
              placeholder="2026-12-31"
            />
          </View>
        </View>

        <CustomButton
          text="Create Issue"
          loading={submitting}
          onPress={handleSubmit(onSubmit)}
          style={styles.submitBtn}
        />
      </ScrollView>

      <AppBottomSheet
        visible={sheet === 'project'}
        onClose={() => setSheet(null)}
        title="Select Project">
        {projects.map(p => (
          <TouchableOpacity
            key={p.id}
            onPress={() => {
              setSelectedProjectId(p.id);
              setSheet(null);
            }}
            style={styles.sheetRow}>
            <CustomText variant="Small">{`${p.identifier} · ${p.name}`}</CustomText>
            {selectedProjectId === p.id ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'state'}
        onClose={() => setSheet(null)}
        title="Select State">
        {statesList.map(st => (
          <TouchableOpacity
            key={st.id}
            onPress={() => {
              setValue('state', st.id);
              setSheet(null);
            }}
            style={styles.sheetRow}>
            <View style={styles.rowStart}>
              <StateGroupIcon group={st.group} color={st.color} size={16} />
              <CustomText variant="Small" style={styles.ml8}>
                {st.name}
              </CustomText>
            </View>
            {currentStateId === st.id ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'priority'}
        onClose={() => setSheet(null)}
        title="Select Priority">
        {PRIORITIES.map(p => (
          <TouchableOpacity
            key={p}
            onPress={() => {
              setValue('priority', p);
              setSheet(null);
            }}
            style={styles.sheetRow}>
            <View style={styles.rowStart}>
              <PriorityBadge priority={p} size={22} />
              <CustomText variant="Small" style={styles.ml8}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </CustomText>
            </View>
            {currentPriority === p ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'assignees'}
        onClose={() => setSheet(null)}
        title="Select Assignees">
        {projectMembers.length === 0 ? (
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            No project members found.
          </CustomText>
        ) : (
          projectMembers.map(m => {
            const memberId = String(m.member?.id || m.id || '');
            const label = getMemberDisplayLabel(m.member);
            const active = selectedAssignees.includes(memberId);
            return (
              <TouchableOpacity
                key={memberId}
                onPress={() =>
                  setSelectedAssignees(prev =>
                    prev.includes(memberId)
                      ? prev.filter(x => x !== memberId)
                      : [...prev, memberId],
                  )
                }
                style={styles.sheetRow}>
                <View style={[styles.rowStart, styles.memberRowLeft]}>
                  <MemberAvatar
                    avatar={m.member?.avatar_url || m.member?.avatar}
                    name={label}
                    size={28}
                  />
                  <CustomText
                    variant="Small"
                    numberOfLines={1}
                    style={styles.memberLabel}>
                    {label}
                  </CustomText>
                </View>
                {active ? <Check size={18} color={theme.primaryColour} /> : null}
              </TouchableOpacity>
            );
          })
        )}
      </AppBottomSheet>

      <AppBottomSheet
        visible={sheet === 'labels'}
        onClose={() => setSheet(null)}
        title="Select Labels">
        {labels.map(l => {
          const active = selectedLabels.includes(l.id);
          return (
            <TouchableOpacity
              key={l.id}
              onPress={() =>
                setSelectedLabels(prev =>
                  prev.includes(l.id)
                    ? prev.filter(x => x !== l.id)
                    : [...prev, l.id],
                )
              }
              style={styles.sheetRow}>
              <View style={styles.rowStart}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: l.color || theme.primaryColour },
                  ]}
                />
                <CustomText variant="Small" style={styles.ml8}>
                  {l.name}
                </CustomText>
              </View>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  projectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  propsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  propChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  datesRow: { flexDirection: 'row', gap: 10 },
  dateCol: { flex: 1 },
  submitBtn: { marginTop: 10 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
  },
  rowStart: { flexDirection: 'row', alignItems: 'center' },
  memberRowLeft: { flex: 1, marginRight: 10 },
  memberLabel: { marginLeft: 10, flex: 1 },
  ml6: { marginLeft: 6 },
  ml8: { marginLeft: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
