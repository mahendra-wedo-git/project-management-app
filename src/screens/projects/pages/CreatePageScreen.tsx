import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import { createPage } from '../../../store/slices/pagesSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { ToastType } from '../../../types/enums';
import {
  canCreateProjectEntity,
  resolveRoleLevel,
} from '../../../utils/permissions';
import { createPageSchema } from '../../../validation/schemas';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { FormInput } from '../../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'CreatePage'>;

interface CreatePageForm {
  name: string;
  access?: number;
}

export const CreatePageScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const canManagePage = canCreateProjectEntity(
    resolveRoleLevel(rawRole, role),
    'page',
  );

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<CreatePageForm>({
    resolver: yupResolver(createPageSchema) as any,
    defaultValues: {
      name: '',
      access: 0,
    },
  });

  const onSubmit = async (values: CreatePageForm) => {
    if (!slug || !canManagePage) return;
    const res = await dispatch(
      createPage({
        slug,
        projectId,
        name: values.name.trim(),
        access: values.access ?? 0,
      }),
    );
    if (createPage.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Page created', type: ToastType.success }));
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to create page',
          type: ToastType.failure,
        }),
      );
    }
  };

  if (!canManagePage) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar title="Create Page" onLeftPress={() => navigation.goBack()} />
        <EmptyState
          title="No permission"
          description="You do not have permission to create pages in this project."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Create Page" onLeftPress={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <FormInput
            control={control}
            name="name"
            label="Page Title"
            required
            placeholder="e.g., Architecture Notes"
          />

          <Controller
            control={control}
            name="access"
            render={({ field: { value, onChange } }) => (
              <View
                style={[
                  styles.switchRow,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.switchInfo}>
                  <CustomText variant="Medium" weight="Medium">
                    Private Page
                  </CustomText>
                  <CustomText variant="Small" color={theme.placeholderTextColor}>
                    Only you can view and edit this page when enabled
                  </CustomText>
                </View>
                <Switch
                  value={value === 1}
                  onValueChange={v => onChange(v ? 1 : 0)}
                  trackColor={{ false: theme.borderSubtle01Color, true: theme.primaryColour }}
                />
              </View>
            )}
          />
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
          <CustomButton
            text="Create Page"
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
  },
  switchInfo: { flex: 1, gap: 4 },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
});
