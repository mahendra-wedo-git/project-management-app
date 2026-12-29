import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, Plus, Settings, UserPlus } from 'lucide-react-native';
import type { RootStackParamList } from '../navigation/types';
import { AnimatedScalePressable } from '../components/AnimatedListPrimitives';
import { MemberAvatar } from '../components/Avatar';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { CustomText } from '../components/CustomText';
import { switchActiveWorkspace } from '../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import { Role } from '../types/enums';
import type { WorkspaceModel } from '../types/models';
import { BorderRadius, BorderWidth, Spacing } from '../theme/tokens';
import {
  WORKSPACE_ROLE_LEVELS,
  workspaceRoleLabel,
} from '../utils/issueNormalizer';

interface WorkspaceSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateWorkspace: () => void;
}

const SETTINGS_ALLOWED_ROLES: number[] = [
  WORKSPACE_ROLE_LEVELS.ADMIN,
  WORKSPACE_ROLE_LEVELS.MANAGER,
  WORKSPACE_ROLE_LEVELS.TEAM_LEAD,
  WORKSPACE_ROLE_LEVELS.EMPLOYEE,
];

const INVITE_ALLOWED_ROLES: number[] = [
  WORKSPACE_ROLE_LEVELS.ADMIN,
  WORKSPACE_ROLE_LEVELS.MANAGER,
];

function formatMemberCount(count: number): string {
  return count === 1 ? '1 Member' : `${count} Members`;
}

