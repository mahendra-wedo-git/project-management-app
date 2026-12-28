import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'JiraImport'>;

const jiraSchema = yup.object({
  cloudHostname: yup.string().trim().required('Jira Cloud Hostname is required'),
  email: yup.string().email('Enter a valid email').required('Email is required'),
  apiToken: yup.string().trim().required('API token is required'),
});

interface JiraForm {
  cloudHostname: string;
  email: string;
  apiToken: string;
}

const STEPS = ['Configure', 'Import Data', 'Users', 'Confirm'];

export const JiraImportScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const [step, setStep] = useState(0);

  const {
    control,
    handleSubmit,
  } = useForm<JiraForm>({
    resolver: yupResolver(jiraSchema) as any,
    defaultValues: { cloudHostname: '', email: '', apiToken: '' },
  });

  const onNext = () => {
    if (step < STEPS.length - 1) {
      setStep(s => s + 1);
    } else {
      dispatch(showToast({ message: 'Jira import request queued', type: ToastType.success }));
      navigation.goBack();
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Jira Import" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.stepper}>
          {STEPS.map((label, idx) => {
            const done = idx < step;
            const active = idx === step;
            return (
              <View key={label} style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    {
                      backgroundColor: done
                        ? theme.textSuccessColor
                        : active
                        ? theme.primaryColour
                        : theme.secondaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <CustomText
                    variant="Small"
                    weight="Semibold"
                    color={done || active ? '#FFFFFF' : theme.placeholderTextColor}>
                    {idx + 1}
                  </CustomText>
                </View>
                <CustomText variant="XSmall" color={theme.secondaryTextColor}>
                  {label}
                </CustomText>
              </View>
            );
          })}
        </View>

        {step === 0 ? (
          <View style={styles.form}>
            <FormInput
              control={control}
              name="cloudHostname"
              label="Jira Cloud Hostname"
              required
              placeholder="your-domain.atlassian.net"
              autoCapitalize="none"
            />
            <FormInput
              control={control}
              name="email"
              label="Atlassian Account Email"
              required
              placeholder="name@company.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <FormInput
              control={control}
              name="apiToken"
              label="Jira API Token"
              required
              isPassword
              placeholder="Paste Atlassian API token"
            />
          </View>
        ) : (
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText variant="H6" weight="Semibold">
              Step {step + 1}: {STEPS[step]}
            </CustomText>
            <CustomText variant="Small" color={theme.secondaryTextColor}>
              Review your Jira migration mapping and proceed to start background import into your
              workspace.
            </CustomText>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
        {step > 0 ? (
          <CustomButton
            text="Back"
            filled={false}
            style={styles.footerBtn}
            onPress={() => setStep(s => s - 1)}
          />
        ) : null}
        <CustomButton
          text={step === STEPS.length - 1 ? 'Start Import' : 'Continue'}
          style={styles.footerBtn}
          onPress={step === 0 ? handleSubmit(onNext) : onNext}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 20 },
  stepper: { flexDirection: 'row', justifyContent: 'space-between' },
  stepItem: { alignItems: 'center', gap: 6, flex: 1 },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { gap: 12 },
  infoBox: { padding: 16, borderRadius: 10, borderWidth: 1, gap: 8 },
  footer: { flexDirection: 'row', gap: 12, padding: 16, borderTopWidth: 1 },
  footerBtn: { flex: 1 },
});
