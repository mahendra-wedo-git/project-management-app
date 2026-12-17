import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Check, ChevronDown, Trash2 } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { Controller, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  deleteUserAvatar,
  updateProfile,
  uploadUserAsset,
} from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import { TIME_ZONES } from '../../utils/timezoneManager';
import { profileDetailSchema } from '../../validation/schemas';
import { Avatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';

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
  const dispatch = useAppDispatch();
  const profile = useAppSelector(s => s.profile.userProfile);

  const [tzModal, setTzModal] = useState(false);
  const [tzQuery, setTzQuery] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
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

  const handleChangeAvatar = async () => {
    const res = await launchImageLibrary({ mediaType: 'photo', quality: 0.8 });
    const asset = res.assets?.[0];
    if (!asset?.uri) return;
    setUploadingAvatar(true);
    const up = await dispatch(
      uploadUserAsset({
        uri: asset.uri,
        name: asset.fileName || `avatar-${Date.now()}.jpg`,
        type: asset.type || 'image/jpeg',
      }),
    );
    if (uploadUserAsset.fulfilled.match(up) && up.payload) {
      await dispatch(updateProfile({ avatar: up.payload }));
      dispatch(showToast({ message: 'Avatar updated', type: ToastType.success }));
    }
    setUploadingAvatar(false);
  };

  const handleRemoveAvatar = async () => {
    if (!profile.avatar) return;
    await dispatch(deleteUserAvatar(profile.avatar));
    dispatch(showToast({ message: 'Avatar removed', type: ToastType.default }));
  };

  const onSubmit = async (values: ProfileForm) => {
    const res = await dispatch(
      updateProfile({
        first_name: values.firstName.trim(),
        last_name: values.lastName.trim(),
        display_name: values.displayName.trim(),
        user_timezone: values.userTimezone,
      }),
    );
    if (updateProfile.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Profile saved', type: ToastType.success }));
      navigation.goBack();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to update profile',
          type: ToastType.failure,
        }),
      );
    }
  };

  const filteredTimezones = TIME_ZONES.filter(tz =>
    tz.label.toLowerCase().includes(tzQuery.trim().toLowerCase()),
  ).slice(0, 60);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="General Profile" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.avatarRow}>
          <Avatar
            name={profile.display_name || profile.first_name || profile.email}
            uri={profile.avatar_url || profile.avatar}
            size={68}
          />
          <View style={styles.avatarActions}>
            <TouchableOpacity
              onPress={handleChangeAvatar}
              disabled={uploadingAvatar}
              style={[styles.avatarBtn, { borderColor: theme.borderSubtle01Color }]}>
              <Camera size={16} color={theme.primaryTextColor} />
              <CustomText variant="Small">
                {uploadingAvatar ? 'Uploading...' : 'Upload Avatar'}
              </CustomText>
            </TouchableOpacity>
            {profile.avatar ? (
              <TouchableOpacity
                onPress={handleRemoveAvatar}
                style={[styles.avatarBtn, { borderColor: '#EF4444' }]}>
                <Trash2 size={16} color="#EF4444" />
                <CustomText variant="Small" color="#EF4444">
                  Remove
                </CustomText>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <FormInput control={control} name="firstName" label="First Name" required />
        <FormInput control={control} name="lastName" label="Last Name" required />
        <FormInput control={control} name="displayName" label="Display Name" required />
        <FormInput control={control} name="email" label="Email" editable={false} />

        <Controller
          control={control}
          name="userTimezone"
          render={({ field: { value, onChange } }) => (
            <>
              <CustomText variant="Small" color={theme.secondaryTextColor}>
                Timezone *
              </CustomText>
              <TouchableOpacity
                onPress={() => setTzModal(true)}
                style={[
                  styles.selector,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText variant="Medium">{value}</CustomText>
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
                      styles.sheet,
                      { backgroundColor: theme.primaryBackgroundDefaultColor },
                    ]}>
                    <CustomText variant="H6" weight="Semibold">
                      Select Timezone
                    </CustomText>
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
                          backgroundColor: theme.secondaryBackgroundDefaultColor,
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
                  </View>
                </View>
              </Modal>
            </>
          )}
        />
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
        <CustomButton text="Save Changes" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 12 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 6 },
  avatarActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  avatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: 8,
    borderWidth: 1,
  },
  footer: { padding: 16, borderTopWidth: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '80%',
  },
  search: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  tzList: { maxHeight: 320 },
  tzRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tzLabel: { flex: 1 },
});
