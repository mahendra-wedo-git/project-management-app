import React from 'react';
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ImageAssets } from '../../assets';
import type { RootStackParamList } from '../../navigation/types';
import { useAppSelector, useTheme } from '../../store/hooks';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';

type Props = NativeStackScreenProps<RootStackParamList, 'ImportExport'>;

export const ImportExportScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const webUrl = useAppSelector(s => s.config.data.webUrl || 'https://app.plane.so');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Import & Export" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.guideBox,
            { backgroundColor: theme.secondaryBackgroundDefaultColor, borderColor: theme.borderSubtle01Color },
          ]}>
          <CustomText variant="H6" weight="Semibold">
            Relocation Guide
          </CustomText>
          <CustomText variant="Small" color={theme.secondaryTextColor}>
            Transfer all issues created in external issue trackers into your Timely workspace.
          </CustomText>
          <CustomButton
            text="Open Relocation Docs"
            filled={false}
            onPress={() => Linking.openURL('https://docs.plane.so/importers')}
          />
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="H6" weight="Semibold">
            Jira Importer
          </CustomText>
          <CustomText variant="Small" color={theme.secondaryTextColor}>
            Import issues, sprints, and components from Atlassian Jira Cloud.
          </CustomText>
          <CustomButton
            text="Configure Jira Import"
            onPress={() => navigation.navigate('JiraImport')}
          />
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View style={styles.row}>
            <Image source={ImageAssets.githubLogo} style={styles.logo} resizeMode="contain" />
            <View style={styles.info}>
              <CustomText variant="H6" weight="Semibold">
                GitHub Importer
              </CustomText>
              <CustomText variant="Small" color={theme.secondaryTextColor}>
                Import issues and labels from your GitHub repositories on the web app.
              </CustomText>
            </View>
          </View>
          <CustomButton
            text="Open in Web"
            filled={false}
            onPress={() => Linking.openURL(`${webUrl}/${slug}/settings/imports`)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  guideBox: { padding: 16, borderRadius: 10, borderWidth: 1, gap: 10 },
  card: { padding: 16, borderRadius: 10, borderWidth: 1, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 38, height: 38 },
  info: { flex: 1, gap: 3 },
});
