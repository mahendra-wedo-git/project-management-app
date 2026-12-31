import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { mutateLabel } from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createLabelSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateLabel'>;

const LABEL_COLORS = [
  '#3B82F6',
  '#EF4444',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#F97316',
  '#6366F1',
  '#14B8A6',
];

interface LabelForm {
  name: string;
  color: string;
}

export const CreateLabelScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId, labelId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canManageLabels = canEditProjectSettings(
    resolveRoleLevel(rawRole, role),
    'labels',
  );
  const existing = useAppSelector(s => s.projects.labels.find(l => l.id === labelId));

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LabelForm>({
    resolver: yupResolver(createLabelSchema) as any,
    defaultValues: {
      name: existing?.name || '',
      color: existing?.color || LABEL_COLORS[0],
    },
  });

  const onSubmit = async (values: LabelForm) => {
    if (!slug || !canManageLabels) return;
    const res = await dispatch(
      mutateLabel({
        slug,
        projectId,
        method: labelId ? CRUD.update : CRUD.create,
        labelId,
        data: {
          name: values.name.trim(),
          color: values.color.startsWith('#') ? values.color : `#${values.color}`,
        },
      }),
    );
    if (mutateLabel.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: labelId ? 'Label updated' : 'Label created',
          type: ToastType.success,
        }),
      );
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to save label',
          type: ToastType.failure,
        }),
      );
    }
  };

  if (!canManageLabels) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar
          title={labelId ? 'Update Label' : 'Create Label'}
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to manage labels in this project."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title={labelId ? 'Update Label' : 'Create Label'}
        onLeftPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormInput
          control={control}
          name="name"
          label="Label Name"
          required
          placeholder="e.g., Bug, Enhancement"
        />

        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Color *
        </CustomText>
        <Controller
          control={control}
          name="color"
          render={({ field: { value, onChange } }) => (
            <View style={styles.swatchRow}>
              {LABEL_COLORS.map(hex => (
                <TouchableOpacity
                  key={hex}
                  onPress={() => onChange(hex)}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: hex,
                      borderWidth: value.toUpperCase() === hex.toUpperCase() ? 3 : 0,
                      borderColor: theme.primaryTextColor,
                    },
                  ]}
                />
              ))}
            </View>
          )}
        />
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
        <CustomButton
          text={labelId ? 'Update Label' : 'Create Label'}
          loading={isSubmitting}
          onPress={handleSubmit(onSubmit)}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  footer: { padding: 16, borderTopWidth: 1 },
});