export const WorkspaceSwitcherSheet: React.FC<WorkspaceSwitcherSheetProps> = ({
  visible,
  onClose,
  onCreateWorkspace,
}) => {
  const dispatch = useAppDispatch();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const theme = useTheme();
  const workspaces = useAppSelector(s => s.workspace.workspaces);
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);
  const currentRole = useAppSelector(s => s.workspace.role);
  const currentRawRole = useAppSelector(s => s.workspace.rawRole);

  // Mirror timely-fronted: always show the active workspace first
  const orderedWorkspaces = useMemo(() => {
    if (!selectedWorkspace?.id) {
      return workspaces;
    }
    const active = workspaces.find(w => w.id === selectedWorkspace.id);
    if (!active) {
      return workspaces;
    }
    return [active, ...workspaces.filter(w => w.id !== selectedWorkspace.id)];
  }, [selectedWorkspace?.id, workspaces]);

  const handleSelect = (ws: WorkspaceModel) => {
    onClose();
    if (ws.id === selectedWorkspace.id) {
      return;
    }
    dispatch(switchActiveWorkspace(ws));
  };

  const handleOpenSettings = () => {
    onClose();
    navigation.navigate('WorkspaceGeneral');
  };

  const handleOpenInviteMembers = () => {
    onClose();
    navigation.navigate('InviteMembers');
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Workspace"
      snapPoints={['55%', '82%']}>
      <View style={styles.list}>
        {orderedWorkspaces.map((ws, index) => {
          const isSelected = ws.id === selectedWorkspace.id;
          const rawRoleValue =
            ws.role !== undefined && ws.role !== null && ws.role > 0
              ? Number(ws.role)
              : isSelected
              ? currentRawRole
              : 0;
          const roleText =
            rawRoleValue > 0
              ? workspaceRoleLabel(rawRoleValue)
              : isSelected && currentRole === Role.admin
              ? 'Admin'
              : isSelected && currentRole === Role.member
              ? 'Member'
              : 'Guest';
          const departmentName =
            rawRoleValue === WORKSPACE_ROLE_LEVELS.ADMIN
              ? ''
              : String(ws.department_name ?? '').trim();
          const showMembers =
            rawRoleValue !== WORKSPACE_ROLE_LEVELS.INTERN &&
            ws.total_members !== undefined &&
            ws.total_members !== null;

          const canOpenSettings =
            SETTINGS_ALLOWED_ROLES.includes(rawRoleValue) ||
            (rawRoleValue === 0 &&
              isSelected &&
              (currentRole === Role.admin || currentRole === Role.member));
          const canInviteMembers =
            INVITE_ALLOWED_ROLES.includes(rawRoleValue) ||
            (rawRoleValue === 0 && isSelected && currentRole === Role.admin);

          return (
            <View
              key={ws.id}
              style={[
                styles.itemCard,
                isSelected && {
                  backgroundColor: theme.isDark
                    ? theme.tertiaryBackgroundDefaultColor
                    : theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle00Color,
                },
              ]}>
              <AnimatedScalePressable
                scaleTo={0.985}
                onPress={() => handleSelect(ws)}
                style={styles.row}>
                <View style={styles.leftRow}>
                  <MemberAvatar
                    avatar={ws.logo}
                    name={ws.name}
                    size={38}
                    index={index}
                    rounded={false}
                    style={styles.logo}
                  />
                  <View style={styles.metaCol}>
                    <CustomText
                      variant="Medium"
                      weight={isSelected ? 'Semibold' : 'Medium'}
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {ws.name}
                    </CustomText>
                    <View style={styles.subtitleRow}>
                      <CustomText
                        variant="XSmall"
                        color={theme.secondaryTextColor}
                        numberOfLines={1}>
                        {roleText}
                      </CustomText>
                      {departmentName ? (
                        <>
                          <View
                            style={[
                              styles.dot,
                              { backgroundColor: theme.tertiaryTextColor },
                            ]}
                          />
                          <CustomText
                            variant="XSmall"
                            color={theme.secondaryTextColor}
                            numberOfLines={1}
                            style={styles.deptText}>
                            {departmentName}
                          </CustomText>
                        </>
                      ) : null}
                      {showMembers ? (
                        <>
                          <View
                            style={[
                              styles.dot,
                              { backgroundColor: theme.tertiaryTextColor },
                            ]}
                          />
                          <CustomText
                            variant="XSmall"
                            color={theme.secondaryTextColor}
                            numberOfLines={1}>
                            {formatMemberCount(Number(ws.total_members ?? 0))}
                          </CustomText>
                        </>
                      ) : null}
                    </View>
                  </View>
                </View>

                {isSelected ? (
                  <Check size={19} color={theme.primaryTextColor} />
                ) : null}
              </AnimatedScalePressable>

              {isSelected && (canOpenSettings || canInviteMembers) ? (
                <View style={styles.actionsRow}>
                  {canOpenSettings ? (
                    <AnimatedScalePressable
                      scaleTo={0.96}
                      onPress={handleOpenSettings}
                      style={[
                        styles.actionChip,
                        {
                          backgroundColor: theme.primaryBackgroundDefaultColor,
                          borderColor: theme.borderSubtle01Color,
                        },
                      ]}>
                      <Settings size={14} color={theme.secondaryTextColor} />
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={theme.primaryTextColor}>
                        Settings
                      </CustomText>
                    </AnimatedScalePressable>
                  ) : null}

                  {canInviteMembers ? (
                    <AnimatedScalePressable
                      scaleTo={0.96}
                      onPress={handleOpenInviteMembers}
                      style={[
                        styles.actionChip,
                        {
                          backgroundColor: theme.primaryBackgroundDefaultColor,
                          borderColor: theme.borderSubtle01Color,
                        },
                      ]}>
                      <UserPlus size={14} color={theme.secondaryTextColor} />
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={theme.primaryTextColor}>
                        Invite members
                      </CustomText>
                    </AnimatedScalePressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <AnimatedScalePressable
        scaleTo={0.98}
        onPress={() => {
          onClose();
          onCreateWorkspace();
        }}
        style={[
          styles.createRow,
          { borderTopColor: theme.borderSubtle01Color },
        ]}>
        <Plus size={18} color={theme.primaryColour} />
        <CustomText
          variant="Medium"
          weight="Medium"
          color={theme.primaryColour}
          style={styles.ml10}>
          Create Workspace
        </CustomText>
      </AnimatedScalePressable>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  list: {
    gap: Spacing[1],
  },
  itemCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: BorderWidth.hairline,
    borderColor: 'transparent',
    paddingHorizontal: Spacing[2.5],
    paddingVertical: Spacing[2.5],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing[2.5],
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  logo: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.md,
    marginRight: Spacing[3],
  },
  metaCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  deptText: {
    flexShrink: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing[2],
    marginTop: Spacing[2.5],
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: Spacing[3],
    borderRadius: BorderRadius.lg,
    borderWidth: BorderWidth.hairline,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Spacing[4],
    marginTop: Spacing[2],
    borderTopWidth: BorderWidth.hairline,
  },
  ml10: {
    marginLeft: 10,
  },
});
