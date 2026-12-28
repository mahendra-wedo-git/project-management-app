import React from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppSelector, useTheme } from '../../store/hooks';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';

type Props = NativeStackScreenProps<RootStackParamList, 'BillingPlans'>;

export const BillingPlansScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const webUrl = useAppSelector(s => s.config.data.webUrl || 'https://plane.so');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Billings & Plans" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.primaryColour,
              borderWidth: 2,
            },
          ]}>
          <View style={styles.badgeRow}>
            <CustomText variant="H5" weight="Bold">
              Free Plan
            </CustomText>
            <View
              style={[
                styles.currentPill,
                { backgroundColor: theme.primaryBackgroundSelectedColour },
              ]}>
              <CustomText variant="XSmall" weight="Semibold" color={theme.primaryColour}>
                Current Plan
              </CustomText>
            </View>
          </View>
          <CustomText variant="Small" color={theme.secondaryTextColor}>
            Everything your team needs to plan, track, and ship software together.
          </CustomText>

          {[
            'Unlimited issues, cycles, modules, and views',
            'Real-time workspace chat & notifications',
            'Custom workflows, states, and labels',
          ].map(feat => (
            <View key={feat} style={styles.featRow}>
              <CheckCircle2 size={16} color={theme.textSuccessColor} />
              <CustomText variant="Small">{feat}</CustomText>
            </View>
          ))}
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="H5" weight="Bold">
            Enterprise Plan
          </CustomText>
          <CustomText variant="Small" color={theme.secondaryTextColor}>
            Advanced governance, SSO, audit logs, and priority support for scaling teams.
          </CustomText>
          <CustomButton
            text="Manage Billing on Web"
            filled={false}
            onPress={() => Linking.openURL(webUrl)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  card: { padding: 18, borderRadius: 12, borderWidth: 1, gap: 10 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  currentPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  featRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
