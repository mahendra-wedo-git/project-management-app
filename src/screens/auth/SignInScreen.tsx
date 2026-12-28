import React, { useEffect, useState } from 'react';
import {
  Platform,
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
import { ArrowLeft, CheckCircle } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import { resolveAppDependencies } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  sendMagicCode,
  signInWithGoogle,
  validateMagicCode,
} from '../../store/slices/authSlice';
import { showToast } from '../../store/slices/uiSlice';
import { store } from '../../store/store';
import { StateEnum, ToastType } from '../../types/enums';
import { googleSignIn, trackEvent } from '../../utils/telemetry';
import {
  magicSignInEmailSchema,
  magicSignInVerifySchema,
} from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SignIn'>;

interface FormValues {
  email: string;
  code: string;
}

export const SignInScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const config = useAppSelector(s => s.config.data);
  const auth = useAppSelector(s => s.auth);
  const [sentCode, setSentCode] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  const { control, handleSubmit, getValues, setValue } = useForm<FormValues>({
    resolver: yupResolver(
      (sentCode ? magicSignInVerifySchema : magicSignInEmailSchema) as any,
    ),
    defaultValues: { email: '', code: '' },
  });

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer(prev => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const navigateAfterAuth = () => {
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
  };

  const onSubmit = async (values: FormValues) => {
    if (!sentCode) {
      const res = await dispatch(sendMagicCode({ email: values.email.trim() }));
      if (sendMagicCode.fulfilled.match(res)) {
        setSentCode(true);
        setResendTimer(30);
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Something went wrong, please try again.'),
            type: ToastType.failure,
          }),
        );
      }
      return;
    }

    const res = await dispatch(
      validateMagicCode({
        email: values.email.trim(),
        token: values.code.trim(),
      }),
    );
    if (validateMagicCode.fulfilled.match(res)) {
      await resolveAppDependencies(dispatch, store.getState);
      trackEvent('Log In', { Source: 'Magic Code', Email: values.email.trim() });
      navigateAfterAuth();
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Invalid code. Please try again.'),
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const idToken = await googleSignIn();
      if (!idToken) return;
      const res = await dispatch(
        signInWithGoogle({
          clientId: config.googleServerClientId,
          credential: idToken,
        }),
      );
      if (signInWithGoogle.fulfilled.match(res)) {
        await resolveAppDependencies(dispatch, store.getState);
        navigateAfterAuth();
      } else {
        dispatch(
          showToast({
            message: String(res.payload ?? 'Google sign in failed.'),
            type: ToastType.failure,
          }),
        );
      }
    } catch {
      dispatch(
        showToast({
          message: 'Google Sign-In cancelled or failed.',
          type: ToastType.failure,
        }),
      );
    }
  };

  const showGoogle =
    (Platform.OS === 'ios' && Boolean(config.googleServerClientId)) ||
    (Platform.OS === 'android' && Boolean(config.googleClientId));

  const isBusy =
    auth.sendCodeState === StateEnum.loading ||
    auth.validateCodeState === StateEnum.loading ||
    auth.googleAuthState === StateEnum.loading;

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

        {sentCode ? (
          <View style={styles.sentBanner}>
            <CheckCircle size={18} color={theme.textSuccessColor} />
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textSuccessColor}
              style={styles.bannerText}>
              Please check your mail for code
            </CustomText>
          </View>
        ) : null}

        <FormInput
          control={control}
          name="email"
          label="Email"
          required
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="name@company.com"
        />

        {sentCode ? (
          <>
            <FormInput
              control={control}
              name="code"
              label="Enter code"
              required
              autoCapitalize="none"
              placeholder="Paste magic code"
            />
            <View style={styles.resendRow}>
              <TouchableOpacity
                disabled={resendTimer > 0}
                onPress={async () => {
                  const email = getValues('email').trim();
                  await dispatch(sendMagicCode({ email }));
                  setResendTimer(30);
                }}>
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={
                    resendTimer > 0
                      ? theme.placeholderTextColor
                      : theme.primaryColour
                  }>
                  {resendTimer > 0
                    ? `Resend code in ${resendTimer}s`
                    : 'Resend code'}
                </CustomText>
              </TouchableOpacity>
            </View>
          </>
        ) : null}

        <CustomButton
          text={sentCode ? 'Log In' : 'Send code'}
          loading={isBusy}
          onPress={handleSubmit(onSubmit)}
          style={styles.submitBtn}
        />

        {showGoogle ? (
          <>
            <View style={styles.orWrap}>
              <CustomText variant="Small" color={theme.placeholderTextColor}>
                or
              </CustomText>
            </View>
            <CustomButton
              text="Sign In with Google"
              filled={false}
              textColor={theme.primaryTextColor}
              leftIcon={<SvgAssets.googleDashIcon width={22} height={22} />}
              onPress={handleGoogleSignIn}
            />
          </>
        ) : null}

        <TouchableOpacity
          style={styles.selfHostedLink}
          onPress={() => navigation.navigate('SignInSelfHosted')}>
          <CustomText variant="Small" weight="Medium" color={theme.primaryColour}>
            Sign in with Email & Password / Self-Hosted
          </CustomText>
        </TouchableOpacity>

        <View style={styles.spacer} />

        <TouchableOpacity
          style={styles.backRow}
          onPress={() => {
            if (!sentCode) {
              navigation.goBack();
              return;
            }
            setValue('code', '');
            setSentCode(false);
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
  sentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 169, 83, 0.15)',
    borderRadius: 8,
    padding: 14,
    marginBottom: 18,
  },
  bannerText: {
    marginLeft: 8,
  },
  resendRow: {
    alignItems: 'flex-end',
    marginBottom: 18,
  },
  submitBtn: {
    marginTop: 8,
  },
  orWrap: {
    alignItems: 'center',
    marginVertical: 20,
  },
  selfHostedLink: {
    marginTop: 20,
    alignItems: 'center',
  },
  spacer: {
    flex: 1,
    minHeight: 32,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  backText: {
    marginLeft: 6,
  },
});
