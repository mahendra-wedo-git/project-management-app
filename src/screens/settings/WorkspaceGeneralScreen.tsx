import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown } from 'lucide-react-native';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  deleteWorkspace,
  fetchWorkspaces,
  leaveWorkspace,
  updateWorkspace,
} from '../../store/slices/workspaceSlice';
import { Role, ToastType } from '../../types/enums';
import { workspaceGeneralSchema } from '../../validation/schemas';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceGeneral'>;

const COMPANY_SIZES = ['5', '10', '25', '50', '100', '250', '500', '1000+'];

interface WorkspaceForm {
  name: string;
  organizationSize: string;
}

export const WorkspaceGeneralScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const workspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const role = useAppSelector(s => s.workspace.role);
  const webUrl = useAppSelector(s => s.config.data.webUrl || 'https://app.plane.so');
  const isAdmin = role === Role.admin;

  const [sizeModal, setSizeModal] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<WorkspaceForm>({
    resolver: yupResolver(workspaceGeneralSchema) as any,
    defaultValues: {
      name: workspace.name || '',
      organizationSize: workspace.organization_size || '5',
    },
  });

  useEffect(() => {
    reset({
      name: workspace.name || '',
      organizationSize: workspace.organization_size || '5',
    });
  }, [workspace.name, workspace.organization_size, reset]);

  const onSubmit = async (values: WorkspaceForm) => {
    if (!workspace.slug || !isAdmin) return;
    const res = await dispatch(
      updateWorkspace({
        slug: workspace.slug,
        webUrl,
        data: {
          name: values.name.trim(),
          organization_size: values.organizationSize,
        },
      }),
    );
    if (updateWorkspace.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Workspace updated', type: ToastType.success }));
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Update failed',
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleLeave = () => {
    Alert.alert('Leave Workspace', `Leave "${workspace.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          const res = await dispatch(leaveWorkspace(workspace.slug));
          if (leaveWorkspace.fulfilled.match(res)) {
            await dispatch(fetchWorkspaces({ webUrl }));
            navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });
          }
        },
      },
    ]);
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Workspace',
      `Permanently delete "${workspace.name}" and all its projects? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await dispatch(deleteWorkspace(workspace.slug));
            if (deleteWorkspace.fulfilled.match(res)) {
              await dispatch(fetchWorkspaces({ webUrl }));
              navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Workspace General" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.urlCard,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            Workspace URL
          </CustomText>
          <CustomText variant="Medium" weight="Medium">
            {workspace.url || `${webUrl}/${workspace.slug}`}
          </CustomText>
        </View>

        <FormInput
          control={control}
          name="name"
          label="Workspace Name"
          required
          editable={isAdmin}
        />

        <Controller
          control={control}
          name="organizationSize"
          render={({ field: { value, onChange } }) => (
            <>
              <CustomText variant="Small" color={theme.secondaryTextColor}>
                Company Size *
              </CustomText>
              <TouchableOpacity
                disabled={!isAdmin}
                onPress={() => setSizeModal(true)}
                style={[
                  styles.selector,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText variant="Medium">{value} people</CustomText>
                <ChevronDown size={18} color={theme.placeholderTextColor} />
              </TouchableOpacity>

              <Modal
                visible={sizeModal}
                transparent
                animationType="slide"
                onRequestClose={() => setSizeModal(false)}>
                <View style={styles.overlay}>
                  <View
                    style={[
                      styles.sheet,
                      { backgroundColor: theme.primaryBackgroundDefaultColor },
                    ]}>
                    <CustomText variant="H6" weight="Semibold">
                      Company Size
                    </CustomText>
                    {COMPANY_SIZES.map(sz => (
                      <TouchableOpacity
                        key={sz}
                        onPress={() => {
                          onChange(sz);
                          setSizeModal(false);
                        }}
                        style={[
                          styles.optionRow,
                          { borderBottomColor: theme.borderSubtle01Color },
                        ]}>
                        <CustomText variant="Medium" style={styles.optionLabel}>
                          {sz} people
                        </CustomText>
                        {value === sz ? <Check size={18} color={theme.primaryColour} /> : null}
                      </TouchableOpacity>
                    ))}
                    <CustomButton
                      text="Close"
                      filled={false}
                      onPress={() => setSizeModal(false)}
                    />
                  </View>
                </View>
              </Modal>
            </>
          )}
        />

        {isAdmin ? (
          <CustomButton
            text="Update Workspace"
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
          />
        ) : null}

        <View style={[styles.dangerSection, { borderTopColor: theme.borderSubtle01Color }]}>
          <CustomButton
            text="Leave Workspace"
            filled={false}
            borderColor="#EF4444"
            textColor="#EF4444"
            onPress={handleLeave}
          />
          {isAdmin ? (
            <CustomButton
              text="Delete Workspace"
              color="#EF4444"
              textColor="#FFFFFF"
              onPress={handleDelete}
            />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  urlCard: { padding: 12, borderRadius: 8, borderWidth: 1, gap: 4 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 8,
    borderWidth: 1,
  },
  dangerSection: { marginTop: 10, paddingTop: 16, borderTopWidth: 1, gap: 10 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 8 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLabel: { flex: 1 },
});
