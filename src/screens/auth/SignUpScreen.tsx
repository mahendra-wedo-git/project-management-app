import React from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import { resolveAppDependencies } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { signUpWithPassword } from '../../store/slices/authSlice';
import { showToast } from '../../store/slices/uiSlice';
import { store } from '../../store/store';
import { StateEnum, ToastType } from '../../types/enums';
import { signUpSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SignUp'>;

interface FormValues {
  email: string;
  password: string;
  confirmPassword: string;
}

export const SignUpScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const signUpState = useAppSelector(s => s.auth.signUpState);

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(signUpSchema as any),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: FormValues) => {
    const res = await dispatch(
      signUpWithPassword({
        email: values.email.trim(),
        password: values.password,
      }),
    );
    if (signUpWithPassword.fulfilled.match(res)) {
      await resolveAppDependencies(dispatch, store.getState);
      const state = store.getState();
      const profile = state.profile.userProfile;
      const workspaces = state.workspace.workspaces;
      if (profile.is_onboarded || workspaces.length > 0) {
        navigation.reset({ index: 0, routes: [{ name: 'HomeTabs' }] });
      } else if (!profile.first_name) {
        navigation.reset({ index: 0, routes: [{ name: 'SetupProfile' }] });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'SetupWorkspace' }] });
      }
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Sign up failed.'),
          type: ToastType.failure,
        }),
      );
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

        <View style={styles.headingRow}>
          <CustomText variant="H4" weight="Semibold" color={theme.primaryTextColor}>
            Sign Up to
          </CustomText>
          <CustomText variant="H4" weight="Semibold" color={theme.primaryColour}>
            {' Timely'}
          </CustomText>
        </View>

        <FormInput
          control={control}
          name="email"
          label="Email"
          required
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="name@company.com"
        />
        <FormInput
          control={control}
          name="password"
          label="Password"
          required
          isPassword
          placeholder="••••••••"
        />
        <FormInput
          control={control}
          name="confirmPassword"
          label="Confirm Password"
          required
          isPassword
          placeholder="••••••••"
        />

        <CustomButton
          text="Sign Up"
          loading={signUpState === StateEnum.loading}
          onPress={handleSubmit(onSubmit)}
          style={styles.submitBtn}
        />

        <View style={styles.signInRow}>
          <CustomText variant="Small" color={theme.secondaryTextColor}>
            {'Already have an account? '}
          </CustomText>
          <TouchableOpacity
            onPress={() => navigation.navigate('SignInSelfHosted')}>
            <CustomText variant="Small" weight="Semibold" color={theme.primaryColour}>
              Sign In
            </CustomText>
          </TouchableOpacity>
        </View>

        <View style={styles.spacer} />

        <TouchableOpacity
          style={styles.backRow}
          onPress={() => navigation.goBack()}>
          <ArrowLeft size={18} color={theme.placeholderTextColor} />
          <CustomText
            variant="Small"
            weight="Semibold"
            color={theme.placeholderTextColor}
            style={styles.backText}>
            Go back
          </CustomText>
        </TouchableOpacity>
      </ScrollView>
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
  headingRow: {
    flexDirection: 'row',
    marginTop: 28,
    marginBottom: 24,
  },
  submitBtn: {
    marginTop: 8,
  },
  signInRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  spacer: { flex: 1, minHeight: 24 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  backText: { marginLeft: 6 },
});
