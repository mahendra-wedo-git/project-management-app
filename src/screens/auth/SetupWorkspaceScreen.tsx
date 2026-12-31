import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateProfile } from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import {
  checkWorkspaceSlug,
  createWorkspace,
} from '../../store/slices/workspaceSlice';
import { StateEnum, ToastType } from '../../types/enums';
import { canCreateWorkspace, resolveRoleLevel } from '../../utils/permissions';
import { trackEvent } from '../../utils/telemetry';
import { setupWorkspaceSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SetupWorkspace'>;

const COMPANY_SIZES = [
  'Just myself',
  '2-10',
  '11-50',
  '51-200',
  '201-500',
  '500+',
];

interface FormValues {
  name: string;
  slug: string;
  organizationSize: string;
}

export const SetupWorkspaceScreen: React.FC<{ fromHomeScreen?: boolean }> = ({
  fromHomeScreen = false,
}) => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const webUrl = useAppSelector(s => s.config.data.webUrl);
  const workspacesCount = useAppSelector(s => s.workspace.workspaces.length);
  const workspaceRole = useAppSelector(s => s.workspace.role);
  const workspaceRawRole = useAppSelector(s => s.workspace.rawRole);
  const allowedToCreateWorkspace = canCreateWorkspace(
    resolveRoleLevel(workspaceRawRole, workspaceRole),
    workspacesCount,
  );
  const checkSlugState = useAppSelector(s => s.workspace.checkSlugState);
  const actionState = useAppSelector(s => s.workspace.actionState);
  const [sizeSheetOpen, setSizeSheetOpen] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(setupWorkspaceSchema as any),
    defaultValues: { name: '', slug: '', organizationSize: '' },
  });

  const nameVal = watch('name');
  const orgSize = watch('organizationSize');

  const onSubmit = async (values: FormValues) => {
    if (!allowedToCreateWorkspace) return;
    const slugRes = await dispatch(checkWorkspaceSlug(values.slug.trim()));
    if (checkWorkspaceSlug.fulfilled.match(slugRes) && !slugRes.payload) {
      dispatch(
        showToast({
          message: 'Workspace url is already taken',
          type: ToastType.default,
        }),
      );
      return;
    }

    const createRes = await dispatch(
      createWorkspace({
        name: values.name.trim(),
        slug: values.slug.trim(),
        organization_size: values.organizationSize,
        webUrl,
      }),
    );

    if (createWorkspace.fulfilled.match(createRes)) {
      trackEvent('CREATE_WORKSPACE', {
        WORKSPACE_ID: createRes.payload.id,
        WORKSPACE_NAME: createRes.payload.name,
        WORKSPACE_SLUG: createRes.payload.slug,
      });

      if (!fromHomeScreen) {
        await dispatch(
          updateProfile({
            onboarding_step: {
              workspace_join: false,
              profile_complete: true,
              workspace_create: true,
              workspace_invite: false,
            },
          }),
        );
        navigation.reset({ index: 0, routes: [{ name: 'InviteCoWorkers' }] });
      } else {
        navigation.goBack();
      }
    } else {
      dispatch(
        showToast({
          message: String(createRes.payload ?? 'Failed to create workspace'),
          type: ToastType.failure,
        }),
      );
    }
  };

  if (!allowedToCreateWorkspace) {
    return (
      <SafeAreaView
        style={[
          styles.root,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <View style={styles.restrictedHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Back">
            <ArrowLeft size={22} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>
        <EmptyState
          title="Access restricted"
          description="Only workspace Admins can create a new workspace."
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
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <SvgAssets.logo width={36} height={36} />
        <CustomText
          variant="H4"
          weight="Semibold"
          color={theme.primaryTextColor}
          style={styles.title}>
          Create Workspace
        </CustomText>

        <FormInput
          control={control}
          name="name"
          label="Workspace name"
          required
          placeholder="Acme Inc"
          onEndEditing={() => {
            const currentSlug = watch('slug');
            if (!currentSlug && nameVal) {
              setValue(
                'slug',
                nameVal.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
                { shouldValidate: true },
              );
            }
          }}
        />

        <FormInput
          control={control}
          name="slug"
          label="Workspace URL"
          required
          autoCapitalize="none"
          placeholder="acme-inc"
          rightElement={
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              {webUrl.replace(/^https?:\/\//, '')}
            </CustomText>
          }
        />

        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <CustomText variant="Small" weight="Medium" color={theme.tertiaryTextColor}>
              How large is your company
            </CustomText>
            <CustomText variant="Small" weight="Medium" color={theme.textErrorColor}>
              {' *'}
            </CustomText>
          </View>
          <TouchableOpacity
            onPress={() => setSizeSheetOpen(true)}
            style={[
              styles.selector,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              color={
                orgSize ? theme.primaryTextColor : theme.placeholderTextColor
              }>
              {orgSize || 'Select Company Size'}
            </CustomText>
            <ChevronDown size={20} color={theme.primaryTextColor} />
          </TouchableOpacity>
          {errors.organizationSize?.message ? (
            <CustomText variant="XSmall" color={theme.textErrorColor}>
              {errors.organizationSize.message}
            </CustomText>
          ) : null}
        </View>

        <CustomButton
          text="Create Workspace"
          loading={
            checkSlugState === StateEnum.loading ||
            actionState === StateEnum.loading
          }
          onPress={handleSubmit(onSubmit)}
          style={styles.createBtn}
        />

        <View style={styles.spacer} />

        {!fromHomeScreen ? (
          <>
            <TouchableOpacity
              style={styles.linkBtn}
              onPress={() =>
                navigation.navigate('JoinWorkspaces', { fromOnboard: true })
              }>
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.primaryColour}>
                Have an invite? Join a workspace
              </CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
                }
              }}>
              <ArrowLeft size={18} color={theme.placeholderTextColor} />
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.placeholderTextColor}
                style={styles.backText}>
                Go back
              </CustomText>
            </TouchableOpacity>
          </>
        ) : null}
      </ScrollView>

      <AppBottomSheet
        visible={sizeSheetOpen}
        onClose={() => setSizeSheetOpen(false)}
        title="Company Size"
        snapPoints={['50%']}>
        {COMPANY_SIZES.map(size => {
          const active = orgSize === size;
          return (
            <TouchableOpacity
              key={size}
              onPress={() => {
                setValue('organizationSize', size, { shouldValidate: true });
                setSizeSheetOpen(false);
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderDisabledColor },
              ]}>
              <CustomText variant="Medium" color={theme.primaryTextColor}>
                {size}
              </CustomText>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  restrictedHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },
  title: { marginTop: 28, marginBottom: 24 },
  fieldGroup: { marginBottom: 18 },
  labelRow: { flexDirection: 'row', marginBottom: 6 },
  selector: {
    height: 50,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  createBtn: { marginTop: 8 },
  spacer: { flex: 1, minHeight: 28 },
  linkBtn: { alignItems: 'center', paddingVertical: 10 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  backText: { marginLeft: 6 },
  sheetRow: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
});
