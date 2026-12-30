import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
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
  uploadWorkspaceLogo,
} from '../../store/slices/workspaceSlice';
import { Role, ToastType } from '../../types/enums';
import { WORKSPACE_ROLE_LEVELS } from '../../utils/issueNormalizer';
import { TIME_ZONES } from '../../utils/timezoneManager';
import { workspaceGeneralSchema } from '../../validation/schemas';
import { BorderRadius, BorderWidth, Spacing } from '../../theme/tokens';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import { PhotoActionSheet } from '../../components/profile/ProfileModals';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceGeneral'>;

interface WorkspaceForm {
  name: string;
  timezone: string;
}

export const WorkspaceGeneralScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const workspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const role = useAppSelector(s => s.workspace.role);
  const rawRole = useAppSelector(s => s.workspace.rawRole);
  const webUrl = useAppSelector(
    s => s.config.data.webUrl || 'https://app.plane.so',
  );

  // Matches timely-fronted: workspace-details.tsx (ADMIN or MANAGER)
  const hasWorkspaceAccess =
    rawRole === WORKSPACE_ROLE_LEVELS.ADMIN ||
    rawRole === WORKSPACE_ROLE_LEVELS.MANAGER ||
    (rawRole === 0 && role === Role.admin);

  const [tzModal, setTzModal] = useState(false);
  const [tzQuery, setTzQuery] = useState('');
  const [logoSheetOpen, setLogoSheetOpen] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const displayHost = useMemo(() => {
    const clean = String(webUrl || '')
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');
    return workspace.slug ? `${clean}/${workspace.slug}` : clean;
  }, [webUrl, workspace.slug]);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting },
  } = useForm<WorkspaceForm>({
    resolver: yupResolver(workspaceGeneralSchema) as any,
    defaultValues: {
      name: workspace.name || '',
      timezone: workspace.timezone || 'UTC',
    },
  });

  useEffect(() => {
    reset({
      name: workspace.name || '',
      timezone: workspace.timezone || 'UTC',
    });
  }, [workspace.name, workspace.timezone, reset]);

  const watchedName = watch('name');
  const hasLogo = Boolean(workspace.logo && workspace.logo.trim() !== '');

  const filteredTimezones = useMemo(() => {
    const q = tzQuery.trim().toLowerCase();
    if (!q) return TIME_ZONES;
    return TIME_ZONES.filter(
      tz =>
        tz.label.toLowerCase().includes(q) ||
        tz.value.toLowerCase().includes(q),
    );
  }, [tzQuery]);

  const getTimezoneLabel = (val: string) => {
    const found = TIME_ZONES.find(tz => tz.value === val);
    return found?.label || val || 'Select timezone';
  };

  const handleUploadLogo = async () => {
    setLogoSheetOpen(false);
    if (!workspace.slug || !workspace.id || !hasWorkspaceAccess) return;
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });
      if (result.didCancel || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];
      setUploadingLogo(true);
      const res = await dispatch(
        uploadWorkspaceLogo({
          slug: workspace.slug,
          workspaceId: workspace.id,
          webUrl,
          file: {
            uri: asset.uri!,
            name: asset.fileName || `workspace-logo-${Date.now()}.jpg`,
            type: asset.type || 'image/jpeg',
          },
        }),
      );
      if (uploadWorkspaceLogo.fulfilled.match(res)) {
        dispatch(
          showToast({
            message: 'Workspace logo updated successfully',
            type: ToastType.success,
          }),
        );
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Failed to upload workspace logo'),
            type: ToastType.failure,
          }),
        );
      }
    } catch {
      dispatch(
        showToast({
          message: 'Failed to pick logo image',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setLogoSheetOpen(false);
    if (!workspace.slug || !hasWorkspaceAccess) return;
    setUploadingLogo(true);
    try {
      const res = await dispatch(
        updateWorkspace({
          slug: workspace.slug,
          webUrl,
          data: { logo_url: '' },
        }),
      );
      if (updateWorkspace.fulfilled.match(res)) {
        dispatch(
          showToast({
            message: 'Workspace logo removed successfully',
            type: ToastType.success,
          }),
        );
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Failed to remove workspace logo'),
            type: ToastType.failure,
          }),
        );
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  const onSubmit = async (values: WorkspaceForm) => {
    if (!workspace.slug || !hasWorkspaceAccess) return;
    const res = await dispatch(
      updateWorkspace({
        slug: workspace.slug,
        webUrl,
        data: {
          name: values.name.trim(),
          timezone: values.timezone || workspace.timezone,
          organization_size: workspace.organization_size,
        },
      }),
    );
    if (updateWorkspace.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: 'Workspace updated successfully',
          type: ToastType.success,
        }),
      );
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Update failed'),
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
          } else {
            dispatch(
              showToast({
                message: String(res.payload ?? 'Failed to leave workspace'),
                type: ToastType.failure,
              }),
            );
          }
        },
      },
    ]);
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete this workspace',
      `Tread carefully here. Permanently delete "${workspace.name}" and all its projects, pages, and data? This cannot be undone.`,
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
            } else {
              dispatch(
                showToast({
                  message: String(res.payload ?? 'Failed to delete workspace'),
                  type: ToastType.failure,
                }),
              );
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="General"
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {/* Workspace Logo & Identity Header (matches timely-fronted) */}
        <View style={styles.identityRow}>
          <TouchableOpacity
            disabled={!hasWorkspaceAccess || uploadingLogo}
            onPress={() => setLogoSheetOpen(true)}
            style={styles.logoWrap}>
            <MemberAvatar
              avatar={workspace.logo}
              name={watchedName || workspace.name}
              size={58}
              index={0}
              style={styles.logo}
            />
            {uploadingLogo ? (
              <View style={styles.logoOverlay}>
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            ) : null}
          </TouchableOpacity>
          <View style={styles.identityInfo}>
            <CustomText variant="H6" weight="Semibold" numberOfLines={1}>
              {watchedName || workspace.name || 'Workspace'}
            </CustomText>
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              numberOfLines={1}>
              {displayHost}
            </CustomText>
            {hasWorkspaceAccess ? (
              <TouchableOpacity
                disabled={uploadingLogo}
                onPress={() => setLogoSheetOpen(true)}
                style={styles.editLogoBtn}>
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={theme.primaryColour}>
                  {hasLogo ? 'Edit logo' : 'Upload logo'}
                </CustomText>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Form Fields */}
        <FormInput
          control={control}
          name="name"
          label="Workspace name"
          required
          editable={hasWorkspaceAccess}
          placeholder="Enter workspace name"
        />

        {/* Read-only Workspace URL */}
        <View style={styles.fieldGroup}>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.secondaryTextColor}
            style={styles.fieldLabel}>
            Workspace URL
          </CustomText>
          <View
            style={[
              styles.readOnlyField,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText
              variant="Small"
              color={theme.secondaryTextColor}
              numberOfLines={1}>
              {displayHost}
            </CustomText>
          </View>
        </View>

        {/* Workspace Timezone */}
        <Controller
          control={control}
          name="timezone"
          render={({ field: { value, onChange } }) => (
            <View style={styles.fieldGroup}>
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.secondaryTextColor}
                style={styles.fieldLabel}>
                Workspace Timezone
              </CustomText>
              <TouchableOpacity
                disabled={!hasWorkspaceAccess}
                onPress={() => {
                  setTzQuery('');
                  setTzModal(true);
                }}
                style={[
                  styles.selector,
                  {
                    backgroundColor: theme.primaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText
                  variant="Small"
                  color={theme.primaryTextColor}
                  numberOfLines={1}
                  style={styles.selectorText}>
                  {getTimezoneLabel(value)}
                </CustomText>
                <ChevronDown size={18} color={theme.placeholderTextColor} />
              </TouchableOpacity>

              <Modal
                visible={tzModal}
                transparent
                animationType="slide"
                onRequestClose={() => setTzModal(false)}>
                <View style={styles.overlay}>
                  <View
                    style={[
                      styles.tzSheet,
                      { backgroundColor: theme.primaryBackgroundDefaultColor },
                    ]}>
                    <View style={styles.tzHeader}>
                      <CustomText variant="H6" weight="Semibold">
                        Workspace Timezone
                      </CustomText>
                      <TouchableOpacity
                        hitSlop={10}
                        onPress={() => setTzModal(false)}>
                        <X size={20} color={theme.primaryTextColor} />
                      </TouchableOpacity>
                    </View>
                    <View
                      style={[
                        styles.searchBox,
                        {
                          backgroundColor: theme.secondaryBackgroundDefaultColor,
                          borderColor: theme.borderSubtle01Color,
                        },
                      ]}>
                      <Search size={16} color={theme.placeholderTextColor} />
                      <TextInput
                        value={tzQuery}
                        onChangeText={setTzQuery}
                        placeholder="Search timezone..."
                        placeholderTextColor={theme.placeholderTextColor}
                        autoCapitalize="none"
                        style={[
                          styles.searchInput,
                          { color: theme.primaryTextColor },
                        ]}
                      />
                    </View>
                    <FlatList
                      data={filteredTimezones}
                      keyExtractor={item => item.value}
                      keyboardShouldPersistTaps="handled"
                      renderItem={({ item }) => {
                        const active = value === item.value;
                        return (
                          <TouchableOpacity
                            onPress={() => {
                              onChange(item.value);
                              setTzModal(false);
                            }}
                            style={[
                              styles.optionRow,
                              { borderBottomColor: theme.borderSubtle01Color },
                            ]}>
                            <CustomText
                              variant="Small"
                              numberOfLines={1}
                              style={styles.optionLabel}>
                              {item.label}
                            </CustomText>
                            {active ? (
                              <Check size={18} color={theme.primaryColour} />
                            ) : null}
                          </TouchableOpacity>
                        );
                      }}
                    />
                  </View>
                </View>
              </Modal>
            </View>
          )}
        />

        {hasWorkspaceAccess ? (
          <CustomButton
            text="Update workspace"
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
            style={styles.updateBtn}
          />
        ) : null}

        {/* Delete this workspace danger card (matches timely-fronted) */}
        {hasWorkspaceAccess ? (
          <View
            style={[
              styles.dangerCard,
              {
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View style={styles.dangerInfo}>
              <CustomText variant="Medium" weight="Semibold">
                Delete this workspace
              </CustomText>
              <CustomText
                variant="XSmall"
                color={theme.secondaryTextColor}
                style={styles.dangerDesc}>
                Tread carefully here. You delete your workspace, you lose all
                your data, your members can&apos;t access projects and pages,
                and we can&apos;t retrieve any of it for you. Proceed only if
                you are sure you want your workspace deleted.
              </CustomText>
            </View>
            <CustomButton
              text="Delete"
              variant="outline-danger"
              size="sm"
              onPress={handleDelete}
              style={styles.deleteBtn}
            />
          </View>
        ) : (
          <View style={styles.leaveSection}>
            <CustomButton
              text="Leave Workspace"
              variant="outline-danger"
              onPress={handleLeave}
            />
          </View>
        )}
      </ScrollView>

      <PhotoActionSheet
        visible={logoSheetOpen}
        title="Workspace logo"
        uploadLabel={hasLogo ? 'Change logo' : 'Upload logo'}
        hasExistingPhoto={hasLogo}
        busy={uploadingLogo}
        onClose={() => setLogoSheetOpen(false)}
        onUpload={handleUploadLogo}
        onRemove={handleRemoveLogo}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: Spacing[4],
    paddingBottom: 40,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3.5],
    marginBottom: Spacing[6],
  },
  logoWrap: {
    position: 'relative',
  },
  logo: {
    width: 58,
    height: 58,
    borderRadius: BorderRadius.lg,
  },
  logoOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: BorderRadius.lg,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityInfo: {
    flex: 1,
    gap: 2,
  },
  editLogoBtn: {
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  fieldGroup: {
    marginBottom: Spacing[4],
  },
  fieldLabel: {
    marginBottom: Spacing[1.5],
  },
  readOnlyField: {
    height: 44,
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.default,
    paddingHorizontal: Spacing[3],
    justifyContent: 'center',
  },
  selector: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing[3],
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.default,
    gap: 8,
  },
  selectorText: {
    flex: 1,
  },
  updateBtn: {
    marginTop: Spacing[1],
    marginBottom: Spacing[6],
  },
  dangerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[3],
    padding: Spacing[4],
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.default,
  },
  dangerInfo: {
    flex: 1,
    gap: 4,
  },
  dangerDesc: {
    lineHeight: 18,
  },
  deleteBtn: {
    width: 'auto',
    flexShrink: 0,
    minWidth: 74,
  },
  leaveSection: {
    marginTop: Spacing[2],
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  tzSheet: {
    height: '72%',
    borderTopLeftRadius: BorderRadius.sheet,
    borderTopRightRadius: BorderRadius.sheet,
    padding: Spacing[4],
    gap: Spacing[3],
  },
  tzHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.default,
    paddingHorizontal: Spacing[3],
    gap: Spacing[2],
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLabel: { flex: 1, paddingRight: 8 },
});
