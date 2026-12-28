import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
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
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { resetPassword } from '../../store/slices/authSlice';
import { showToast } from '../../store/slices/uiSlice';
import { StateEnum, ToastType } from '../../types/enums';
import { resetPasswordSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ResetPassword'>;

interface FormValues {
  token: string;
  password: string;
  confirmPassword: string;
}

export const ResetPasswordScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const resetPassState = useAppSelector(s => s.auth.resetPassState);

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(resetPasswordSchema as any),
    defaultValues: { token: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: FormValues) => {
    const res = await dispatch(
      resetPassword({
        token: values.token.trim(),
        password: values.password,
      }),
    );
    if (resetPassword.fulfilled.match(res)) {
      dispatch(
        showToast({
          message: 'Password updated successfully.',
          type: ToastType.success,
        }),
      );
      navigation.navigate('SignInSelfHosted');
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Failed to reset password.'),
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
        <CustomText
          variant="H4"
          weight="Semibold"
          color={theme.primaryTextColor}
          style={styles.title}>
          Reset Password
        </CustomText>

        <View style={styles.sentBanner}>
          <CheckCircle size={18} color={theme.textSuccessColor} />
          <CustomText
            variant="Small"
            color={theme.textSuccessColor}
            overrideColor
            style={styles.bannerText}>
            Please check your mail for code
          </CustomText>
        </View>

        <FormInput
          control={control}
          name="token"
          label="Code"
          required
          autoCapitalize="none"
          placeholder="Enter verification code"
        />
        <FormInput
          control={control}
          name="password"
          label="New Password"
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
          text="Submit"
          loading={resetPassState === StateEnum.loading}
          onPress={handleSubmit(onSubmit)}
          style={styles.btn}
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
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  title: {
    marginTop: 28,
    marginBottom: 20,
  },
  sentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 169, 83, 0.15)',
    borderRadius: 8,
    padding: 14,
    marginBottom: 20,
  },
  bannerText: { marginLeft: 8 },
  btn: { marginTop: 10 },
  spacer: { flex: 1, minHeight: 24 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  backText: { marginLeft: 6 },
});
