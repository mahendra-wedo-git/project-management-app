import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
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
import { CRUD, Role, ToastType } from '../../../types/enums';
import { parseRole } from '../../../utils/issueNormalizer';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../../components/AnimatedListPrimitives';
import { Avatar } from '../../../components/Avatar';
import { CustomAppBar } from '../../../components/CustomAppBar';
import { CustomButton } from '../../../components/CustomButton';
import { CustomText } from '../../../components/CustomText';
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

const SETTINGS_TABS = [
  'General',
  'Control',
  'Members',
  'Features',
  'States',
  'Labels',
  'Integrations',
  'Estimates',
  'Automations',
] as const;

const roleLabel = (r: Role) => {
  switch (r) {
    case Role.admin:
      return 'Admin';
    case Role.member:
      return 'Member';
    case Role.guest:
      return 'Guest';
    default:
      return 'Viewer';
  }
};

export const ProjectSettingsHubScreen: React.FC<Props> = ({ navigation, route }) => {
  const { projectId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const role = useAppSelector(s => s.projects.role);
  const isAdmin = role === Role.admin;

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
        members: [{ member_id: memberId, role: 15 }],
      }),
    );
    if (inviteToProject.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Member added to project', type: ToastType.success }));
      setInviteModalVisible(false);
    }
  };

  const handleCycleRole = async (memberRecordId: string, currentRole: Role) => {
    if (!slug || !isAdmin) return;
    const nextRole =
      currentRole === Role.admin ? 15 : currentRole === Role.member ? 10 : 20;
    await dispatch(
      updateProjectMember({
        slug,
        projectId,
        memberId: memberRecordId,
        role: nextRole,
        method: CRUD.update,
      }),
    );
  };

  const handleRemoveMember = (memberRecordId: string, name: string) => {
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
          const memberRole = parseRole(pm.role);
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
                <AnimatedScalePressable
                  scaleTo={0.94}
                  disabled={!isAdmin || isMe || !pm.id}
                  onPress={() => pm.id && handleCycleRole(pm.id, memberRole)}
                  style={[styles.roleBadge, { borderColor: theme.borderSubtle01Color }]}>
                  <CustomText variant="XSmall">{roleLabel(memberRole)}</CustomText>
                </AnimatedScalePressable>
                {isAdmin && !isMe && pm.id ? (
                  <AnimatedScalePressable
                    scaleTo={0.86}
                    onPress={() => pm.id && handleRemoveMember(pm.id, name)}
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

      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            <CustomText variant="H6" weight="Semibold">
              Add Workspace Member
            </CustomText>
            <ScrollView style={styles.availList}>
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
                      <CustomText variant="Small" color={theme.primaryColour}>
                        Add
                      </CustomText>
                    </AnimatedScalePressable>
                  );
                })
              )}
            </ScrollView>
            <CustomButton
              text="Close"
              filled={false}
              onPress={() => setInviteModalVisible(false)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );

  const visibleTabs = (role === Role.admin ? SETTINGS_TABS : ['General']).map(
    label => ({
      key: label.toLowerCase(),
      label,
    }),
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title="Settings"
        leftIcon="close"
        onLeftPress={() => navigation.goBack()}
      />

      <SwipeableTabs
        tabs={visibleTabs}
        activeIndex={selectedTab}
        onChangeIndex={setSelectedTab}
        scrollableTabBar
        lazy
        showTabBar={visibleTabs.length > 1}>
        {[
          <ProjectSettingsGeneralPanel key="general" projectId={projectId} />,
          <ProjectSettingsControlPanel key="control" projectId={projectId} />,
          <View key="members" style={styles.flex}>
            {renderMembersTab()}
          </View>,
          <ProjectSettingsFeaturesPanel key="features" projectId={projectId} />,
          <ProjectSettingsStatesPanel key="states" projectId={projectId} />,
          <ProjectSettingsLabelsPanel key="labels" projectId={projectId} />,
          <ProjectSettingsIntegrationsPanel key="integrations" projectId={projectId} />,
          <ProjectSettingsEstimatesPanel key="estimates" projectId={projectId} />,
          <ProjectSettingsAutomationsPanel key="automations" projectId={projectId} />,
        ].slice(0, visibleTabs.length)}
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
