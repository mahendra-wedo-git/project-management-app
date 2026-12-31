import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Trash2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  inviteToProject,
  updateProjectMember,
} from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import {
  WORKSPACE_ROLE_LEVELS,
  workspaceRoleLabel,
} from '../../../utils/issueNormalizer';
import {
  canAccessAnyProjectSettings,
  canEditProjectSettings,
  canRemoveProjectMember,
  canViewProjectSettings,
  resolveRoleLevel,
  type ProjectSettingsSection,
} from '../../../utils/permissions';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { Avatar } from '../../../components/Avatar';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomText } from '../../../components/CustomText';
import { EmptyState } from '../../../components/EmptyState';
import { SwipeableTabs } from '../../../components/SwipeableTabs';
import { ProjectSettingsAutomationsPanel } from './ProjectSettingsAutomationsScreen';
import { ProjectSettingsControlPanel } from './ProjectSettingsControlScreen';
import { ProjectSettingsEstimatesPanel } from './ProjectSettingsEstimatesScreen';
import { ProjectSettingsFeaturesPanel } from './ProjectSettingsFeaturesScreen';
import { ProjectSettingsGeneralPanel } from './ProjectSettingsGeneralScreen';
import { ProjectSettingsIntegrationsPanel } from './ProjectSettingsIntegrationsScreen';
import { ProjectSettingsLabelsPanel } from './ProjectSettingsLabelsScreen';
import { ProjectSettingsStatesPanel } from './ProjectSettingsStatesScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'ProjectSettings'>;

const SETTINGS_TAB_DEFS: ReadonlyArray<{
  key: ProjectSettingsSection;
  label: string;
}> = [
  { key: 'general', label: 'General' },
  { key: 'control', label: 'Control' },
  { key: 'members', label: 'Members' },
  { key: 'features', label: 'Features' },
  { key: 'states', label: 'States' },
  { key: 'labels', label: 'Labels' },
  { key: 'integrations', label: 'Integrations' },
  { key: 'estimates', label: 'Estimates' },
  { key: 'automations', label: 'Automations' },
];

