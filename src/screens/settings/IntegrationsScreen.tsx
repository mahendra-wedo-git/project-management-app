import React, { useEffect } from 'react';
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ImageAssets } from '../../assets';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { fetchWorkspaceIntegrations } from '../../store/slices/workspaceSlice';
import {
  canViewWorkspaceSettings,
  resolveRoleLevel,
} from '../../utils/permissions';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';

type Props = NativeStackScreenProps<RootStackParamList, 'Integrations'>;

export const IntegrationsScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const role = useAppSelector(s => s.workspace.role);
  const rawRole = useAppSelector(s => s.workspace.rawRole);
  const hasIntegrationsAccess = canViewWorkspaceSettings(
    resolveRoleLevel(rawRole, role),
    'integrations',
  );
  const webUrl = useAppSelector(s => s.config.data.webUrl || 'https://app.plane.so');
  const workspaceIntegrations = useAppSelector(s => s.workspace.workspaceIntegrations);

  useEffect(() => {
    if (slug && hasIntegrationsAccess) dispatch(fetchWorkspaceIntegrations(slug));
  }, [dispatch, slug, hasIntegrationsAccess]);

  if (!hasIntegrationsAccess) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar title="Integrations" onLeftPress={() => navigation.goBack()} />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to access workspace integrations."
        />
      </SafeAreaView>
    );
  }

  const hasSlack = workspaceIntegrations.some((i: any) => i?.integration === 'slack');
  const hasGithub = workspaceIntegrations.some((i: any) => i?.integration === 'github');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Integrations" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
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
            <View style={styles.titleRow}>
              <CustomText variant="H6" weight="Semibold">
                Slack
              </CustomText>
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={hasSlack ? theme.textSuccessColor : theme.placeholderTextColor}>
                {hasSlack ? 'Installed' : 'Not connected'}
              </CustomText>
            </View>
            <CustomText variant="Small" color={theme.secondaryTextColor}>
              Get instant issue updates and create issues right from Slack channels.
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
          <Image source={ImageAssets.githubLogo} style={styles.logo} resizeMode="contain" />
          <View style={styles.info}>
            <View style={styles.titleRow}>
              <CustomText variant="H6" weight="Semibold">
                GitHub
              </CustomText>
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={hasGithub ? theme.textSuccessColor : theme.placeholderTextColor}>
                {hasGithub ? 'Installed' : 'Not connected'}
              </CustomText>
            </View>
            <CustomText variant="Small" color={theme.secondaryTextColor}>
              Sync issues, pull requests, and state transitions with your GitHub repositories.
            </CustomText>
          </View>
        </View>

        <CustomButton
          text="Configure OAuth Integrations on Web"
          filled={false}
          onPress={() => Linking.openURL(`${webUrl}/${slug}/settings/integrations`)}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 14 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    gap: 14,
  },
  logo: { width: 42, height: 42 },
  info: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
