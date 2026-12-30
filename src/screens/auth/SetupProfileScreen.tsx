import React, { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import { clearAllAppState } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateProfile } from '../../store/slices/profileSlice';
import { fetchWorkspaceInvitations } from '../../store/slices/workspaceSlice';
import { StateEnum } from '../../types/enums';
import { TIME_ZONES } from '../../utils/timezoneManager';
import { setupProfileSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SetupProfile'>;

const PROFILE_ROLES = [
  'Founder or learship team',
  'Product manager',
  'Designer',
  'Software developer',
  'Freelancer',
  'Other',
];

interface FormValues {
  firstName: string;
  lastName: string;
  role: string;
}

export const SetupProfileScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const updateState = useAppSelector(s => s.profile.updateProfileState);

  const [selectedTimeZone, setSelectedTimeZone] = useState(
    userProfile.user_timezone || 'UTC',
  );
  const [roleSheetOpen, setRoleSheetOpen] = useState(false);
  const [tzSheetOpen, setTzSheetOpen] = useState(false);
  const [tzSearch, setTzSearch] = useState('');

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(setupProfileSchema as any),
    defaultValues: {
      firstName: userProfile.first_name ?? '',
      lastName: userProfile.last_name ?? '',
      role: userProfile.role ?? '',
    },
  });

  const selectedRole = watch('role');
  const filteredTimeZones = useMemo(() => {
    const q = tzSearch.trim().toLowerCase();
    if (!q) return TIME_ZONES;
    return TIME_ZONES.filter(
      t =>
        t.label.toLowerCase().includes(q) ||
        t.value.toLowerCase().includes(q),
    );
  }, [tzSearch]);

  const tzLabel =
    TIME_ZONES.find(t => t.value === selectedTimeZone)?.label ??
    selectedTimeZone;

  const onSubmit = async (values: FormValues) => {
    const res = await dispatch(
      updateProfile({
        first_name: values.firstName.trim(),
        last_name: values.lastName.trim(),
        role: values.role,
        user_timezone: selectedTimeZone,
        onboarding_step: {
          workspace_join: false,
          profile_complete: true,
          workspace_create: false,
          workspace_invite: false,
        },
      }),
    );
    if (!updateProfile.fulfilled.match(res)) return;

    const invRes = await dispatch(fetchWorkspaceInvitations());
    if (
      fetchWorkspaceInvitations.fulfilled.match(invRes) &&
      invRes.payload.length > 0
    ) {
      navigation.navigate('JoinWorkspaces', { fromOnboard: true });
    } else {
      navigation.navigate('SetupWorkspace');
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
          Setup your profile
        </CustomText>

        <FormInput
          control={control}
          name="firstName"
          label="First name"
          required
          placeholder="Enter first name"
        />

        <FormInput
          control={control}
          name="lastName"
          label="Last name"
          required
          placeholder="Enter last name"
        />

        <View style={styles.fieldGroup}>
          <View style={styles.labelRow}>
            <CustomText variant="Small" weight="Medium" color={theme.tertiaryTextColor}>
              What is your Role?
            </CustomText>
            <CustomText variant="Small" weight="Medium" color={theme.textErrorColor}>
              {' *'}
            </CustomText>
          </View>
          <TouchableOpacity
            onPress={() => setRoleSheetOpen(true)}
            style={[
              styles.selector,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Medium"
              color={
                selectedRole
                  ? theme.primaryTextColor
                  : theme.placeholderTextColor
              }>
              {selectedRole || 'Select Role'}
            </CustomText>
            <ChevronDown size={20} color={theme.primaryTextColor} />
          </TouchableOpacity>
          {errors.role?.message ? (
            <CustomText variant="XSmall" color={theme.textErrorColor}>
              {errors.role.message}
            </CustomText>
          ) : null}
        </View>

        <View style={styles.fieldGroup}>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.tertiaryTextColor}
            style={styles.mb6}>
            Time Zone
          </CustomText>
          <TouchableOpacity
            onPress={() => setTzSheetOpen(true)}
            style={[
              styles.selector,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <CustomText variant="Small" numberOfLines={1} style={styles.flex1}>
              {tzLabel}
            </CustomText>
            <ChevronDown size={20} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>

        <CustomButton
          text="Continue"
          loading={updateState === StateEnum.loading}
          onPress={handleSubmit(onSubmit)}
          style={styles.continueBtn}
        />

        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={async () => {
            await clearAllAppState(dispatch);
            navigation.reset({ index: 0, routes: [{ name: 'SignInSelfHosted' }] });
          }}>
          <CustomText
            variant="Small"
            weight="Semibold"
            color={theme.placeholderTextColor}>
            Sign out / Switch account
          </CustomText>
        </TouchableOpacity>
      </ScrollView>

      <AppBottomSheet
        visible={roleSheetOpen}
        onClose={() => setRoleSheetOpen(false)}
        title="Role"
        snapPoints={['50%']}>
        {PROFILE_ROLES.map(role => {
          const active = selectedRole === role;
          return (
            <TouchableOpacity
              key={role}
              onPress={() => {
                setValue('role', role, { shouldValidate: true });
                setRoleSheetOpen(false);
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderDisabledColor },
              ]}>
              <CustomText
                variant="Small"
                color={
                  active ? theme.primaryColour : theme.tertiaryTextColor
                }>
                {role}
              </CustomText>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      <AppBottomSheet
        visible={tzSheetOpen}
        onClose={() => setTzSheetOpen(false)}
        title="Select Time Zone"
        snapPoints={['75%']}
        scrollable={false}>
        <TextInput
          value={tzSearch}
          onChangeText={setTzSearch}
          placeholder="Search timezone..."
          placeholderTextColor={theme.placeholderTextColor}
          style={[
            styles.tzSearch,
            {
              color: theme.primaryTextColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}
        />
        <FlatList
          data={filteredTimeZones}
          keyExtractor={item => item.value}
          keyboardShouldPersistTaps="handled"
          style={styles.tzList}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => {
                setSelectedTimeZone(item.value);
                setTzSheetOpen(false);
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderDisabledColor },
              ]}>
              <CustomText variant="Small" style={styles.flex1}>
                {item.label}
              </CustomText>
              {selectedTimeZone === item.value ? (
                <Check size={18} color={theme.primaryColour} />
              ) : null}
            </TouchableOpacity>
          )}
        />
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },
  title: { marginTop: 28, marginBottom: 24 },
  fieldGroup: { marginBottom: 16 },
  labelRow: { flexDirection: 'row', marginBottom: 6 },
  mb6: { marginBottom: 6 },
  selector: {
    height: 50,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flex1: { flex: 1, marginRight: 8 },
  continueBtn: { marginTop: 16 },
  signOutBtn: {
    alignItems: 'center',
    marginTop: 18,
    paddingVertical: 8,
  },
  sheetRow: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  tzSearch: {
    height: 42,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 0,
    marginBottom: 10,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  tzList: {
    maxHeight: 380,
  },
});
