import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Sliders } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateAppTheme } from '../../store/slices/themeSlice';
import { THEME_KEYS } from '../../theme/themeManager';
import { ThemeModeOption } from '../../types/enums';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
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
    previewBg: '#F0F0F0',
    previewCard: '#FFFFFF',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.light,
    keyStr: THEME_KEYS.LIGHT,
    label: 'Light',
    previewBg: '#F5F5F5',
    previewCard: '#FFFFFF',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.dark,
    keyStr: THEME_KEYS.DARK,
    label: 'Dark',
    previewBg: '#100F0F',
    previewCard: '#201E1F',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.lightHighContrast,
    keyStr: THEME_KEYS.LIGHT_CONTRAST,
    label: 'Light High Contrast',
    previewBg: '#FFFFFF',
    previewCard: '#F5F5F5',
    previewAccent: '#3F76FF',
  },
  {
    mode: ThemeModeOption.darkHighContrast,
    keyStr: THEME_KEYS.DARK_CONTRAST,
    label: 'Dark High Contrast',
    previewBg: '#100F0F',
    previewCard: '#151414',
    previewAccent: '#B2C8FF',
  },
  {
    mode: ThemeModeOption.custom,
    keyStr: THEME_KEYS.CUSTOM,
    label: 'Custom',
    previewBg: '#2C2C2C',
    previewCard: '#1B191A',
    previewAccent: '#3F76FF',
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
          {THEME_CARDS.map((item, idx) => {
            const selected = mode === item.mode;
            return (
              <AnimatedListItem
                key={item.keyStr}
                index={idx}
                staggerMs={38}
                translateY={12}
                style={styles.cardSlot}>
                <AnimatedScalePressable
                  scaleTo={0.95}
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
                </AnimatedScalePressable>
              </AnimatedListItem>
            );
          })}
        </View>

        <AnimatedListItem index={THEME_CARDS.length} staggerMs={38} translateY={12}>
          <AnimatedScalePressable
            scaleTo={0.98}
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
          </AnimatedScalePressable>
        </AnimatedListItem>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cardSlot: { width: '48%' },
  card: { width: '100%', borderRadius: 10, overflow: 'hidden' },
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
