import React, { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, Plus, UserPlus } from 'lucide-react-native';
import type { RootStackParamList } from '../navigation/types';
import { AnimatedScalePressable } from '../components/AnimatedListPrimitives';
import { MemberAvatar } from '../components/Avatar';
import { AppBottomSheet } from '../components/AppBottomSheet';
import {
  SheetSectionLabel,
  getSheetCardSurface,
} from '../components/BottomSheetPrimitives';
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
import {
  canCreateWorkspace,
  resolveRoleLevel,
} from '../utils/permissions';

interface WorkspaceSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateWorkspace: () => void;
}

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
  const effectiveWorkspaceRole = resolveRoleLevel(currentRawRole, currentRole);
  const showCreateWorkspace = canCreateWorkspace(
    effectiveWorkspaceRole,
    workspaces.length,
  );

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

  const handleOpenInviteMembers = () => {
    onClose();
    navigation.navigate('InviteMembers');
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Workspace"
      subtitle="Switch between your workspaces."
      snapPoints={['58%', '84%']}
      footer={
        showCreateWorkspace ? (
          <AnimatedScalePressable
            scaleTo={0.98}
            onPress={() => {
              if (!showCreateWorkspace) return;
              onClose();
              onCreateWorkspace();
            }}
            style={[
              styles.createBtn,
              {
                backgroundColor: theme.isDark
                  ? 'rgba(63, 118, 255, 0.16)'
                  : '#ECF1FF',
              },
            ]}>
            <Plus size={18} strokeWidth={2.2} color={theme.primaryColour} />
            <CustomText
              variant="Medium"
              weight="Semibold"
              overrideColor
              color={theme.primaryColour}>
              Create Workspace
            </CustomText>
          </AnimatedScalePressable>
        ) : undefined
      }>
      <SheetSectionLabel>Your Workspaces</SheetSectionLabel>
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

          const canInviteMembers =
            INVITE_ALLOWED_ROLES.includes(rawRoleValue) ||
            (rawRoleValue === 0 && isSelected && currentRole === Role.admin);

          return (
            <View
              key={ws.id}
              style={[
                styles.itemCard,
                getSheetCardSurface({
                  isDark: theme.isDark,
                  active: isSelected,
                }),
              ]}>
              <AnimatedScalePressable
                scaleTo={0.985}
                onPress={() => handleSelect(ws)}
                style={styles.row}>
                <View style={styles.leftRow}>
                  <MemberAvatar
                    avatar={ws.logo}
                    name={ws.name}
                    size={40}
                    index={index}
                    rounded={false}
                    style={styles.logo}
                  />
                  <View style={styles.metaCol}>
                    <CustomText
                      variant="Medium"
                      weight="Semibold"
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
                              { backgroundColor: theme.placeholderTextColor },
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
                              { backgroundColor: theme.placeholderTextColor },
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
                  <View
                    style={[
                      styles.checkBadge,
                      { backgroundColor: theme.primaryColour },
                    ]}>
                    <Check size={12} strokeWidth={3} color="#FFFFFF" />
                  </View>
                ) : null}
              </AnimatedScalePressable>

              {isSelected && canInviteMembers ? (
                <View style={styles.actionsRow}>
                  <AnimatedScalePressable
                    scaleTo={0.96}
                    onPress={handleOpenInviteMembers}
                    style={[
                      styles.actionChip,
                      {
                        backgroundColor: theme.layer2BackgroundColor,
                        borderColor: theme.isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : 'rgba(15, 23, 42, 0.09)',
                      },
                    ]}>
                    <UserPlus size={14} color={theme.primaryColour} />
                    <CustomText
                      variant="XSmall"
                      weight="Semibold"
                      color={theme.primaryTextColor}>
                      Invite members
                    </CustomText>
                  </AnimatedScalePressable>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  itemCard: {
    borderRadius: BorderRadius.sheetInner,
    paddingHorizontal: Spacing[3.5],
    paddingVertical: Spacing[3],
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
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
    width: 40,
    height: 40,
    borderRadius: 12,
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
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  deptText: {
    flexShrink: 1,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing[2],
    marginTop: Spacing[3],
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: Spacing[3],
    borderRadius: 10,
    borderWidth: BorderWidth.default,
  },
  createBtn: {
    height: 48,
    borderRadius: BorderRadius.sheetControl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
});