export const ProjectSettingsHubScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const role = useAppSelector(s => s.projects.role);
  const rawRole = useAppSelector(s => s.projects.rawRole);
  const effectiveProjectRole = resolveRoleLevel(rawRole, role);
  const hasSettingsAccess = canAccessAnyProjectSettings(effectiveProjectRole);
  const canEditMembers = canEditProjectSettings(effectiveProjectRole, 'members');
  const isAdmin = canEditMembers;

  const [selectedTab, setSelectedTab] = useState<number>(0);
  const [inviteModalVisible, setInviteModalVisible] = useState(false);

  const memberIds = new Set(projectMembers.map(m => m.member?.id));
  const availableToAdd = workspaceMembers.filter(
    wm => wm.member?.id && !memberIds.has(wm.member.id),
  );

  const handleAddMember = async (memberId: string) => {
    if (!slug || !isAdmin) return;
    const res = await dispatch(
      inviteToProject({
        slug,
        projectId,
        members: [{ member_id: memberId, role: WORKSPACE_ROLE_LEVELS.EMPLOYEE }],
      }),
    );
    if (inviteToProject.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Member added to project', type: ToastType.success }));
      setInviteModalVisible(false);
    }
  };

  const handleRemoveMember = (
    memberRecordId: string,
    name: string,
    targetRoleCode: number,
    isSelf: boolean,
  ) => {
    if (!canRemoveProjectMember(effectiveProjectRole, targetRoleCode, isSelf)) {
      return;
    }
    Alert.alert('Remove Member', `Remove ${name} from this project?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(
            updateProjectMember({
              slug,
              projectId,
              memberId: memberRecordId,
              method: CRUD.delete,
            }),
          );
        },
      },
    ]);
  };

  const renderMembersTab = () => (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.membersList}>
        {projectMembers.map((pm, idx) => {
          const name =
            pm.member?.display_name ||
            `${pm.member?.first_name || ''} ${pm.member?.last_name || ''}`.trim() ||
            pm.member?.email ||
            'Member';
          const memberRoleCode = Number(pm.role ?? 0);
          const isMe = pm.member?.id === currentUserId;
          return (
            <AnimatedListItem
              key={pm.id}
              index={idx}
              staggerMs={32}
              maxStaggerIndex={9}
              translateY={10}>
              <View
                style={[
                  styles.memberCard,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <Avatar
                  name={name}
                  uri={pm.member?.avatar_url || pm.member?.avatar}
                  size={36}
                />
                <View style={styles.memberInfo}>
                  <CustomText variant="Medium" weight="Medium">
                    {name}
                    {isMe ? ' (You)' : ''}
                  </CustomText>
                  <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                    {pm.member?.email || ''}
                  </CustomText>
                </View>
                <View
                  style={[styles.roleBadge, { borderColor: theme.borderSubtle01Color }]}>
                  <CustomText variant="XSmall">{workspaceRoleLabel(memberRoleCode)}</CustomText>
                </View>
                {canRemoveProjectMember(
                  effectiveProjectRole,
                  memberRoleCode,
                  isMe,
                ) && pm.id ? (
                  <AnimatedScalePressable
                    scaleTo={0.86}
                    onPress={() =>
                      pm.id &&
                      handleRemoveMember(pm.id, name, memberRoleCode, isMe)
                    }
                    style={styles.iconBtn}>
                    <Trash2 size={16} color={theme.textErrorColor} />
                  </AnimatedScalePressable>
                ) : null}
              </View>
            </AnimatedListItem>
          );
        })}
      </ScrollView>

      {isAdmin ? (
        <AnimatedScalePressable
          scaleTo={0.9}
          onPress={() => setInviteModalVisible(true)}
          style={[styles.fab, { backgroundColor: theme.primaryColour }]}>
          <Plus size={22} color="#FFFFFF" />
        </AnimatedScalePressable>
      ) : null}

      <AppBottomSheet
        visible={inviteModalVisible}
        onClose={() => setInviteModalVisible(false)}
        title="Add Workspace Member"
        snapPoints={['65%']}>
        {availableToAdd.length === 0 ? (
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            All workspace members are already in this project.
          </CustomText>
        ) : (
          availableToAdd.map(wm => {
            const name =
              wm.member?.display_name ||
              `${wm.member?.first_name || ''} ${wm.member?.last_name || ''}`.trim() ||
              wm.member?.email ||
              'Member';
            return (
              <AnimatedScalePressable
                key={wm.id}
                scaleTo={0.98}
                onPress={() => wm.member?.id && handleAddMember(wm.member.id)}
                style={[
                  styles.availRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <Avatar
                  name={name}
                  uri={wm.member?.avatar_url || wm.member?.avatar}
                  size={30}
                />
                <CustomText variant="Medium" style={styles.availName}>
                  {name}
                </CustomText>
                <CustomText
                  variant="Small"
                  weight="Semibold"
                  color={theme.primaryColour}>
                  Add
                </CustomText>
              </AnimatedScalePressable>
            );
          })
        )}
      </AppBottomSheet>
    </View>
  );

  const visibleTabs = SETTINGS_TAB_DEFS.filter(def =>
    canViewProjectSettings(effectiveProjectRole, def.key),
  );

  const safeTabIndex =
    visibleTabs.length > 0 ? Math.min(selectedTab, visibleTabs.length - 1) : 0;

  const renderPanel = (key: ProjectSettingsSection) => {
    switch (key) {
      case 'general':
        return <ProjectSettingsGeneralPanel key="general" projectId={projectId} />;
      case 'control':
        return <ProjectSettingsControlPanel key="control" projectId={projectId} />;
      case 'members':
        return (
          <View key="members" style={styles.flex}>
            {renderMembersTab()}
          </View>
        );
      case 'features':
        return <ProjectSettingsFeaturesPanel key="features" projectId={projectId} />;
      case 'states':
        return <ProjectSettingsStatesPanel key="states" projectId={projectId} />;
      case 'labels':
        return <ProjectSettingsLabelsPanel key="labels" projectId={projectId} />;
      case 'integrations':
        return (
          <ProjectSettingsIntegrationsPanel key="integrations" projectId={projectId} />
        );
      case 'estimates':
        return <ProjectSettingsEstimatesPanel key="estimates" projectId={projectId} />;
      case 'automations':
        return (
          <ProjectSettingsAutomationsPanel key="automations" projectId={projectId} />
        );
      default:
        return null;
    }
  };

  if (!hasSettingsAccess || visibleTabs.length === 0) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <CustomAppBar
          title="Settings"
          leftIcon="close"
          onLeftPress={() => navigation.goBack()}
        />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to access settings for this project."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title="Settings"
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />

      <SwipeableTabs
        tabs={visibleTabs}
        activeIndex={safeTabIndex}
        onChangeIndex={setSelectedTab}
        scrollableTabBar
        lazy
        showTabBar={visibleTabs.length > 1}>
        {visibleTabs.map(tab => renderPanel(tab.key))}
      </SwipeableTabs>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  tabBar: { borderBottomWidth: 1 },
  tabBarContent: { paddingHorizontal: 12, gap: 18 },
  tabItem: { paddingVertical: 11, paddingHorizontal: 4 },
  membersList: { padding: 16, gap: 10, paddingBottom: 90 },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  memberInfo: { flex: 1, gap: 2 },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
  iconBtn: { padding: 4 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '75%',
  },
  availList: { maxHeight: 300 },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  availName: { flex: 1 },
});
