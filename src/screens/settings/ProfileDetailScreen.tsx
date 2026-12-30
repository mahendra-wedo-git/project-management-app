import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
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
  buildCachedImageSource,
  useCoalescedImageUri,
} from '../../utils/imagePrefetch';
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
  const readyAvatarUri = useCoalescedImageUri(avatarUri);
  const readyCoverUri = useCoalescedImageUri(coverUri);
  const [coverFailed, setCoverFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [coverUri]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUri]);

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
    navigation.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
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
        {/* Hero Cover Banner Card (synced with Settings profile card) */}
        <View
          style={[
            styles.coverCard,
            { backgroundColor: theme.tertiaryBackgroundDefaultColor },
          ]}>
          <Image
            source={ImageAssets.cover}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          {readyCoverUri && !coverFailed ? (
            <Image
              source={buildCachedImageSource(readyCoverUri)}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              fadeDuration={120}
              onError={() => setCoverFailed(true)}
            />
          ) : null}

          {/* Dark gradient scrim so white avatar ring, name & email stay legible on any cover */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="profileCoverScrim" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#000000" stopOpacity="0.2" />
                  <Stop offset="0.5" stopColor="#000000" stopOpacity="0.38" />
                  <Stop offset="1" stopColor="#000000" stopOpacity="0.72" />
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
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={uploadingCover}
            hitSlop={8}
            onPress={() => setCoverPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Change cover image"
            style={styles.changeCoverBtn}>
            <Camera size={12} color="#FFFFFF" />
            <CustomText
              variant="XSmall"
              weight="Medium"
              overrideColor
              color="#FFFFFF">
              Change cover
            </CustomText>
          </TouchableOpacity>

          <View style={styles.coverHeroContent}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setAvatarSheetOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Change profile picture"
              style={styles.coverAvatarBtn}>
              <View
                style={[
                  styles.coverAvatarInner,
                  { backgroundColor: theme.primary500Color },
                ]}>
                <CustomText
                  variant="H4"
                  weight="Semibold"
                  overrideColor
                  color="#FFFFFF">
                  {heroInitial}
                </CustomText>
                {readyAvatarUri && !avatarFailed ? (
                  <Image
                    source={buildCachedImageSource(readyAvatarUri)}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    fadeDuration={120}
                    onError={() => setAvatarFailed(true)}
                  />
                ) : null}
                {uploadingAvatar ? (
                  <View style={styles.avatarBusyOverlay}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  </View>
                ) : null}
              </View>
              {!uploadingAvatar ? (
                <View style={styles.avatarCameraBadge}>
                  <Camera size={10} color="#111827" />
                </View>
              ) : null}
            </TouchableOpacity>

            <CustomText
              variant="H6"
              weight="Semibold"
              numberOfLines={1}
              overrideColor
              color="#FFFFFF"
              style={styles.heroDisplayName}>
              {heroName}
            </CustomText>
            {!!watchedEmail && (
              <CustomText
                variant="Small"
                numberOfLines={1}
                overrideColor
                color="rgba(255, 255, 255, 0.9)"
                style={styles.heroEmail}>
                {watchedEmail}
              </CustomText>
            )}
          </View>

          {uploadingCover ? (
            <View style={styles.coverBusyOverlay}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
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
    height: 164,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBusyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  coverHeroContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 2,
  },
  coverAvatarBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    padding: 2,
    backgroundColor: '#FFFFFF',
    marginBottom: 6,
    position: 'relative',
  },
  coverAvatarInner: {
    flex: 1,
    borderRadius: 31,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBusyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  heroDisplayName: {
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroEmail: {
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  changeCoverBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    zIndex: 2,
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
    textAlignVertical: 'center',
    includeFontPadding: false,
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
