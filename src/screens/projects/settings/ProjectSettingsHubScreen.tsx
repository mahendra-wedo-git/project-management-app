import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppBottomSheet } from '../../../components/AppBottomSheet';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Search, Trash2, X } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../../store/hooks';
import {
  inviteToProject,
  updateProjectMember,
} from '../../../store/slices/projectsSlice';
import { showToast } from '../../../store/slices/uiSlice';
import { CRUD, ToastType } from '../../../types/enums';
import { WORKSPACE_ROLE_LEVELS } from '../../../utils/issueNormalizer';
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
import { RoleBadge } from '../../../components/RoleBadge';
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
  const [memberSearch, setMemberSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const memberIds = new Set(projectMembers.map(m => m.member?.id));
  const availableToAdd = workspaceMembers.filter(
    wm => wm.member?.id && !memberIds.has(wm.member.id),
  );

  const filteredProjectMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return projectMembers;
    return projectMembers.filter(pm => {
      const fullName = `${pm.member?.first_name || ''} ${pm.member?.last_name || ''}`.toLowerCase();
      const display = String(pm.member?.display_name || '').toLowerCase();
      const email = String(pm.member?.email || '').toLowerCase();
      return fullName.includes(q) || display.includes(q) || email.includes(q);
    });
  }, [projectMembers, memberSearch]);

  // Theme tokens synced with Timely global palette
  const listCanvasBg = theme.isDark
    ? theme.primaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const cardBg = theme.isDark
    ? theme.secondaryBackgroundDefaultColor
    : theme.primaryBackgroundDefaultColor;
  const subtleBg = theme.isDark
    ? theme.tertiaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const deleteBg = theme.isDark
    ? 'rgba(220, 62, 62, 0.16)'
    : theme.errorBackgroundColor;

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
    <View style={[styles.flex, { backgroundColor: listCanvasBg }]}>
      {/* Search Bar */}
      <View
        style={[
          styles.searchWrap,
          {
            backgroundColor: theme.primaryBackgroundDefaultColor,
            borderBottomColor: theme.borderSubtle01Color,
          },
        ]}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: searchFocused
                ? theme.primaryBackgroundDefaultColor
                : subtleBg,
              borderColor: searchFocused
                ? theme.primaryColour
                : theme.borderSubtle01Color,
            },
          ]}>
          <Search
            size={15.5}
            strokeWidth={2}
            color={searchFocused ? theme.primaryColour : theme.tertiaryTextColor}
          />
          <TextInput
            value={memberSearch}
            onChangeText={setMemberSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search project members..."
            placeholderTextColor={theme.placeholderTextColor}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: theme.primaryTextColor }]}
          />
          {memberSearch.length > 0 ? (
            <TouchableOpacity hitSlop={8} onPress={() => setMemberSearch('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.membersList}
        keyboardShouldPersistTaps="handled">
        {filteredProjectMembers.length === 0 ? (
          <EmptyState
            title="No matching members"
            description={
              memberSearch.trim()
                ? 'Try adjusting your search query.'
                : 'No members in this project yet.'
            }
          />
        ) : (
          filteredProjectMembers.map((pm, idx) => {
            const name =
              pm.member?.display_name ||
              `${pm.member?.first_name || ''} ${pm.member?.last_name || ''}`.trim() ||
              pm.member?.email ||
              'Member';
            const memberRoleCode = Number(pm.role ?? 0);
            const isMe = pm.member?.id === currentUserId;
            const canRemove =
              canRemoveProjectMember(
                effectiveProjectRole,
                memberRoleCode,
                isMe,
              ) && Boolean(pm.id);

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
                    theme.isDark ? styles.cardDark : styles.cardLight,
                    {
                      backgroundColor: cardBg,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <Avatar
                    name={name}
                    uri={pm.member?.avatar_url || pm.member?.avatar}
                    size={42}
                  />
                  <View style={styles.memberInfo}>
                    <View style={styles.nameRow}>
                      <CustomText
                        variant="Small"
                        fontSize={14.5}
                        weight="Semibold"
                        numberOfLines={1}
                        color={theme.primaryTextColor}
                        style={styles.nameText}>
                        {name}
                      </CustomText>
                      {isMe ? (
                        <View
                          style={[
                            styles.youPill,
                            {
                              backgroundColor:
                                theme.secondaryBackgroundActiveColor,
                              borderColor: theme.borderPrimaryColor,
                            },
                          ]}>
                          <CustomText
                            variant="XSmall"
                            fontSize={10}
                            weight="Semibold"
                            overrideColor
                            color={theme.textPrimaryAccentColor}>
                            You
                          </CustomText>
                        </View>
                      ) : null}
                    </View>
                    {pm.member?.email ? (
                      <CustomText
                        variant="XSmall"
                        fontSize={12}
                        numberOfLines={1}
                        color={theme.secondaryTextColor}>
                        {pm.member.email}
                      </CustomText>
                    ) : null}
                  </View>

                  <View style={styles.memberRight}>
                    <RoleBadge role={memberRoleCode} />
                    {canRemove ? (
                      <AnimatedScalePressable
                        scaleTo={0.86}
                        hitSlop={8}
                        onPress={() =>
                          pm.id &&
                          handleRemoveMember(pm.id, name, memberRoleCode, isMe)
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${name}`}
                        style={[
                          styles.deleteIconBtn,
                          {
                            backgroundColor: deleteBg,
                            borderColor: theme.borderErrorColor,
                          },
                        ]}>
                        <Trash2 size={14.5} color={theme.textErrorColor} />
                      </AnimatedScalePressable>
                    ) : null}
                  </View>
                </View>
              </AnimatedListItem>
            );
          })
        )}
      </ScrollView>

      {isAdmin ? (
        <AnimatedScalePressable
          scaleTo={0.9}
          onPress={() => setInviteModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Add member to project"
          style={[
            styles.fab,
            {
              backgroundColor: theme.primaryColour,
              shadowColor: theme.primaryColour,
            },
          ]}>
          <Plus size={24} strokeWidth={2.3} color="#FFFFFF" />
        </AnimatedScalePressable>
      ) : null}

      <AppBottomSheet
        visible={inviteModalVisible}
        onClose={() => setInviteModalVisible(false)}
        title="Add Workspace Member"
        subtitle="Select a teammate to add to this project."
        snapPoints={['65%']}>
        {availableToAdd.length === 0 ? (
          <View style={styles.emptyAvail}>
            <CustomText variant="Small" color={theme.tertiaryTextColor}>
              All workspace members are already in this project.
            </CustomText>
          </View>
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
                scaleTo={0.985}
                onPress={() => wm.member?.id && handleAddMember(wm.member.id)}
                style={[
                  styles.availRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <Avatar
                  name={name}
                  uri={wm.member?.avatar_url || wm.member?.avatar}
                  size={38}
                />
                <View style={styles.availInfo}>
                  <CustomText
                    variant="Small"
                    fontSize={14}
                    weight="Semibold"
                    numberOfLines={1}
                    color={theme.primaryTextColor}>
                    {name}
                  </CustomText>
                  {wm.member?.email ? (
                    <CustomText
                      variant="XSmall"
                      fontSize={11.5}
                      numberOfLines={1}
                      color={theme.secondaryTextColor}>
                      {wm.member.email}
                    </CustomText>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.addPill,
                    {
                      backgroundColor: theme.secondaryBackgroundActiveColor,
                      borderColor: theme.borderPrimaryColor,
                    },
                  ]}>
                  <Plus
                    size={13}
                    strokeWidth={2.4}
                    color={theme.textPrimaryAccentColor}
                  />
                  <CustomText
                    variant="XSmall"
                    fontSize={12}
                    weight="Semibold"
                    overrideColor
                    color={theme.textPrimaryAccentColor}>
                    Add
                  </CustomText>
                </View>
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
  searchWrap: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  membersList: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 96,
    gap: 10,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  cardLight: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardDark: {
    shadowOpacity: 0,
    elevation: 0,
  },
  memberInfo: { flex: 1, gap: 2, minWidth: 0 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nameText: { flexShrink: 1 },
  youPill: {
    paddingHorizontal: 6.5,
    paddingVertical: 1.5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  memberRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  deleteIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  emptyAvail: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  availInfo: { flex: 1, gap: 2, minWidth: 0 },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
