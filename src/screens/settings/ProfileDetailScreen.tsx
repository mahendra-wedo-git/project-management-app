import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Check, ChevronDown, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { launchImageLibrary } from 'react-native-image-picker';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { ImageAssets } from '../../assets';
import type { PresetCoverImage } from '../../assets/cover_images';
import { resolveAssetUrl } from '../../api/endpoints';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  deleteUserAvatar,
  deleteUserCover,
  fetchProfile,
  updateProfile,
  uploadUserAsset,
} from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import { TIME_ZONES } from '../../utils/timezoneManager';
import { profileDetailSchema } from '../../validation/schemas';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import {
  ChangeEmailModal,
  DeactivateAccountModal,
  PhotoActionSheet,
} from '../../components/profile/ProfileModals';
import {
  CoverImagePickerModal,
  type SelectedUploadAsset,
} from '../../components/profile/CoverImagePickerModal';

type Props = NativeStackScreenProps<RootStackParamList, 'ProfileDetail'>;

interface ProfileForm {
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  userTimezone: string;
}

export const ProfileDetailScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { width: windowWidth } = useWindowDimensions();
  const profile = useAppSelector(s => s.profile.userProfile);

  const isWideLayout = windowWidth >= 600;

  const [tzModal, setTzModal] = useState(false);
  const [tzQuery, setTzQuery] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [changeEmailOpen, setChangeEmailOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting, isDirty },
  } = useForm<ProfileForm>({
    resolver: yupResolver(profileDetailSchema) as any,
    defaultValues: {
      firstName: profile.first_name || '',
      lastName: profile.last_name || '',
      displayName: profile.display_name || '',
      email: profile.email || '',
      userTimezone: profile.user_timezone || 'UTC',
    },
  });

  // Keep local form synchronized with latest server profile on initial screen open
  useEffect(() => {
    dispatch(fetchProfile());
  }, [dispatch]);

  useEffect(() => {
    if (!isDirty) {
      reset({
        firstName: profile.first_name || '',
        lastName: profile.last_name || '',
        displayName: profile.display_name || '',
        email: profile.email || '',
        userTimezone: profile.user_timezone || 'UTC',
      });
    }
  }, [
    isDirty,
    profile.first_name,
    profile.last_name,
    profile.display_name,
    profile.email,
    profile.user_timezone,
    reset,
  ]);

  const watchedFirstName = watch('firstName');
  const watchedLastName = watch('lastName');
  const watchedDisplayName = watch('displayName');
  const watchedEmail = watch('email');

  const rawAvatar = String(profile.avatar_url || profile.avatar || '').trim();
  const rawCover = String(
    profile.cover_image_url || profile.cover_image || '',
  ).trim();
  const avatarUri = resolveAssetUrl(rawAvatar);
  const coverUri = resolveAssetUrl(rawCover);

  const heroName =
    `${watchedFirstName || ''} ${watchedLastName || ''}`.trim() ||
    (watchedDisplayName || '').trim() ||
    'User';
  const heroInitial = heroName.charAt(0).toUpperCase();

  const handleUploadAvatar = async () => {
    if (uploadingAvatar) {
      return;
    }
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });
      const asset = res.assets?.[0];
      if (!asset?.uri) {
        return;
      }
      setUploadingAvatar(true);
      const uploadedUrl = await dispatch(
        uploadUserAsset({
          uri: asset.uri,
          name: asset.fileName || `avatar_${Date.now()}.jpg`,
          type: asset.type || 'image/jpeg',
          entityType: 'USER_AVATAR',
        }),
      ).unwrap();
      if (!uploadedUrl) {
        throw new Error('Failed to upload image');
      }
      // PATCH /api/assets/v2/user-assets/{id}/ attaches the asset server-side;
      // refresh profile directly so relative asset paths are not sent to URLField.
      await dispatch(fetchProfile()).unwrap();
      dispatch(
        showToast({
          message: 'Profile picture updated',
          type: ToastType.success,
        }),
      );
    } catch (err: any) {
      dispatch(
        showToast({
          message:
            (typeof err === 'string' && err) ||
            err?.message ||
            'Failed to update profile picture',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!rawAvatar || uploadingAvatar) {
      return;
    }
    setUploadingAvatar(true);
    try {
      await dispatch(deleteUserAvatar(rawAvatar)).unwrap();
      dispatch(
        showToast({
          message: 'Profile picture deleted successfully.',
          type: ToastType.success,
        }),
      );
    } catch (err: any) {
      dispatch(
        showToast({
          message:
            (typeof err === 'string' && err) ||
            'There was an error deleting your profile picture.',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUploadCoverAsset = async (asset: SelectedUploadAsset) => {
    if (uploadingCover) {
      return;
    }
    setUploadingCover(true);
    try {
      const uploadedUrl = await dispatch(
        uploadUserAsset({
          uri: asset.uri,
          name: asset.name,
          type: asset.type,
          entityType: 'USER_COVER',
        }),
      ).unwrap();
      if (!uploadedUrl) {
        throw new Error('Failed to upload cover image');
      }
      // Avoid sending relative /api/assets/v2/... path to Django URLField
      await dispatch(fetchProfile()).unwrap();
      dispatch(
        showToast({
          message: 'Cover image updated',
          type: ToastType.success,
        }),
      );
    } catch (err: any) {
      dispatch(
        showToast({
          message:
            (typeof err === 'string' && err) ||
            err?.message ||
            'Failed to update cover image',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSelectUnsplashCover = async (url: string) => {
    if (uploadingCover) {
      return;
    }
    setUploadingCover(true);
    try {
      await dispatch(
        updateProfile({
          cover_image: url,
          cover_image_asset: null,
        }),
      ).unwrap();
      await dispatch(fetchProfile()).unwrap();
      dispatch(
        showToast({
          message: 'Cover image updated',
          type: ToastType.success,
        }),
      );
    } catch (err: any) {
      dispatch(
        showToast({
          message:
            (typeof err === 'string' && err) ||
            err?.message ||
            'Failed to update cover image',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSelectPresetCover = async (preset: PresetCoverImage) => {
    const resolved = Image.resolveAssetSource(preset.source);
    if (!resolved?.uri) {
      dispatch(
        showToast({
          message: 'Failed to load selected cover image',
          type: ToastType.failure,
        }),
      );
      return;
    }
    await handleUploadCoverAsset({
      uri: resolved.uri,
      name: preset.fileName,
      type: 'image/jpeg',
    });
  };

  const handleRemoveCover = async () => {
    if (!rawCover || uploadingCover) {
      return;
    }
    setUploadingCover(true);
    try {
      await dispatch(deleteUserCover(rawCover)).unwrap();
      dispatch(
        showToast({
          message: 'Cover image removed',
          type: ToastType.default,
        }),
      );
    } catch (err: any) {
      dispatch(
        showToast({
          message:
            (typeof err === 'string' && err) ||
            'Failed to remove cover image',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSignOutRedirect = async () => {
    await clearAllAppState(dispatch);
    navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
  };

  const onSubmit = async (values: ProfileForm) => {
    const trimmedFirst = values.firstName.trim();
    const trimmedLast = values.lastName.trim();
    const trimmedDisplay = values.displayName.trim();
    const res = await dispatch(
      updateProfile({
        first_name: trimmedFirst,
        last_name: trimmedLast,
        display_name: trimmedDisplay,
        user_timezone: values.userTimezone,
      }),
    );
    if (updateProfile.fulfilled.match(res)) {
      reset({
        firstName: res.payload.first_name || trimmedFirst,
        lastName: res.payload.last_name || trimmedLast,
        displayName: res.payload.display_name || trimmedDisplay,
        email: res.payload.email || values.email,
        userTimezone: res.payload.user_timezone || values.userTimezone,
      });
      dispatch(
        showToast({
          message: 'Profile updated successfully.',
          type: ToastType.success,
        }),
      );
    } else {
      dispatch(
        showToast({
          message:
            (res.payload as string) ||
            'There was an error updating your profile. Please try again.',
          type: ToastType.failure,
        }),
      );
    }
  };

  const filteredTimezones = TIME_ZONES.filter(tz =>
    tz.label.toLowerCase().includes(tzQuery.trim().toLowerCase()),
  ).slice(0, 60);

  const saveDisabled = !isDirty || isSubmitting;

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Profile"
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 12 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {/* Hero Cover Banner Card (mirrors website design) */}
        <View
          style={[
            styles.coverCard,
            { backgroundColor: theme.tertiaryBackgroundDefaultColor },
          ]}>
          <Image
            source={coverUri ? { uri: coverUri } : ImageAssets.cover}
            style={styles.coverImage}
            resizeMode="cover"
          />

          {/* Bottom dark gradient scrim for crisp white text contrast */}
          <Svg
            style={styles.coverScrim}
            width="100%"
            height="100%"
            pointerEvents="none">
            <Defs>
              <LinearGradient id="profileCoverScrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#000000" stopOpacity="0" />
                <Stop offset="48%" stopColor="#000000" stopOpacity="0.16" />
                <Stop offset="100%" stopColor="#000000" stopOpacity="0.62" />
              </LinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="url(#profileCoverScrim)"
            />
          </Svg>

          {uploadingCover ? (
            <View style={styles.coverBusyOverlay}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}

          <View style={styles.coverOverlayContent}>
            <View style={styles.coverIdentity}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setAvatarSheetOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Change profile picture"
                style={styles.coverAvatarBtn}>
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.coverAvatarImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.coverAvatarFallback,
                      { backgroundColor: theme.primaryColour },
                    ]}>
                    <CustomText
                      variant="Medium"
                      weight="Semibold"
                      overrideColor
                      color="#FFFFFF">
                      {heroInitial}
                    </CustomText>
                  </View>
                )}
                {uploadingAvatar ? (
                  <View style={styles.avatarBusyOverlay}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  </View>
                ) : (
                  <View style={styles.avatarCameraBadge}>
                    <Camera size={10} color="#111827" />
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.coverTextCol}>
                <CustomText
                  variant="Medium"
                  weight="Semibold"
                  numberOfLines={1}
                  overrideColor
                  color="#FFFFFF">
                  {heroName}
                </CustomText>
                {!!watchedEmail && (
                  <CustomText
                    variant="Small"
                    numberOfLines={1}
                    overrideColor
                    color="rgba(255,255,255,0.88)">
                    {watchedEmail}
                  </CustomText>
                )}
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={uploadingCover}
              onPress={() => setCoverPickerOpen(true)}
              style={styles.changeCoverBtn}>
              <CustomText
                variant="Small"
                weight="Medium"
                overrideColor
                color="#1F2937">
                Change cover
              </CustomText>
            </TouchableOpacity>
          </View>
        </View>

        {/* Profile Form Fields */}
        <View style={styles.formSection}>
          <View style={isWideLayout ? styles.twoColRow : styles.singleColStack}>
            <View style={isWideLayout ? styles.colHalf : undefined}>
              <FormInput
                control={control}
                name="firstName"
                label="First name"
                placeholder="Enter your first name"
                required
                maxLength={50}
                autoCapitalize="words"
                style={styles.inputText}
              />
            </View>
            <View style={isWideLayout ? styles.colHalf : undefined}>
              <FormInput
                control={control}
                name="lastName"
                label="Last name"
                placeholder="Enter your last name"
                maxLength={50}
                autoCapitalize="words"
                style={styles.inputText}
              />
            </View>
          </View>

          <View style={isWideLayout ? styles.twoColRow : styles.singleColStack}>
            <View style={isWideLayout ? styles.colHalf : undefined}>
              <FormInput
                control={control}
                name="displayName"
                label="Display name"
                placeholder="Enter your display name"
                required
                maxLength={50}
                style={styles.inputText}
              />
            </View>

            <View style={isWideLayout ? styles.colHalf : styles.emailFieldWrap}>
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.tertiaryTextColor}
                style={styles.fieldLabel}>
                Email{' '}
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.textErrorColor}>
                  *
                </CustomText>
              </CustomText>
              <View
                style={[
                  styles.readonlyInput,
                  {
                    backgroundColor: theme.tertiaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText
                  variant="Medium"
                  color={theme.secondaryTextColor}
                  numberOfLines={1}>
                  {watchedEmail || '—'}
                </CustomText>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setChangeEmailOpen(true)}
                style={styles.changeEmailBtn}>
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={theme.secondaryTextColor}
                  style={styles.changeEmailText}>
                  Change email
                </CustomText>
              </TouchableOpacity>
            </View>
          </View>

          {/* Timezone selector */}
          <Controller
            control={control}
            name="userTimezone"
            render={({ field: { value, onChange } }) => (
              <View style={styles.tzFieldWrap}>
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.tertiaryTextColor}
                  style={styles.fieldLabel}>
                  Timezone{' '}
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    color={theme.textErrorColor}>
                    *
                  </CustomText>
                </CustomText>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => setTzModal(true)}
                  style={[
                    styles.selector,
                    {
                      backgroundColor: theme.primaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <CustomText variant="Medium" numberOfLines={1} style={styles.tzValueText}>
                    {value}
                  </CustomText>
                  <ChevronDown size={18} color={theme.placeholderTextColor} />
                </TouchableOpacity>

                <Modal
                  visible={tzModal}
                  transparent
                  animationType="slide"
                  statusBarTranslucent
                  onRequestClose={() => setTzModal(false)}>
                  <Pressable
                    style={styles.overlay}
                    onPress={() => setTzModal(false)}>
                    <Pressable
                      onPress={() => {}}
                      style={[
                        styles.sheet,
                        {
                          backgroundColor: theme.primaryBackgroundDefaultColor,
                          paddingBottom: Math.max(insets.bottom, 20),
                        },
                      ]}>
                      <View style={styles.sheetHeader}>
                        <CustomText variant="H6" weight="Semibold">
                          Select Timezone
                        </CustomText>
                        <TouchableOpacity
                          hitSlop={10}
                          onPress={() => setTzModal(false)}>
                          <X size={20} color={theme.primaryTextColor} />
                        </TouchableOpacity>
                      </View>
                      <TextInput
                        value={tzQuery}
                        onChangeText={setTzQuery}
                        placeholder="Search timezone..."
                        placeholderTextColor={theme.placeholderTextColor}
                        style={[
                          styles.search,
                          {
                            color: theme.primaryTextColor,
                            borderColor: theme.borderSubtle01Color,
                            backgroundColor:
                              theme.secondaryBackgroundDefaultColor,
                          },
                        ]}
                      />
                      <ScrollView style={styles.tzList}>
                        {filteredTimezones.map(tz => (
                          <TouchableOpacity
                            key={tz.value}
                            onPress={() => {
                              onChange(tz.value);
                              setTzModal(false);
                            }}
                            style={[
                              styles.tzRow,
                              { borderBottomColor: theme.borderSubtle01Color },
                            ]}>
                            <CustomText variant="Small" style={styles.tzLabel}>
                              {tz.label}
                            </CustomText>
                            {value === tz.value ? (
                              <Check size={16} color={theme.primaryColour} />
                            ) : null}
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                      <CustomButton
                        text="Close"
                        filled={false}
                        onPress={() => setTzModal(false)}
                      />
                    </Pressable>
                  </Pressable>
                </Modal>
              </View>
            )}
          />

          {/* Save changes button */}
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={saveDisabled}
            onPress={() => {
              handleSubmit(onSubmit)();
            }}
            style={[
              styles.saveBtn,
              { backgroundColor: theme.primaryColour },
              saveDisabled && styles.saveBtnDisabled,
            ]}>
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <CustomText
                variant="Small"
                weight="Semibold"
                overrideColor
                color="#FFFFFF">
                Save changes
              </CustomText>
            )}
          </TouchableOpacity>
        </View>

        {/* Deactivate account card (mirrors website design) */}
        <View
          style={[
            styles.dangerCard,
            {
              backgroundColor: theme.primaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View style={styles.dangerTextWrap}>
            <CustomText
              variant="Medium"
              weight="Semibold"
              color={theme.primaryTextColor}>
              Deactivate account
            </CustomText>
            <CustomText
              variant="Small"
              color={theme.secondaryTextColor}
              style={styles.dangerDescription}>
              When deactivating an account, all of the data and resources within
              that account will be permanently removed and cannot be recovered.
            </CustomText>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setDeactivateOpen(true)}
            style={[
              styles.deactivateBtn,
              { borderColor: theme.textErrorColor },
            ]}>
            <CustomText
              variant="Small"
              weight="Medium"
              overrideColor
              color={theme.textErrorColor}>
              Deactivate account
            </CustomText>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <PhotoActionSheet
        visible={avatarSheetOpen}
        title="Profile picture"
        uploadLabel={rawAvatar ? 'Upload new photo' : 'Upload photo'}
        hasExistingPhoto={Boolean(rawAvatar)}
        busy={uploadingAvatar}
        onClose={() => setAvatarSheetOpen(false)}
        onUpload={handleUploadAvatar}
        onRemove={handleRemoveAvatar}
      />

      <CoverImagePickerModal
        visible={coverPickerOpen}
        currentCoverUrl={rawCover}
        busy={uploadingCover}
        onClose={() => setCoverPickerOpen(false)}
        onSelectUnsplash={handleSelectUnsplashCover}
        onSelectPreset={handleSelectPresetCover}
        onUploadFile={handleUploadCoverAsset}
        onRemoveCover={handleRemoveCover}
      />

      <ChangeEmailModal
        visible={changeEmailOpen}
        onClose={() => setChangeEmailOpen(false)}
        onSuccessSignOut={handleSignOutRedirect}
      />

      <DeactivateAccountModal
        visible={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onDeactivated={handleSignOutRedirect}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 20,
  },
  coverCard: {
    height: 152,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  coverBusyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverOverlayContent: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  coverIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  coverAvatarBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    position: 'relative',
  },
  coverAvatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 23,
  },
  coverAvatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBusyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 23,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  coverTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  changeCoverBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.08)',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.14,
        shadowRadius: 3,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  formSection: {
    gap: 14,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 14,
  },
  singleColStack: {
    gap: 14,
  },
  colHalf: {
    flex: 1,
  },
  inputText: {
    fontSize: 15,
  },
  emailFieldWrap: {
    gap: 0,
  },
  fieldLabel: {
    marginBottom: 6,
  },
  readonlyInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  changeEmailBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
  },
  changeEmailText: {
    textDecorationLine: 'underline',
  },
  tzFieldWrap: {
    marginTop: 2,
  },
  selector: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
  },
  tzValueText: {
    flex: 1,
    marginRight: 8,
  },
  saveBtn: {
    alignSelf: 'flex-start',
    minWidth: 132,
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnDisabled: {
    opacity: 0.55,
  },
  dangerCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 14,
    marginTop: 4,
  },
  dangerTextWrap: {
    gap: 6,
  },
  dangerDescription: {
    lineHeight: 20,
  },
  deactivateBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '80%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  search: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tzList: {
    maxHeight: 320,
  },
  tzRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tzLabel: {
    flex: 1,
  },
});
