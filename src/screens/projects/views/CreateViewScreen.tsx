import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  fetchLabels,
  fetchProjectMembers,
  fetchStates,
} from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { createView, fetchViews, updateView } from '../../../store/slices/viewsSlice';
import { ToastType } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createViewSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateView'>;

interface ViewForm {
  name: string;
  description?: string;
}

const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none'];

export const CreateViewScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId, viewId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const labels = useAppSelector(s => s.projects.labels);
  const members = useAppSelector(s => s.projects.projectMembers);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canManageView = canCreateProjectEntity(
    resolveRoleLevel(rawRole, role),
    'view',
  );
  const existingView = useAppSelector(s => s.views.views.find(v => v.id === viewId));
  const states = Object.values(statesMap);

  const [selectedPriorities, setSelectedPriorities] = useState<string[]>(
    existingView?.query_data?.priority || [],
  );
  const [selectedStates, setSelectedStates] = useState<string[]>(
    existingView?.query_data?.state || [],
  );
  const [selectedLabels, setSelectedLabels] = useState<string[]>(
    existingView?.query_data?.labels || [],
  );
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>(
    existingView?.query_data?.assignees || [],
  );

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<ViewForm>({
    resolver: yupResolver(createViewSchema) as any,
    defaultValues: {
      name: existingView?.name || '',
      description: existingView?.description || '',
    },
  });

  useEffect(() => {
    if (!slug) return;
    if (states.length === 0) dispatch(fetchStates({ slug, projectId }));
    if (labels.length === 0) dispatch(fetchLabels({ slug, projectId }));
    if (members.length === 0) dispatch(fetchProjectMembers({ slug, projectId }));
  }, [dispatch, slug, projectId, states.length, labels.length, members.length]);

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter(x => x !== value) : [...list, value]);
  };

  const onSubmit = async (values: ViewForm) => {
    if (!slug || !canManageView) return;
    const queryData = {
      priority: selectedPriorities,
      state: selectedStates,
      labels: selectedLabels,
      assignees: selectedAssignees,
    };
    const payload = {
      name: values.name.trim(),
      description: values.description || '',
      query_data: queryData,
      filters: queryData,
    };
    const res = viewId
      ? await dispatch(updateView({ slug, projectId, viewId, data: payload }))
      : await dispatch(createView({ slug, projectId, data: payload }));

    if (createView.fulfilled.match(res) || updateView.fulfilled.match(res)) {
      dispatch(fetchViews({ slug, projectId }));
      dispatch(
        showToast({
          message: viewId ? 'View updated' : 'View created',
          type: ToastType.success,
        }),
      );
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to save view',
          type: ToastType.failure,
        }),
      );
    }
  };

  const renderChipGroup = (
    title: string,
    items: { id: string; label: string }[],
    selected: string[],
    onToggle: (id: string) => void,
  ) => (
    <View style={styles.group}>
      <CustomText variant="Small" weight="Semibold" color={theme.secondaryTextColor}>
        {title}
      </CustomText>
      <View style={styles.chipWrap}>
        {items.map(item => {
          const active = selected.includes(item.id);
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => onToggle(item.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.secondaryBackgroundDefaultColor,
                  borderColor: active ? theme.primaryColour : theme.borderSubtle01Color,
                },
              ]}>
              <CustomText variant="XSmall" color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {item.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  if (!canManageView) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar
          title={viewId ? 'Edit View' : 'Create View'}
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="No permission"
          description="You do not have permission to create or edit views in this project."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title={viewId ? 'Edit View' : 'Create View'}
        onLeftPress={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <FormInput
            control={control}
            name="name"
            label="View Name"
            required
            placeholder="e.g., High Priority Bugs"
          />

          <FormInput
            control={control}
            name="description"
            label="Description"
            placeholder="Describe this view..."
            multiline
            numberOfLines={3}
          />

          {renderChipGroup(
            'Priority',
            PRIORITIES.map(p => ({ id: p, label: p.toUpperCase() })),
            selectedPriorities,
            id => toggleItem(selectedPriorities, setSelectedPriorities, id),
          )}

          {states.length > 0
            ? renderChipGroup(
                'State',
                states.map(s => ({ id: s.id, label: s.name })),
                selectedStates,
                id => toggleItem(selectedStates, setSelectedStates, id),
              )
            : null}

          {labels.length > 0
            ? renderChipGroup(
                'Labels',
                labels.map(l => ({ id: l.id, label: l.name })),
                selectedLabels,
                id => toggleItem(selectedLabels, setSelectedLabels, id),
              )
            : null}

          {members.length > 0
            ? renderChipGroup(
                'Assignees',
                members.map(m => ({
                  id: String(m.member?.id || m.id || ''),
                  label:
                    m.member?.display_name ||
                    `${m.member?.first_name || ''} ${m.member?.last_name || ''}`.trim() ||
                    m.member?.email ||
                    'Member',
                })),
                selectedAssignees,
                id => toggleItem(selectedAssignees, setSelectedAssignees, id),
              )
            : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
          <CustomButton
            text={viewId ? 'Save View' : 'Create View'}
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16 },
  group: { gap: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  footer: { padding: 16, borderTopWidth: 1 },
});
