import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Sliders } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateAppTheme } from '../../store/slices/themeSlice';
import { THEME_KEYS } from '../../theme/themeManager';
import { ThemeModeOption } from '../../types/enums';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';

type Props = NativeStackScreenProps<RootStackParamList, 'ThemePreferences'>;

const THEME_CARDS: Array<{
  mode: ThemeModeOption;
  keyStr: string;
  label: string;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
}> = [
  {
    mode: ThemeModeOption.systemPreferences,
    keyStr: THEME_KEYS.SYSTEM,
    label: 'System Preference',
    previewBg: '#E5E7EB',
    previewCard: '#FFFFFF',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.light,
    keyStr: THEME_KEYS.LIGHT,
    label: 'Light',
    previewBg: '#F9FAFB',
    previewCard: '#FFFFFF',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.dark,
    keyStr: THEME_KEYS.DARK,
    label: 'Dark',
    previewBg: '#191919',
    previewCard: '#202124',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.lightHighContrast,
    keyStr: THEME_KEYS.LIGHT_CONTRAST,
    label: 'Light High Contrast',
    previewBg: '#FFFFFF',
    previewCard: '#F3F4F6',
    previewAccent: '#1D4ED8',
  },
  {
    mode: ThemeModeOption.darkHighContrast,
    keyStr: THEME_KEYS.DARK_CONTRAST,
    label: 'Dark High Contrast',
    previewBg: '#000000',
    previewCard: '#141414',
    previewAccent: '#60A5FA',
  },
  {
    mode: ThemeModeOption.custom,
    keyStr: THEME_KEYS.CUSTOM,
    label: 'Custom',
    previewBg: '#1E293B',
    previewCard: '#334155',
    previewAccent: '#38BDF8',
  },
];

export const ThemePreferencesScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { mode, customColors } = useAppSelector(s => s.theme);

  const selectTheme = (item: (typeof THEME_CARDS)[number]) => {
    if (item.mode === ThemeModeOption.custom) {
      dispatch(
        updateAppTheme({
          themeData: {
            theme: {
              ...customColors,
              theme: THEME_KEYS.CUSTOM,
            },
          },
        }),
      );
      navigation.navigate('CustomTheme');
      return;
    }

    dispatch(
      updateAppTheme({
        themeData: {
          theme: {
            theme: item.keyStr,
          },
        },
      }),
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Preferences" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <CustomText variant="Medium" color={theme.secondaryTextColor}>
          Choose your app theme
        </CustomText>

        <View style={styles.grid}>
          {THEME_CARDS.map(item => {
            const selected = mode === item.mode;
            return (
              <TouchableOpacity
                key={item.keyStr}
                onPress={() => selectTheme(item)}
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: selected ? theme.primaryColour : theme.borderSubtle01Color,
                    borderWidth: selected ? 2 : 1,
                  },
                ]}>
                <View style={[styles.preview, { backgroundColor: item.previewBg }]}>
                  <View style={[styles.previewInner, { backgroundColor: item.previewCard }]}>
                    <View style={[styles.previewDot, { backgroundColor: item.previewAccent }]} />
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <CustomText variant="Small" weight="Semibold" style={styles.cardLabel}>
                    {item.label}
                  </CustomText>
                  {selected ? <Check size={16} color={theme.primaryColour} /> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('CustomTheme')}
          style={[
            styles.customizeRow,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <Sliders size={18} color={theme.primaryColour} />
          <CustomText variant="Medium" weight="Medium" style={styles.customizeLabel}>
            Customize Theme Colors
          </CustomText>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '48%', borderRadius: 10, overflow: 'hidden' },
  preview: { height: 78, padding: 12, justifyContent: 'flex-end' },
  previewInner: { height: 34, borderRadius: 6, padding: 8, justifyContent: 'center' },
  previewDot: { width: 22, height: 8, borderRadius: 4 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
  },
  cardLabel: { flex: 1 },
  customizeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  customizeLabel: { flex: 1 },
});
