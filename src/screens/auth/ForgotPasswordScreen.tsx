import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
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
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { sendForgotCode } from '../../store/slices/authSlice';
import { showToast } from '../../store/slices/uiSlice';
import { StateEnum, ToastType } from '../../types/enums';
import { forgotPasswordSchema } from '../../validation/schemas';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const sendCodeState = useAppSelector(s => s.auth.sendCodeState);

  const { control, handleSubmit } = useForm<{ email: string }>({
    resolver: yupResolver(forgotPasswordSchema as any),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: { email: string }) => {
    const res = await dispatch(sendForgotCode({ email: values.email.trim() }));
    if (sendForgotCode.fulfilled.match(res)) {
      navigation.navigate('ResetPassword', { email: values.email.trim() });
    } else {
      dispatch(
        showToast({
          message: 'Please check the email',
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
          Forgot Password
        </CustomText>

        <FormInput
          control={control}
          name="email"
          label="Email"
          required
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="name@company.com"
        />

        <CustomButton
          text="Send Code"
          loading={sendCodeState === StateEnum.loading}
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
    marginBottom: 24,
  },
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
