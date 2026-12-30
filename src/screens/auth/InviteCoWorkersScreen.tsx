import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronDown, Plus, Trash2 } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { resolveAppDependencies } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateIsOnboarded, updateProfile } from '../../store/slices/profileSlice';
import { inviteToWorkspace } from '../../store/slices/workspaceSlice';
import { store } from '../../store/store';
import { Role } from '../../types/enums';
import { toRoleCode } from '../../utils/issueNormalizer';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'InviteCoWorkers'>;

const ROLES: Role[] = [Role.admin, Role.member, Role.guest, Role.viewer];

interface InviteRow {
  email: string;
  role: Role;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const InviteCoWorkersScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);

  const [rows, setRows] = useState<InviteRow[]>([{ email: '', role: Role.guest }]);
  const [roleRowIndex, setRoleRowIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validEmails = rows.filter(r => EMAIL_RE.test(r.email.trim()));

  const finishOnboarding = async (sendInvites: boolean) => {
    setSubmitting(true);
    try {
      if (sendInvites && validEmails.length > 0 && selectedWorkspace.slug) {
        await dispatch(
          inviteToWorkspace({
            slug: selectedWorkspace.slug,
            emails: validEmails.map(r => ({
              email: r.email.trim(),
              role: String(toRoleCode(r.role)),
            })),
          }),
        );
      }
      await dispatch(updateIsOnboarded(true));
      await dispatch(
        updateProfile({
          onboarding_step: {
            workspace_join: true,
            profile_complete: true,
            workspace_create: true,
            workspace_invite: true,
          },
        }),
      );
      await resolveAppDependencies(dispatch, store.getState);
      navigation.reset({ index: 0, routes: [{ name: 'HomeTabs' }] });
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
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <SvgAssets.logo width={36} height={36} />
        <CustomText
          variant="H4"
          weight="Semibold"
          color={theme.primaryTextColor}
          style={styles.title}>
          Invite co-workers to team
        </CustomText>

        {rows.map((row, idx) => (
          <View key={idx} style={styles.rowBlock}>
            <View style={styles.emailCol}>
              <CustomText
                variant="Small"
                color={theme.tertiaryTextColor}
                style={styles.mb6}>
                Co-workers Email
              </CustomText>
              <TextInput
                value={row.email}
                onChangeText={txt => {
                  const next = [...rows];
                  next[idx] = { ...next[idx], email: txt };
                  setRows(next);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="colleague@company.com"
                placeholderTextColor={theme.placeholderTextColor}
                style={[
                  styles.input,
                  {
                    color: theme.primaryTextColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}
              />
            </View>

            <View style={styles.roleCol}>
              <CustomText
                variant="Small"
                color={theme.tertiaryTextColor}
                style={styles.mb6}>
                Role
              </CustomText>
              <TouchableOpacity
                onPress={() => setRoleRowIndex(idx)}
                style={[
                  styles.input,
                  styles.roleBtn,
                  { borderColor: theme.borderSubtle01Color },
                ]}>
                <CustomText variant="Small" color={theme.primaryTextColor}>
                  {row.role.charAt(0).toUpperCase() + row.role.slice(1)}
                </CustomText>
                <ChevronDown size={16} color={theme.primaryTextColor} />
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <TouchableOpacity
          onPress={() => setRows([...rows, { email: '', role: Role.guest }])}
          style={styles.addMore}>
          <Plus size={18} color={theme.primaryColour} />
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.primaryColour}
            style={styles.ml6}>
            Add another
          </CustomText>
        </TouchableOpacity>

        <CustomButton
          text="Continue"
          disabled={validEmails.length === 0}
          loading={submitting}
          onPress={() => finishOnboarding(true)}
          style={styles.continueBtn}
        />

        <CustomButton
          text="Skip"
          filled={false}
          removeStroke
          textColor={theme.placeholderTextColor}
          onPress={() => finishOnboarding(false)}
          style={styles.skipBtn}
        />

        <View style={styles.spacer} />

        <TouchableOpacity
          style={styles.backRow}
          onPress={() => navigation.goBack()}>
          <ArrowLeft size={18} color={theme.placeholderTextColor} />
          <CustomText
            variant="Small"
            weight="Semibold"
            color={theme.placeholderTextColor}
            style={styles.ml6}>
            Go back
          </CustomText>
        </TouchableOpacity>
      </ScrollView>

      <AppBottomSheet
        visible={roleRowIndex !== null}
        onClose={() => setRoleRowIndex(null)}
        title="Role"
        snapPoints={['45%']}>
        {ROLES.map(r => (
          <TouchableOpacity
            key={r}
            onPress={() => {
              if (roleRowIndex !== null) {
                const next = [...rows];
                next[roleRowIndex] = { ...next[roleRowIndex], role: r };
                setRows(next);
              }
              setRoleRowIndex(null);
            }}
            style={[
              styles.sheetRow,
              { borderBottomColor: theme.borderDisabledColor },
            ]}>
            <CustomText variant="Medium" color={theme.tertiaryTextColor}>
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </CustomText>
          </TouchableOpacity>
        ))}
        {roleRowIndex !== null && rows.length > 1 ? (
          <TouchableOpacity
            onPress={() => {
              setRows(rows.filter((_, i) => i !== roleRowIndex));
              setRoleRowIndex(null);
            }}
            style={styles.removeRow}>
            <Trash2 size={18} color={theme.textErrorColor} />
            <CustomText
              variant="Medium"
              weight="Medium"
              color={theme.textErrorColor}
              style={styles.ml6}>
              Remove
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 24,
  },
  title: { marginTop: 28, marginBottom: 24 },
  rowBlock: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  emailCol: { flex: 2 },
  roleCol: { flex: 1 },
  mb6: { marginBottom: 6 },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  roleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addMore: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  ml6: { marginLeft: 6 },
  continueBtn: { marginTop: 20 },
  skipBtn: { marginTop: 10 },
  spacer: { flex: 1, minHeight: 24 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  sheetRow: {
    height: 48,
    justifyContent: 'center',
    borderBottomWidth: 1,
  },
  removeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
});
