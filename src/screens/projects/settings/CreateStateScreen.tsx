import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { mutateState } from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  canEditProjectSettings,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createStateSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateState'>;

const STATE_GROUPS = ['backlog', 'unstarted', 'started', 'completed', 'cancelled'];
const STATE_COLORS = [
  '#FF6900',
  '#FCB900',
  '#7BDCB5',
  '#00D084',
  '#8ED1FC',
  '#0693E3',
  '#ABB8C3',
  '#EB144C',
  '#F78DA7',
  '#9900EF',
];

interface StateForm {
  name: string;
  group: string;
  color: string;
  description?: string;
}

export const CreateStateScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId, stateId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canManageStates = canEditProjectSettings(
    resolveRoleLevel(rawRole, role),
    'states',
  );
  const existing = useAppSelector(s => (stateId ? s.projects.statesMap[stateId] : undefined));

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<StateForm>({
    resolver: yupResolver(createStateSchema) as any,
    defaultValues: {
      name: existing?.name || '',
      group: existing?.group || 'backlog',
      color: existing?.color || '#08AB22',
      description: existing?.description || '',
    },
  });

  const onSubmit = async (values: StateForm) => {
    if (!slug || !canManageStates) return;
    const res = await dispatch(
      mutateState({
        slug,
        projectId,
        method: stateId ? CRUD.update : CRUD.create,
        stateId,
        data: {
          name: values.name.trim(),
          group: values.group,
          color: values.color.startsWith('#') ? values.color : `#${values.color}`,
          description: values.description || '',
        },
      }),
    );
    if (mutateState.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: stateId ? 'State updated' : 'State created',
          type: ToastType.success,
        }),
      );
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to save state',
          type: ToastType.failure,
        }),
      );
    }
  };

  if (!canManageStates) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar
          title={stateId ? 'Update State' : 'Create State'}
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to manage states in this project."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title={stateId ? 'Update State' : 'Create State'}
        onLeftPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormInput
          control={control}
          name="name"
          label="Name"
          required
          placeholder="e.g., In Review"
        />

        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Group *
        </CustomText>
        <Controller
          control={control}
          name="group"
          render={({ field: { value, onChange } }) => (
            <View style={styles.chipRow}>
              {STATE_GROUPS.map(g => {
                const active = value === g;
                return (
                  <TouchableOpacity
                    key={g}
                    onPress={() => onChange(g)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? theme.primaryColour
                          : theme.secondaryBackgroundDefaultColor,
                        borderColor: active ? theme.primaryColour : theme.borderSubtle01Color,
                      },
                    ]}>
                    <CustomText variant="Small" color={active ? '#FFFFFF' : theme.primaryTextColor}>
                      {g.charAt(0).toUpperCase() + g.slice(1)}
                    </CustomText>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        />

        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Color *
        </CustomText>
        <Controller
          control={control}
          name="color"
          render={({ field: { value, onChange } }) => (
            <View style={styles.swatchRow}>
              {STATE_COLORS.map(hex => (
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

        <FormInput
          control={control}
          name="description"
          label="Description"
          placeholder="Optional description..."
          multiline
          numberOfLines={3}
        />
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
        <CustomButton
          text={stateId ? 'Update State' : 'Create State'}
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  footer: { padding: 16, borderTopWidth: 1 },
});
