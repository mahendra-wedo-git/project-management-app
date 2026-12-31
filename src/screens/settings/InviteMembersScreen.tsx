import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  fetchPendingInvites,
  inviteToWorkspace,
} from '../../store/slices/workspaceSlice';
import { ToastType } from '../../types/enums';
import {
  WORKSPACE_ROLE_LEVELS,
  WORKSPACE_ROLE_OPTIONS,
} from '../../utils/issueNormalizer';
import {
  canEditWorkspaceSettings,
  resolveRoleLevel,
} from '../../utils/permissions';
import { inviteMembersSchema } from '../../validation/schemas';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'InviteMembers'>;

interface InviteForm {
  emails: string;
  role: number;
}

export const InviteMembersScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const role = useAppSelector(s => s.workspace.role);
  const rawRole = useAppSelector(s => s.workspace.rawRole);
  const canInviteMembers = canEditWorkspaceSettings(
    resolveRoleLevel(rawRole, role),
    'members',
  );
  const availableRoles =
    rawRole > 0
      ? WORKSPACE_ROLE_OPTIONS.filter(opt => opt.value <= rawRole)
      : WORKSPACE_ROLE_OPTIONS;

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<InviteForm>({
    resolver: yupResolver(inviteMembersSchema) as any,
    defaultValues: { emails: '', role: WORKSPACE_ROLE_LEVELS.EMPLOYEE },
  });

  const onSubmit = async (values: InviteForm) => {
    if (!slug || !canInviteMembers) return;
    const emailList = values.emails
      .split(/[\s,;]+/)
      .map(e => e.trim())
      .filter(Boolean);
    if (emailList.length === 0) {
      dispatch(showToast({ message: 'Enter at least one valid email', type: ToastType.warning }));
      return;
    }

    const res = await dispatch(
      inviteToWorkspace({
        slug,
        emails: emailList.map(email => ({
          email,
          role: values.role,
          department: null,
          is_client: false,
        })),
      }),
    );
    if (inviteToWorkspace.fulfilled.match(res)) {
      dispatch(fetchPendingInvites(slug));
      dispatch(showToast({ message: 'Invitations sent!', type: ToastType.success }));
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to send invites',
          type: ToastType.failure,
        }),
      );
    }
  };

  if (!canInviteMembers) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar title="Invite Members" onLeftPress={() => navigation.goBack()} />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to invite workspace members."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Invite Members" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormInput
          control={control}
          name="emails"
          label="Email Addresses"
          required
          placeholder="alex@company.com, sam@company.com"
          multiline
          numberOfLines={3}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Role *
        </CustomText>
        <Controller
          control={control}
          name="role"
          render={({ field: { value, onChange } }) => (
            <View style={styles.roleRow}>
              {availableRoles.map(opt => {
                const selected = value === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => onChange(opt.value)}
                    style={[
                      styles.roleChip,
                      {
                        backgroundColor: selected
                          ? theme.primaryColour
                          : theme.secondaryBackgroundDefaultColor,
                        borderColor: selected ? theme.primaryColour : theme.borderSubtle01Color,
                      },
                    ]}>
                    <CustomText variant="Small" color={selected ? '#FFFFFF' : theme.primaryTextColor}>
                      {opt.label}
                    </CustomText>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        />
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
        <CustomButton
          text="Send Invitations"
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
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1 },
  footer: { padding: 16, borderTopWidth: 1 },
});
