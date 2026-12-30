import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import { HomeTabs } from './HomeTabs';

// Auth & Onboarding
import { SplashGateScreen } from '../screens/auth/SplashGateScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { SignInScreen } from '../screens/auth/SignInScreen';
import { SignInSelfHostedScreen } from '../screens/auth/SignInSelfHostedScreen';
import { SignUpScreen } from '../screens/auth/SignUpScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { SetupProfileScreen } from '../screens/auth/SetupProfileScreen';
import { SetupWorkspaceScreen } from '../screens/auth/SetupWorkspaceScreen';
import { InviteCoWorkersScreen } from '../screens/auth/InviteCoWorkersScreen';
import { JoinWorkspacesScreen } from '../screens/auth/JoinWorkspacesScreen';

// Projects & Issues
import { ProjectsScreen } from '../screens/main/ProjectsScreen';
import { ProjectDetailScreen } from '../screens/projects/ProjectDetailScreen';
import { CreateProjectScreen } from '../screens/projects/CreateProjectScreen';
import { CreateIssueScreen } from '../screens/projects/CreateIssueScreen';
import { IssueDetailScreen } from '../screens/projects/IssueDetailScreen';
import { ArchivedIssuesScreen } from '../screens/projects/ArchivedIssuesScreen';

// Cycles, Modules, Pages, Views
import { CreateCycleScreen } from '../screens/projects/cycles/CreateCycleScreen';
import { CycleDetailScreen } from '../screens/projects/cycles/CycleDetailScreen';
import { CreateModuleScreen } from '../screens/projects/modules/CreateModuleScreen';
import { ModuleDetailScreen } from '../screens/projects/modules/ModuleDetailScreen';
import { CreatePageScreen } from '../screens/projects/pages/CreatePageScreen';
import { PageDetailScreen } from '../screens/projects/pages/PageDetailScreen';
import { CreateViewScreen } from '../screens/projects/views/CreateViewScreen';
import { ViewDetailScreen } from '../screens/projects/views/ViewDetailScreen';

// Project Settings
import { ProjectSettingsHubScreen } from '../screens/projects/settings/ProjectSettingsHubScreen';
import { ProjectSettingsGeneralScreen } from '../screens/projects/settings/ProjectSettingsGeneralScreen';
import { ProjectSettingsControlScreen } from '../screens/projects/settings/ProjectSettingsControlScreen';
import { ProjectSettingsFeaturesScreen } from '../screens/projects/settings/ProjectSettingsFeaturesScreen';
import { ProjectSettingsStatesScreen } from '../screens/projects/settings/ProjectSettingsStatesScreen';
import { CreateStateScreen } from '../screens/projects/settings/CreateStateScreen';
import { ProjectSettingsLabelsScreen } from '../screens/projects/settings/ProjectSettingsLabelsScreen';
import { CreateLabelScreen } from '../screens/projects/settings/CreateLabelScreen';
import { ProjectSettingsEstimatesScreen } from '../screens/projects/settings/ProjectSettingsEstimatesScreen';
import { ProjectSettingsIntegrationsScreen } from '../screens/projects/settings/ProjectSettingsIntegrationsScreen';
import { ProjectSettingsAutomationsScreen } from '../screens/projects/settings/ProjectSettingsAutomationsScreen';

// Chat
import { ChatDetailScreen } from '../screens/chat/ChatDetailScreen';
import { ChatInfoScreen } from '../screens/chat/ChatInfoScreen';

// Worklog
import { WorklogListScreen } from '../screens/worklog/WorklogListScreen';
import { WorklogDetailScreen } from '../screens/worklog/WorklogDetailScreen';

