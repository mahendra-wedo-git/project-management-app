import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { checkCycleDates, mutateCycle } from '../../../store/slices/cyclesSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createCycleSchema } from '../../../validation/schemas';
import type { RootStackParamList } from '../../../navigation/types';

type Route = RouteProp<RootStackParamList, 'CreateCycle'>;

interface FormValues {
  name: string;
  description?: string;
  startDate?: string | null;
  endDate?: string | null;
}

export const CreateCycleScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const { projectId, cycleId } = route.params;
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canManageCycle = canCreateProjectEntity(
    resolveRoleLevel(rawRole, role),
    'cycle',
  );
  const existing = useAppSelector(s =>
    s.cycles.allCycles.concat(s.cycles.favoriteCycles).find(c => c.id === cycleId),
  );
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(createCycleSchema as any),
    defaultValues: {
      name: existing?.name ?? '',
      description: existing?.description ?? '',
      startDate: existing?.start_date ?? '',
      endDate: existing?.end_date ?? '',
    },
  });

  const onSubmit = async (values: FormValues) => {
    if (!slug || !canManageCycle) return;
    setSubmitting(true);
    try {
      const start = values.startDate?.trim() || null;
      const end = values.endDate?.trim() || null;

      if (start && end && !cycleId) {
        const checkRes = await dispatch(
          checkCycleDates({
            slug,
            projectId,
            start_date: start,
            end_date: end,
          }),
        );
        if (checkCycleDates.fulfilled.match(checkRes) && !checkRes.payload) {
          dispatch(
            showToast({
              message: 'Cycle dates overlap with an existing cycle.',
              type: ToastType.warning,
            }),
          );
          return;
        }
      }

      const res = await dispatch(
        mutateCycle({
          slug,
          projectId,
          method: cycleId ? CRUD.update : CRUD.create,
          cycleId,
          data: {
            name: values.name.trim(),
            description: values.description?.trim() ?? '',
            start_date: start,
            end_date: end,
          },
        }),
      );

      if (mutateCycle.fulfilled.match(res)) {
        dispatch(
          showToast({
            message: cycleId ? 'Cycle updated' : 'Cycle created',
            type: ToastType.success,
          }),
        );
        navigation.goBack();
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Failed to save cycle'),
            type: ToastType.failure,
          }),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!canManageCycle) {
    return (
      <SafeAreaView
        style={[
          styles.root,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <CustomAppBar
          title={cycleId ? 'Edit Cycle' : 'Create Cycle'}
          leftIcon="close"
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="No permission"
          description="You do not have permission to create or edit cycles in this project."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title={cycleId ? 'Edit Cycle' : 'Create Cycle'}
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <FormInput
          control={control}
          name="name"
          label="Cycle Name"
          required
          placeholder="Sprint 12"
        />
        <FormInput
          control={control}
          name="description"
          label="Description"
          multiline
          placeholder="Cycle goals..."
        />
        <FormInput
          control={control}
          name="startDate"
          label="Start Date (YYYY-MM-DD)"
          placeholder="2026-12-16"
        />
        <FormInput
          control={control}
          name="endDate"
          label="End Date (YYYY-MM-DD)"
          placeholder="2026-12-30"
        />
        <CustomButton
          text={cycleId ? 'Save Changes' : 'Create Cycle'}
          loading={submitting}
          onPress={handleSubmit(onSubmit)}
          style={styles.btn}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  btn: { marginTop: 12 },
});
