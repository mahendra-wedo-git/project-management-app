import React from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ImageAssets } from '../../../assets';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppSelector, useTheme } from '../../../store/hooks';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';

export const ProjectSettingsIntegrationsPanel: React.FC<{ projectId: string }> = () => {
  const theme = useTheme();
  const { projectGithubSync, projectSlackSync } = useAppSelector(s => s.projects);

  const githubRepo =
    Array.isArray(projectGithubSync) && projectGithubSync.length > 0
      ? projectGithubSync[0]?.repo_detail?.url?.replace('https://github.com/', '')
      : null;
  const slackConnected = Array.isArray(projectSlackSync) && projectSlackSync.length > 0;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <Image source={ImageAssets.githubLogo} style={styles.logo} resizeMode="contain" />
        <View style={styles.info}>
          <CustomText variant="H6" weight="Semibold">
            GitHub
          </CustomText>
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            {githubRepo
              ? `Synced with repository ${githubRepo}`
              : 'Select GitHub repository in web settings to enable sync.'}
          </CustomText>
        </View>
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <Image source={ImageAssets.slackLogo} style={styles.logo} resizeMode="contain" />
        <View style={styles.info}>
          <CustomText variant="H6" weight="Semibold">
            Slack
          </CustomText>
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            {slackConnected
              ? 'Connected with Slack channel notifications.'
              : 'Connect Slack in workspace integrations to receive project updates.'}
          </CustomText>
        </View>
      </View>
    </ScrollView>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettingsIntegrations'>;

export const ProjectSettingsIntegrationsScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Integrations" onLeftPress={() => navigation.goBack()} />
      <ProjectSettingsIntegrationsPanel projectId={route.params.projectId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    gap: 14,
  },
  logo: { width: 42, height: 42 },
  info: { flex: 1, gap: 4 },
});