// Profile, Workspace, Settings & Inbox Extra
import { ProfileDetailScreen } from '../screens/settings/ProfileDetailScreen';
import { ManageAccountScreen } from '../screens/settings/ManageAccountScreen';
import { UserProfileScreen } from '../screens/settings/UserProfileScreen';
import { MemberProfileScreen } from '../screens/settings/MemberProfileScreen';
import { WorkspaceGeneralScreen } from '../screens/settings/WorkspaceGeneralScreen';
import { WorkspaceMembersScreen } from '../screens/settings/WorkspaceMembersScreen';
import { InviteMembersScreen } from '../screens/settings/InviteMembersScreen';
import { WorkspaceInvitesScreen } from '../screens/settings/WorkspaceInvitesScreen';
import { ActivityScreen } from '../screens/settings/ActivityScreen';
import { BillingPlansScreen } from '../screens/settings/BillingPlansScreen';
import { IntegrationsScreen } from '../screens/settings/IntegrationsScreen';
import { ExportsScreen } from '../screens/settings/ExportsScreen';
import { ImportExportScreen } from '../screens/settings/ImportExportScreen';
import { JiraImportScreen } from '../screens/settings/JiraImportScreen';
import { ThemePreferencesScreen } from '../screens/settings/ThemePreferencesScreen';
import { CustomThemeScreen } from '../screens/settings/CustomThemeScreen';
import { NotificationExtraScreen } from '../screens/main/NotificationExtraScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="Splash" component={SplashGateScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="SignIn" component={SignInScreen} />
      <Stack.Screen name="SignInSelfHosted" component={SignInSelfHostedScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="SetupProfile" component={SetupProfileScreen} />
      <Stack.Screen name="SetupWorkspace" component={SetupWorkspaceScreen} />
      <Stack.Screen name="InviteCoWorkers" component={InviteCoWorkersScreen} />
      <Stack.Screen name="JoinWorkspaces" component={JoinWorkspacesScreen} />
      <Stack.Screen name="HomeTabs" component={HomeTabs} />

      <Stack.Screen name="Projects" component={ProjectsScreen} />
      <Stack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
      <Stack.Screen name="CreateProject" component={CreateProjectScreen} />
      <Stack.Screen name="CreateIssue" component={CreateIssueScreen} />
      <Stack.Screen name="IssueDetail" component={IssueDetailScreen} />
      <Stack.Screen name="ArchivedIssues" component={ArchivedIssuesScreen} />
      <Stack.Screen name="CreateCycle" component={CreateCycleScreen} />
      <Stack.Screen name="CycleDetail" component={CycleDetailScreen} />
      <Stack.Screen name="CreateModule" component={CreateModuleScreen} />
      <Stack.Screen name="ModuleDetail" component={ModuleDetailScreen} />
      <Stack.Screen name="CreatePage" component={CreatePageScreen} />
      <Stack.Screen name="PageDetail" component={PageDetailScreen} />
      <Stack.Screen name="CreateView" component={CreateViewScreen} />
      <Stack.Screen name="ViewDetail" component={ViewDetailScreen} />

      <Stack.Screen name="ProjectSettings" component={ProjectSettingsHubScreen} />
      <Stack.Screen name="ProjectSettingsGeneral" component={ProjectSettingsGeneralScreen} />
      <Stack.Screen name="ProjectSettingsControl" component={ProjectSettingsControlScreen} />
      <Stack.Screen name="ProjectSettingsFeatures" component={ProjectSettingsFeaturesScreen} />
      <Stack.Screen name="ProjectSettingsStates" component={ProjectSettingsStatesScreen} />
      <Stack.Screen name="CreateState" component={CreateStateScreen} />
      <Stack.Screen name="ProjectSettingsLabels" component={ProjectSettingsLabelsScreen} />
      <Stack.Screen name="CreateLabel" component={CreateLabelScreen} />
      <Stack.Screen name="ProjectSettingsEstimates" component={ProjectSettingsEstimatesScreen} />
      <Stack.Screen
        name="ProjectSettingsIntegrations"
        component={ProjectSettingsIntegrationsScreen}
      />
      <Stack.Screen
        name="ProjectSettingsAutomations"
        component={ProjectSettingsAutomationsScreen}
      />

      <Stack.Screen
        name="ChatDetail"
        component={ChatDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          animationDuration: 260,
        }}
      />
      <Stack.Screen
        name="ChatInfo"
        component={ChatInfoScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          animationDuration: 260,
        }}
      />

      <Stack.Screen name="WorklogList" component={WorklogListScreen} />
      <Stack.Screen name="WorklogDetail" component={WorklogDetailScreen} />

      <Stack.Screen name="ProfileDetail" component={ProfileDetailScreen} />
      <Stack.Screen name="ManageAccount" component={ManageAccountScreen} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
      <Stack.Screen name="MemberProfile" component={MemberProfileScreen} />
      <Stack.Screen name="WorkspaceGeneral" component={WorkspaceGeneralScreen} />
      <Stack.Screen name="WorkspaceMembers" component={WorkspaceMembersScreen} />
      <Stack.Screen name="InviteMembers" component={InviteMembersScreen} />
      <Stack.Screen name="WorkspaceInvites" component={WorkspaceInvitesScreen} />
      <Stack.Screen name="Activity" component={ActivityScreen} />
      <Stack.Screen name="BillingPlans" component={BillingPlansScreen} />
      <Stack.Screen name="Integrations" component={IntegrationsScreen} />
      <Stack.Screen name="Exports" component={ExportsScreen} />
      <Stack.Screen name="ImportExport" component={ImportExportScreen} />
      <Stack.Screen name="JiraImport" component={JiraImportScreen} />
      <Stack.Screen name="ThemePreferences" component={ThemePreferencesScreen} />
      <Stack.Screen name="CustomTheme" component={CustomThemeScreen} />
      <Stack.Screen name="NotificationExtra" component={NotificationExtraScreen} />
    </Stack.Navigator>
  );
};
