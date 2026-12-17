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
import { signInWithPassword } from '../../store/slices/authSlice';
import { showToast } from '../../store/slices/uiSlice';
import { store } from '../../store/store';
import { StateEnum, ToastType } from '../../types/enums';
import { StorageService } from '../../utils/storage';
import { selfHostedSignInSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SignInSelfHosted'>;

interface FormValues {
  email: string;
  password: string;
  serverUrl?: string;
}

export const SignInSelfHostedScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const signInState = useAppSelector(s => s.auth.signInState);

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(selfHostedSignInSchema as any),
    defaultValues: { email: '', password: '', serverUrl: '' },
  });

  const onSubmit = async (values: FormValues) => {
    if (values.serverUrl && values.serverUrl.trim().length > 0) {
      await StorageService.setBaseApiOverride(values.serverUrl.trim());
    }
    const res = await dispatch(
      signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      }),
    );
    if (signInWithPassword.fulfilled.match(res)) {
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
          message: String(res.payload ?? 'Failed to sign in.'),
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
            Sign In to
          </CustomText>
          <CustomText variant="H4" weight="Semibold" color={theme.primaryColour}>
            {' Timely'}
          </CustomText>
        </View>

        <FormInput
          control={control}
          name="serverUrl"
          label="Self-Hosted Server URL (optional)"
          autoCapitalize="none"
          keyboardType="url"
          placeholder="https://timely.example.com"
        />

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

        <View style={styles.forgotRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('ForgotPassword')}>
            <CustomText variant="Small" color={theme.primaryColour}>
              Forgot Password?
            </CustomText>
          </TouchableOpacity>
        </View>

        <CustomButton
          text="Sign In"
          loading={signInState === StateEnum.loading}
          onPress={handleSubmit(onSubmit)}
        />

        <View style={styles.signUpRow}>
          <CustomText variant="Small" color={theme.secondaryTextColor}>
            {"Don't have an account? "}
          </CustomText>
          <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
            <CustomText variant="Small" weight="Semibold" color={theme.primaryColour}>
              Sign Up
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
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  signUpRow: {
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
