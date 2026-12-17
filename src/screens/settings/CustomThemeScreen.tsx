import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForm, useWatch } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateAppTheme } from '../../store/slices/themeSlice';
import { showToast } from '../../store/slices/uiSlice';
import { THEME_KEYS } from '../../theme/themeManager';
import { ToastType } from '../../types/enums';
import { customThemeSchema } from '../../validation/schemas';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';

type Props = NativeStackScreenProps<RootStackParamList, 'CustomTheme'>;

interface CustomThemeForm {
  primary: string;
  background: string;
  text: string;
  sidebarBackground: string;
  sidebarText: string;
}

const SWATCHES = ['#3F76FF', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

export const CustomThemeScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const customColors = useAppSelector(s => s.theme.customColors);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<CustomThemeForm>({
    resolver: yupResolver(customThemeSchema) as any,
    defaultValues: {
      primary: customColors.primary,
      background: customColors.background,
      text: customColors.text,
      sidebarBackground: customColors.sidebarBackground,
      sidebarText: customColors.sidebarText,
    },
  });

  const watched = useWatch({ control });

  const onSubmit = async (values: CustomThemeForm) => {
    await dispatch(
      updateAppTheme({
        themeData: {
          theme: {
            theme: THEME_KEYS.CUSTOM,
            primary: values.primary,
            background: values.background,
            text: values.text,
            sidebarBackground: values.sidebarBackground,
            sidebarText: values.sidebarText,
          },
        },
      }),
    );
    dispatch(showToast({ message: 'Custom theme applied', type: ToastType.success }));
    navigation.goBack();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Custom Theme" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.previewCard,
            {
              backgroundColor: watched.background || customColors.background,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View
            style={[
              styles.previewSidebar,
              { backgroundColor: watched.sidebarBackground || customColors.sidebarBackground },
            ]}>
            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={watched.sidebarText || customColors.sidebarText}>
              Nav
            </CustomText>
          </View>
          <View style={styles.previewBody}>
            <CustomText
              variant="Medium"
              weight="Bold"
              color={watched.text || customColors.text}>
              Live Theme Preview
            </CustomText>
            <View
              style={[
                styles.previewBtn,
                { backgroundColor: watched.primary || customColors.primary },
              ]}>
              <CustomText variant="XSmall" color="#FFFFFF">
                Primary Action
              </CustomText>
            </View>
          </View>
        </View>

        <CustomText variant="Small" color={theme.secondaryTextColor}>
          Quick Primary Presets
        </CustomText>
        <View style={styles.swatchRow}>
          {SWATCHES.map(hex => (
            <TouchableOpacity
              key={hex}
              onPress={() => setValue('primary', hex)}
              style={[
                styles.swatch,
                {
                  backgroundColor: hex,
                  borderWidth: watched.primary === hex ? 3 : 0,
                  borderColor: theme.primaryTextColor,
                },
              ]}
            />
          ))}
        </View>

        <FormInput control={control} name="primary" label="Primary Color (Hex)" required />
        <FormInput control={control} name="background" label="Background Color (Hex)" required />
        <FormInput control={control} name="text" label="Text Color (Hex)" required />
        <FormInput
          control={control}
          name="sidebarBackground"
          label="Navigation Background (Hex)"
          required
        />
        <FormInput control={control} name="sidebarText" label="Navigation Text (Hex)" required />
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
        <CustomButton text="Apply Theme" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 12 },
  previewCard: {
    height: 110,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  previewSidebar: { width: 64, padding: 10, justifyContent: 'center', alignItems: 'center' },
  previewBody: { flex: 1, padding: 14, justifyContent: 'space-between' },
  previewBtn: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  swatchRow: { flexDirection: 'row', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  footer: { padding: 16, borderTopWidth: 1 },
});
