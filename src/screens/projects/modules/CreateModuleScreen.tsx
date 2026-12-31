import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown } from 'lucide-react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  MODULE_STATUSES,
  mutateModule,
} from '../../../store/slices/modulesSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createModuleSchema } from '../../../validation/schemas';
import type { RootStackParamList } from '../../../navigation/types';

type Route = RouteProp<RootStackParamList, 'CreateModule'>;

interface FormValues {
  name: string;
  description?: string;
  status: string;
  startDate?: string | null;
  targetDate?: string | null;
}

export const CreateModuleScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<Route>();
  const { projectId, moduleId } = route.params;
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canManageModule = canCreateProjectEntity(
    resolveRoleLevel(rawRole, role),
    'module',
  );
  const existing = useAppSelector(s =>
    s.modules.modules.concat(s.modules.favoriteModules).find(m => m.id === moduleId),
  );

  const [statusSheetOpen, setStatusSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { control, handleSubmit, setValue, watch } = useForm<FormValues>({
    resolver: yupResolver(createModuleSchema as any),
    defaultValues: {
      name: existing?.name ?? '',
      description: existing?.description ?? '',
      status: existing?.status ?? 'backlog',
      startDate: existing?.start_date ?? '',
      targetDate: existing?.target_date ?? '',
    },
  });

  const currentStatus = watch('status');
  const statusLabel =
    MODULE_STATUSES.find(s => s.value === currentStatus)?.name ?? currentStatus;

  const onSubmit = async (values: FormValues) => {
    if (!slug || !canManageModule) return;
    setSubmitting(true);
    try {
      const res = await dispatch(
        mutateModule({
          slug,
          projectId,
          method: moduleId ? CRUD.update : CRUD.create,
          moduleId,
          data: {
            name: values.name.trim(),
            description: values.description?.trim() ?? '',
            status: values.status,
            start_date: values.startDate?.trim() || null,
            target_date: values.targetDate?.trim() || null,
          },
        }),
      );
      if (mutateModule.fulfilled.match(res)) {
        dispatch(
          showToast({
            message: moduleId ? 'Module updated' : 'Module created',
            type: ToastType.success,
          }),
        );
        navigation.goBack();
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Failed to save module'),
            type: ToastType.failure,
          }),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!canManageModule) {
    return (
      <SafeAreaView
        style={[
          styles.root,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <CustomAppBar
          title={moduleId ? 'Edit Module' : 'Create Module'}
          leftIcon="close"
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="No permission"
          description="You do not have permission to create or edit modules in this project."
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
        title={moduleId ? 'Edit Module' : 'Create Module'}
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <FormInput
          control={control}
          name="name"
          label="Module Name"
          required
          placeholder="Authentication v2"
        />
        <FormInput
          control={control}
          name="description"
          label="Description"
          multiline
          placeholder="Describe module..."
        />

        <CustomText
          variant="Small"
          weight="Medium"
          color={theme.tertiaryTextColor}
          style={styles.mb6}>
          Status
        </CustomText>
        <TouchableOpacity
          onPress={() => setStatusSheetOpen(true)}
          style={[
            styles.selector,
            { borderColor: theme.borderSubtle01Color },
          ]}>
          <CustomText variant="Small">{statusLabel}</CustomText>
          <ChevronDown size={18} color={theme.primaryTextColor} />
        </TouchableOpacity>

        <FormInput
          control={control}
          name="startDate"
          label="Start Date (YYYY-MM-DD)"
          placeholder="2026-12-16"
        />
        <FormInput
          control={control}
          name="targetDate"
          label="Target Date (YYYY-MM-DD)"
          placeholder="2026-12-31"
        />

        <CustomButton
          text={moduleId ? 'Save Changes' : 'Create Module'}
          loading={submitting}
          onPress={handleSubmit(onSubmit)}
          style={styles.btn}
        />
      </ScrollView>

      <AppBottomSheet
        visible={statusSheetOpen}
        onClose={() => setStatusSheetOpen(false)}
        title="Module Status"
        snapPoints={['45%']}>
        {MODULE_STATUSES.map(st => (
          <TouchableOpacity
            key={st.value}
            onPress={() => {
              setValue('status', st.value);
              setStatusSheetOpen(false);
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderDisabledColor },
            ]}>
            <View style={styles.rowStart}>
              <View style={[styles.dot, { backgroundColor: st.color }]} />
              <CustomText variant="Small" style={styles.ml8}>
                {st.name}
              </CustomText>
            </View>
            {currentStatus === st.value ? (
              <Check size={18} color={theme.primaryColour} />
            ) : null}
          </TouchableOpacity>
        ))}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  mb6: { marginBottom: 6 },
  selector: {
    height: 48,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  btn: { marginTop: 12 },
  sheetRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  rowStart: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  ml8: { marginLeft: 8 },
});
