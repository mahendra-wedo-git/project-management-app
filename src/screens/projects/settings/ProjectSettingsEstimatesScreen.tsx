import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { SheetFooterActions } from '../../../components/BottomSheetPrimitives';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useFieldArray, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  fetchProjectDetail,
  mutateEstimate,
  updateProject,
} from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  canViewProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import type { EstimateItem } from '../../../types/models';
import { createEstimateSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';

interface EstimateForm {
  name: string;
  description?: string;
  points: { value: string }[];
}

export const ProjectSettingsEstimatesPanel: React.FC<{ projectId: string }> = ({ projectId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const estimates = useAppSelector(s => s.projects.estimates);
  const project = useAppSelector(s =>
    s.projects.currentProject?.id === projectId
      ? s.projects.currentProject
      : s.projects.projects.find(p => p.id === projectId) || s.projects.currentProject,
  );
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const canView = canViewProjectSettings(effectiveProjectRole, 'estimates');
  const isAdmin = canEditProjectSettings(effectiveProjectRole, 'estimates');

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<EstimateItem | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<EstimateForm>({
    resolver: yupResolver(createEstimateSchema) as any,
    defaultValues: {
      name: '',
      description: '',
      points: [
        { value: '0' },
        { value: '1' },
        { value: '2' },
        { value: '3' },
        { value: '5' },
        { value: '8' },
      ],
    },
  });

  const { fields } = useFieldArray({ control, name: 'points' });

  const openModal = (item?: EstimateItem) => {
    if (!isAdmin) return;
    if (item) {
      setEditing(item);
      const pts = (item.points || []).slice(0, 6).map(p => ({ value: String(p.value) }));
      while (pts.length < 6) pts.push({ value: '' });
      reset({ name: item.name, description: item.description || '', points: pts });
    } else {
      setEditing(null);
      reset({
        name: '',
        description: '',
        points: [
          { value: '0' },
          { value: '1' },
          { value: '2' },
          { value: '3' },
          { value: '5' },
          { value: '8' },
        ],
      });
    }
    setModalVisible(true);
  };

  const onSave = async (values: EstimateForm) => {
    if (!slug) return;
    const estimatePoints = values.points
      .filter(p => p.value.trim().length > 0)
      .map((p, idx) => ({ key: idx, value: p.value.trim() }));

    const res = await dispatch(
      mutateEstimate({
        slug,
        projectId,
        method: editing ? CRUD.update : CRUD.create,
        estimateId: editing?.id,
        data: {
          estimate: {
            name: values.name.trim(),
            description: values.description || '',
          },
          estimate_points: estimatePoints,
        },
      }),
    );

    if (mutateEstimate.fulfilled.match(res)) {
      setModalVisible(false);
      dispatch(
        showToast({
          message: editing ? 'Estimate updated' : 'Estimate created',
          type: ToastType.success,
        }),
      );
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to save estimate',
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleToggleActive = async (estimateId: string | null) => {
    if (!slug || !isAdmin) return;
    const res = await dispatch(
      updateProject({ slug, projectId, data: { estimate: estimateId } }),
    );
    if (updateProject.fulfilled.match(res)) {
      dispatch(fetchProjectDetail({ slug, projectId }));
      dispatch(
        showToast({
          message: estimateId ? 'Estimate enabled' : 'Estimate disabled',
          type: ToastType.success,
        }),
      );
    }
  };

  const handleDelete = (item: EstimateItem) => {
    Alert.alert('Delete Estimate', `Delete "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(
            mutateEstimate({ slug, projectId, method: CRUD.delete, estimateId: item.id }),
          );
        },
      },
    ]);
  };

  if (!canView) {
    return (
      <EmptyState
        title="Not authorized"
        description="You do not have permission to manage estimates for this project."
      />
    );
  }

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content}>
        {project?.estimate && isAdmin ? (
          <View style={styles.topAction}>
            <CustomButton
              text="Disable Estimate"
              filled={false}
              onPress={() => handleToggleActive(null)}
            />
          </View>
        ) : null}

        {estimates.length === 0 ? (
          <EmptyState
            title="No estimates yet"
            description="Create a custom estimate scale to size issues consistently."
            actionLabel={isAdmin ? 'Create Estimate' : undefined}
            onActionPress={isAdmin ? () => openModal() : undefined}
          />
        ) : (
          estimates.map(est => {
            const active = project?.estimate === est.id;
            const pointsSummary = (est.points || []).map(p => p.value).join(', ');
            return (
              <View
                key={est.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: active ? theme.primaryColour : theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.cardHeader}>
                  <CustomText variant="H6" weight="Semibold" style={styles.title}>
                    {est.name}
                  </CustomText>
                  {isAdmin ? (
                    <View style={styles.actions}>
                      <TouchableOpacity
                        onPress={() => handleToggleActive(active ? null : est.id)}
                        style={[
                          styles.useBtn,
                          {
                            backgroundColor: active
                              ? theme.primaryColour
                              : theme.primaryBackgroundDefaultColor,
                            borderColor: active
                              ? theme.primaryColour
                              : theme.borderSubtle01Color,
                          },
                        ]}>
                        {active ? <Check size={13} color="#FFFFFF" /> : null}
                        <CustomText
                          variant="XSmall"
                          color={active ? '#FFFFFF' : theme.primaryTextColor}>
                          {active ? 'Active' : 'Use'}
                        </CustomText>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => openModal(est)} style={styles.iconBtn}>
                        <Pencil size={15} color={theme.placeholderTextColor} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDelete(est)} style={styles.iconBtn}>
                        <Trash2 size={15} color={theme.textErrorColor} />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {est.description ? (
                  <CustomText variant="Small" color={theme.secondaryTextColor}>
                    {est.description}
                  </CustomText>
                ) : null}

                <CustomText variant="Small" color={theme.placeholderTextColor}>
                  Points: {pointsSummary}
                </CustomText>
              </View>
            );
          })
        )}
      </ScrollView>

      {isAdmin ? (
        <TouchableOpacity
          onPress={() => openModal()}
          style={[styles.fab, { backgroundColor: theme.primaryColour }]}>
          <Plus size={22} color="#FFFFFF" />
        </TouchableOpacity>
      ) : null}

      <AppBottomSheet
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title={editing ? 'Edit Estimate' : 'Create Estimate'}
        snapPoints={['82%']}
        footer={
          <SheetFooterActions
            secondaryLabel="Cancel"
            onSecondaryPress={() => setModalVisible(false)}
            primaryLabel={editing ? 'Update' : 'Create'}
            primaryLoading={isSubmitting}
            onPrimaryPress={handleSubmit(onSave)}
          />
        }>
        <View style={styles.modalForm}>
          <FormInput
            control={control}
            name="name"
            label="Name"
            required
            placeholder="e.g., Fibonacci Points"
          />
          <FormInput
            control={control}
            name="description"
            label="Description"
            placeholder="Optional description..."
          />
          <CustomText
            variant="Small"
            weight="Semibold"
            color={theme.secondaryTextColor}>
            Estimate Points (1-6)
          </CustomText>
          <View style={styles.pointsGrid}>
            {fields.map((field, index) => (
              <View key={field.id} style={styles.pointCell}>
                <FormInput
                  control={control}
                  name={`points.${index}.value`}
                  label={`Point ${index + 1}`}
                  placeholder={`${index + 1}`}
                />
              </View>
            ))}
          </View>
        </View>
      </AppBottomSheet>
    </View>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsEstimates'>;

export const ProjectSettingsEstimatesScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Estimates" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsEstimatesPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 90 },
  topAction: { alignItems: 'flex-end' },
  card: { padding: 14, borderRadius: 10, borderWidth: 1, gap: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  useBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  iconBtn: { padding: 4 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '85%',
  },
  modalForm: { gap: 10 },
  pointsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pointCell: { width: '48%' },
  modalButtons: { flexDirection: 'row', gap: 10 },
  modalBtn: { flex: 1 },
});
