import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  LogOut,
  Plus,
  Search,
  ShieldBan,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  activateWorkspaceMember,
  fetchPendingInvites,
  fetchWorkspaceDepartments,
  fetchWorkspaceMembersDirectory,
  fetchWorkspaces,
  inactiveWorkspaceMember,
  leaveWorkspace,
  removePendingInvite,
  updatePendingInvite,
  updateWorkspaceMember,
} from '../../store/slices/workspaceSlice';
import { CRUD, Role, ToastType } from '../../types/enums';
import type { WorkspaceMember } from '../../types/models';
import {
  WORKSPACE_ROLE_LEVELS,
  WORKSPACE_ROLE_OPTIONS,
} from '../../utils/issueNormalizer';
import {
  canEditWorkspaceSettings,
  canViewWorkspaceSettings,
  resolveRoleLevel,
} from '../../utils/permissions';
import { BorderRadius, BorderWidth, Spacing } from '../../theme/tokens';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { Avatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { RoleBadge } from '../../components/RoleBadge';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import { SwipeableTabs } from '../../components/SwipeableTabs';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceMembers'>;

const SUSPENDED_FILTER = 'suspended';

function getMemberFullName(wm: WorkspaceMember, isMe: boolean): string {
  if (isMe) return 'You';
  const full = `${wm.member?.first_name || ''} ${wm.member?.last_name || ''}`.trim();
  return full || wm.member?.display_name || wm.member?.email || 'Member';
}

function formatJoiningDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const WorkspaceMembersScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const webUrl = useAppSelector(s => s.config.data.webUrl || '');
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const {
    workspaceInvitationsMembers,
    workspaceDepartments,
    role,
    rawRole,
  } = useAppSelector(s => s.workspace);

  // Permissions aligned with timely-fronted (packages/constants/src/user.ts & members/page.tsx)
  const isAdmin =
    rawRole === WORKSPACE_ROLE_LEVELS.ADMIN ||
    (rawRole === 0 && role === Role.admin);
  const isManager = rawRole === WORKSPACE_ROLE_LEVELS.MANAGER;
  const effectiveWorkspaceRole = resolveRoleLevel(rawRole, role);
  const canViewMembers = canViewWorkspaceSettings(
    effectiveWorkspaceRole,
    'members',
  );
  const hasWorkspaceMemberAccess = canEditWorkspaceSettings(
    effectiveWorkspaceRole,
    'members',
  );
  const canViewSuspended = isAdmin || isManager;

  const [tab, setTab] = useState<'members' | 'invites'>('members');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedRoleFilters, setSelectedRoleFilters] = useState<string[]>([]);
  const [showSuspendedOnly, setShowSuspendedOnly] = useState(false);

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [roleTarget, setRoleTarget] = useState<WorkspaceMember | null>(null);
  const [actionTarget, setActionTarget] = useState<WorkspaceMember | null>(null);
  const [inviteRoleTarget, setInviteRoleTarget] = useState<any | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  const appliedRolesParam = useMemo(() => {
    if (canViewSuspended && showSuspendedOnly) {
      return SUSPENDED_FILTER;
    }
    return selectedRoleFilters.join(',');
  }, [canViewSuspended, showSuspendedOnly, selectedRoleFilters]);

  const departmentMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const dept of workspaceDepartments) {
      if (dept?.id && dept?.name) {
        map[String(dept.id)] = String(dept.name);
      }
    }
    return map;
  }, [workspaceDepartments]);

  const loadMembers = useCallback(
    async (opts?: { isRefresh?: boolean }) => {
      if (!slug) {
        setLoading(false);
        return;
      }
      if (opts?.isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await dispatch(
          fetchWorkspaceMembersDirectory({
            slug,
            includeSuspended: canViewSuspended,
            search: debouncedSearch,
            roles: appliedRolesParam,
          }),
        ).unwrap();
        setMembers(res);
      } catch (err) {
        setError(String(err ?? 'Something went wrong, please try again.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dispatch, slug, canViewSuspended, debouncedSearch, appliedRolesParam],
  );

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    if (!slug) return;
    dispatch(fetchWorkspaceDepartments(slug));
    if (hasWorkspaceMemberAccess) {
      dispatch(fetchPendingInvites(slug));
    }
  }, [dispatch, slug, hasWorkspaceMemberAccess]);

  const handleToggleRoleFilter = (filterKey: string) => {
    if (filterKey === 'all') {
      setShowSuspendedOnly(false);
      setSelectedRoleFilters([]);
      return;
    }
    if (filterKey === SUSPENDED_FILTER) {
      setShowSuspendedOnly(prev => !prev);
      setSelectedRoleFilters([]);
      return;
    }
    setShowSuspendedOnly(false);
    setSelectedRoleFilters(prev =>
      prev.includes(filterKey)
        ? prev.filter(item => item !== filterKey)
        : [...prev, filterKey],
    );
  };

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      loadMembers({ isRefresh: true }),
      slug && hasWorkspaceMemberAccess
        ? dispatch(fetchPendingInvites(slug))
        : Promise.resolve(),
    ]);
  }, [loadMembers, dispatch, slug, hasWorkspaceMemberAccess]);

  const handleSelectMemberRole = async (
    target: WorkspaceMember,
    nextRole: number,
  ) => {
    setRoleTarget(null);
    if (!slug || !target.id || !isAdmin || Number(target.role) === nextRole) {
      return;
    }
    const res = await dispatch(
      updateWorkspaceMember({
        slug,
        userId: target.id,
        data: { role: nextRole },
        method: CRUD.update,
      }),
    );
    if (updateWorkspaceMember.fulfilled.match(res)) {
      setMembers(prev =>
        prev.map(m => (m.id === target.id ? { ...m, role: nextRole } : m)),
      );
      dispatch(
        showToast({ message: 'Member role updated', type: ToastType.success }),
      );
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Failed to update member role'),
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleLeaveWorkspace = (target: WorkspaceMember) => {
    setActionTarget(null);
    Alert.alert('Leave Workspace', 'Are you sure you want to leave this workspace?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          if (!slug || !target.member?.id) return;
          const res = await dispatch(leaveWorkspace(slug));
          if (leaveWorkspace.fulfilled.match(res)) {
            await dispatch(fetchWorkspaces({ webUrl }));
            navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });
          } else {
            dispatch(
              showToast({
                message: String(res.payload ?? 'Failed to leave workspace'),
                type: ToastType.failure,
              }),
            );
          }
        },
      },
    ]);
  };

  const handleRemoveMember = (target: WorkspaceMember) => {
    setActionTarget(null);
    const name = getMemberFullName(target, false);
    Alert.alert('Remove Member', `Remove ${name} from this workspace?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!slug || !target.id) return;
          const res = await dispatch(
            updateWorkspaceMember({
              slug,
              userId: target.id,
              method: CRUD.delete,
            }),
          );
          if (updateWorkspaceMember.fulfilled.match(res)) {
            setMembers(prev => prev.filter(m => m.id !== target.id));
            dispatch(
              showToast({ message: 'Member removed', type: ToastType.default }),
            );
          } else {
            dispatch(
              showToast({
                message: String(res.payload ?? 'Failed to remove member'),
                type: ToastType.failure,
              }),
            );
          }
        },
      },
    ]);
  };

  const handleInactivateMember = (target: WorkspaceMember) => {
    setActionTarget(null);
    const name = getMemberFullName(target, false);
    Alert.alert(
      'Inactivate Member',
      `Suspend ${name}'s access to this workspace?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Inactivate',
          style: 'destructive',
          onPress: async () => {
            if (!slug || !target.member?.id) return;
            const res = await dispatch(
              inactiveWorkspaceMember({ slug, userId: target.member.id }),
            );
            if (inactiveWorkspaceMember.fulfilled.match(res)) {
              await loadMembers();
              dispatch(
                showToast({
                  message: 'Member inactivated',
                  type: ToastType.success,
                }),
              );
            } else {
              dispatch(
                showToast({
                  message: String(res.payload ?? 'Failed to inactivate member'),
                  type: ToastType.failure,
                }),
              );
            }
          },
        },
      ],
    );
  };

  const handleActivateMember = (target: WorkspaceMember) => {
    setActionTarget(null);
    const name = getMemberFullName(target, false);
    Alert.alert(
      'Activate Member',
      `Restore ${name}'s access to this workspace?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Activate',
          onPress: async () => {
            if (!slug || !target.id) return;
            const res = await dispatch(
              activateWorkspaceMember({ slug, membershipId: target.id }),
            );
            if (activateWorkspaceMember.fulfilled.match(res)) {
              await loadMembers();
              dispatch(
                showToast({
                  message: 'Member activated',
                  type: ToastType.success,
                }),
              );
            } else {
              dispatch(
                showToast({
                  message: String(res.payload ?? 'Failed to activate member'),
                  type: ToastType.failure,
                }),
              );
            }
          },
        },
      ],
    );
  };

  const handleUpdateInviteRole = async (invite: any, nextRole: number) => {
    setInviteRoleTarget(null);
    if (!slug || !invite?.id || Number(invite.role) === nextRole) return;
    const res = await dispatch(
      updatePendingInvite({
        slug,
        inviteId: invite.id,
        data: { role: nextRole },
      }),
    );
    if (updatePendingInvite.fulfilled.match(res)) {
      dispatch(
        showToast({ message: 'Invitation role updated', type: ToastType.success }),
      );
    } else {
      dispatch(
        showToast({
          message: String(res.payload ?? 'Failed to update invitation role'),
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleCancelInvite = (inviteId: string, email: string) => {
    Alert.alert('Revoke Invite', `Cancel invitation to ${email}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          const res = await dispatch(removePendingInvite({ slug, inviteId }));
          if (removePendingInvite.fulfilled.match(res)) {
            dispatch(
              showToast({
                message: 'Invitation cancelled',
                type: ToastType.default,
              }),
            );
          } else {
            dispatch(
              showToast({
                message: String(res.payload ?? 'Failed to revoke invitation'),
                type: ToastType.failure,
              }),
            );
          }
        },
      },
    ]);
  };

  const filteredInvites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workspaceInvitationsMembers;
    return workspaceInvitationsMembers.filter((inv: any) =>
      String(inv?.email ?? '').toLowerCase().includes(q),
    );
  }, [workspaceInvitationsMembers, searchQuery]);

  const filterChips = useMemo(() => {
    const items = [
      { key: 'all', label: 'All' },
      ...WORKSPACE_ROLE_OPTIONS.map(opt => ({
        key: String(opt.value),
        label: opt.label,
      })),
    ];
    if (canViewSuspended) {
      items.push({ key: SUSPENDED_FILTER, label: 'Suspended' });
    }
    return items;
  }, [canViewSuspended]);

  // Theme tokens synced with Timely global palette
  const headerBg = theme.primaryBackgroundDefaultColor;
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

  const renderMemberRow = ({
    item: wm,
    index,
  }: {
    item: WorkspaceMember;
    index: number;
  }) => {
    const isMe = wm.member?.id === currentUserId;
    const isSuspended = Boolean(wm.is_suspended || wm.is_active === false);
    const fullName = getMemberFullName(wm, isMe);
    const displayName = wm.member?.display_name || '';
    const email = wm.member?.email || '';
    const roleNum = Number(wm.role);
    const deptName = wm.department ? departmentMap[String(wm.department)] : '';
    const joined = formatJoiningDate(
      wm.created_at || (wm.member as any)?.joining_date,
    );

    const canEditRole = isAdmin && !isMe && !isSuspended && Boolean(wm.id);
    const metaParts = [deptName, joined ? `Joined ${joined}` : ''].filter(
      Boolean,
    );

    return (
      <AnimatedListItem index={index} staggerMs={32} maxStaggerIndex={9} translateY={10}>
        <AnimatedScalePressable
          scaleTo={0.985}
          delayLongPress={300}
          onPress={() =>
            wm.member?.id &&
            navigation.navigate('UserProfile', { userId: wm.member.id })
          }
          onLongPress={() => setActionTarget(wm)}
          accessibilityHint="Long press for member actions"
          style={[
            styles.card,
            theme.isDark ? styles.cardDark : styles.cardLight,
            {
              backgroundColor: cardBg,
              borderColor: theme.borderSubtle01Color,
              opacity: isSuspended ? 0.72 : 1,
            },
          ]}>
          <Avatar
            name={displayName || email || fullName}
            uri={wm.member?.avatar_url || wm.member?.avatar}
            size={44}
          />

          <View style={styles.info}>
            <View style={styles.nameRow}>
              <CustomText
                variant="Small"
                fontSize={14.5}
                weight="Semibold"
                numberOfLines={1}
                color={theme.primaryTextColor}
                style={styles.nameText}>
                {fullName}
              </CustomText>
              {isMe ? (
                <View
                  style={[
                    styles.youPill,
                    {
                      backgroundColor: theme.secondaryBackgroundActiveColor,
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
            {email ? (
              <CustomText
                variant="XSmall"
                fontSize={12}
                color={theme.secondaryTextColor}
                numberOfLines={1}>
                {email}
              </CustomText>
            ) : null}
            {metaParts.length > 0 ? (
              <CustomText
                variant="XSmall"
                fontSize={11}
                color={theme.tertiaryTextColor}
                numberOfLines={1}
                style={styles.metaText}>
                {metaParts.join(' · ')}
              </CustomText>
            ) : null}
          </View>

          <View style={styles.rightCol}>
            {isSuspended ? (
              <RoleBadge suspended />
            ) : (
              <AnimatedScalePressable
                scaleTo={0.94}
                disabled={!canEditRole}
                onPress={() => setRoleTarget(wm)}>
                <RoleBadge role={roleNum} showChevron={canEditRole} />
              </AnimatedScalePressable>
            )}
          </View>
        </AnimatedScalePressable>
      </AnimatedListItem>
    );
  };

  const renderSearchAndFilters = (showRoleFilters: boolean) => (
    <View
      style={[
        styles.controlsWrap,
        {
          backgroundColor: headerBg,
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
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          placeholder="Search members..."
          placeholderTextColor={theme.placeholderTextColor}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.searchInput, { color: theme.primaryTextColor }]}
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity hitSlop={8} onPress={() => setSearchQuery('')}>
            <X size={15} color={theme.tertiaryTextColor} />
          </TouchableOpacity>
        ) : null}
      </View>

      {showRoleFilters ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {filterChips.map(chip => {
            const isAll = chip.key === 'all';
            const active = isAll
              ? !showSuspendedOnly && selectedRoleFilters.length === 0
              : chip.key === SUSPENDED_FILTER
              ? showSuspendedOnly
              : selectedRoleFilters.includes(chip.key);
            return (
              <AnimatedScalePressable
                key={chip.key}
                scaleTo={0.94}
                onPress={() => handleToggleRoleFilter(chip.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.primaryColour : subtleBg,
                    borderColor: active
                      ? theme.primaryColour
                      : theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText
                  variant="XSmall"
                  fontSize={12}
                  weight={active ? 'Semibold' : 'Medium'}
                  overrideColor={active}
                  color={active ? '#FFFFFF' : theme.secondaryTextColor}>
                  {chip.label}
                </CustomText>
              </AnimatedScalePressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );

  const renderMembersTab = () => {
    if (error && members.length === 0 && !loading) {
      return (
        <View style={[styles.flex, { backgroundColor: listCanvasBg }]}>
          <ErrorState
            message="Something went wrong, please try again."
            onRetry={() => loadMembers()}
          />
        </View>
      );
    }
    if (loading && members.length === 0) {
      return (
        <View style={[styles.flex, { backgroundColor: listCanvasBg }]}>
          <ShimmerCardList count={6} />
        </View>
      );
    }
    return (
      <FlatList
        data={members}
        keyExtractor={item => item.member?.id || item.id || Math.random().toString()}
        renderItem={renderMemberRow}
        style={{ backgroundColor: listCanvasBg }}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primaryColour}
          />
        }
        ListEmptyComponent={
          <EmptyState
            title="No matching members"
            description={
              debouncedSearch || appliedRolesParam
                ? 'Try adjusting your search or role filters.'
                : 'No members found in this workspace.'
            }
          />
        }
      />
    );
  };

  const renderInvitesTab = () => (
    <ScrollView
      nestedScrollEnabled
      style={{ backgroundColor: listCanvasBg }}
      contentContainerStyle={styles.listContent}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={theme.primaryColour}
        />
      }>
      {filteredInvites.length === 0 ? (
        <EmptyState
          title="No pending invitations"
          description="Invite teammates by email to join this workspace."
          actionLabel={hasWorkspaceMemberAccess ? 'Invite Members' : undefined}
          onActionPress={
            hasWorkspaceMemberAccess
              ? () => navigation.navigate('InviteMembers')
              : undefined
          }
        />
      ) : (
        filteredInvites.map((inv: any, idx: number) => {
          const isRejected = Boolean(inv.responded_at && inv.accepted === false);
          const canEditInviteRole = hasWorkspaceMemberAccess && !isRejected;
          const canRevoke = isAdmin || isManager;
          return (
            <AnimatedListItem
              key={inv.id}
              index={idx}
              staggerMs={32}
              maxStaggerIndex={9}
              translateY={10}>
              <View
                style={[
                  styles.card,
                  theme.isDark ? styles.cardDark : styles.cardLight,
                  {
                    backgroundColor: cardBg,
                    borderColor: theme.borderSubtle01Color,
                    opacity: isRejected ? 0.65 : 1,
                  },
                ]}>
                <Avatar name={inv.email || 'Invite'} size={42} />
                <View style={styles.info}>
                  <CustomText
                    variant="Small"
                    fontSize={14}
                    weight="Semibold"
                    numberOfLines={1}
                    color={theme.primaryTextColor}>
                    {inv.email}
                  </CustomText>
                  <View style={styles.inviteMetaRow}>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: isRejected
                            ? theme.isDark
                              ? 'rgba(239, 68, 68, 0.2)'
                              : 'rgba(239, 68, 68, 0.12)'
                            : theme.isDark
                            ? 'rgba(234, 179, 8, 0.2)'
                            : 'rgba(234, 179, 8, 0.14)',
                        },
                      ]}>
                      <CustomText
                        variant="XSmall"
                        fontSize={10.5}
                        weight="Semibold"
                        overrideColor
                        color={isRejected ? '#EF4444' : theme.isDark ? '#FCD34D' : '#B45309'}>
                        {isRejected ? 'Rejected' : 'Pending'}
                      </CustomText>
                    </View>
                    <AnimatedScalePressable
                      scaleTo={0.94}
                      disabled={!canEditInviteRole}
                      onPress={() => setInviteRoleTarget(inv)}>
                      <RoleBadge
                        role={inv.role}
                        showChevron={canEditInviteRole}
                      />
                    </AnimatedScalePressable>
                  </View>
                </View>
                {canRevoke ? (
                  <AnimatedScalePressable
                    scaleTo={0.88}
                    hitSlop={8}
                    onPress={() => handleCancelInvite(inv.id, inv.email)}
                    accessibilityRole="button"
                    accessibilityLabel="Revoke invitation"
                    style={[
                      styles.deleteIconBtn,
                      {
                        backgroundColor: deleteBg,
                        borderColor: theme.borderErrorColor,
                      },
                    ]}>
                    <Trash2 size={15} color={theme.textErrorColor} />
                  </AnimatedScalePressable>
                ) : null}
              </View>
            </AnimatedListItem>
          );
        })
      )}
    </ScrollView>
  );

  // Action sheet permissions matching timely-fronted ActionsColumn
  const actionIsMe = actionTarget?.member?.id === currentUserId;
  const actionIsSuspended = Boolean(
    actionTarget?.is_suspended || actionTarget?.is_active === false,
  );
  const actionRole = Number(actionTarget?.role ?? 0);
  const canActivateAction =
    Boolean(actionTarget) &&
    actionIsSuspended &&
    !actionIsMe &&
    ((isAdmin && actionRole < WORKSPACE_ROLE_LEVELS.ADMIN) ||
      (isManager && actionRole < WORKSPACE_ROLE_LEVELS.MANAGER));
  const canInactivateAction =
    Boolean(actionTarget) &&
    !actionIsSuspended &&
    !actionIsMe &&
    actionRole !== WORKSPACE_ROLE_LEVELS.ADMIN &&
    (isAdmin || isManager);
  const canRemoveAction =
    Boolean(actionTarget) &&
    !actionIsMe &&
    (isAdmin || (isManager && actionRole !== WORKSPACE_ROLE_LEVELS.ADMIN));
  const canLeaveAction =
    Boolean(actionTarget) && actionIsMe && !actionIsSuspended;

  if (!canViewMembers) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[
          styles.safe,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <CustomAppBar title="Members" onLeftPress={() => navigation.goBack()} />
        <EmptyState
          title="Not authorized"
          description="You do not have permission to view workspace members."
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Members"
        onLeftPress={() => navigation.goBack()}
        actions={
          hasWorkspaceMemberAccess ? (
            <AnimatedScalePressable
              scaleTo={0.9}
              onPress={() => navigation.navigate('InviteMembers')}
              accessibilityRole="button"
              accessibilityLabel="Invite member"
              style={[
                styles.headerActionBtn,
                {
                  backgroundColor: theme.secondaryBackgroundActiveColor,
                  borderColor: theme.borderPrimaryColor,
                },
              ]}>
              <Plus size={18} strokeWidth={2.3} color={theme.primaryColour} />
            </AnimatedScalePressable>
          ) : undefined
        }
      />

      {renderSearchAndFilters(tab === 'members')}

      {hasWorkspaceMemberAccess ? (
        <SwipeableTabs
          tabs={[
            { key: 'members', label: `Members (${members.length})` },
            { key: 'invites', label: `Pending (${filteredInvites.length})` },
          ]}
          activeIndex={tab === 'members' ? 0 : 1}
          onChangeIndex={idx => setTab(idx === 0 ? 'members' : 'invites')}>
          {renderMembersTab()}
          {renderInvitesTab()}
        </SwipeableTabs>
      ) : (
        <View style={styles.flex}>{renderMembersTab()}</View>
      )}

      {/* Role Picker Sheet */}
      <AppBottomSheet
        visible={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title="Change Role"
        snapPoints={['48%']}>
        {WORKSPACE_ROLE_OPTIONS.map(opt => {
          const active = Number(roleTarget?.role) === opt.value;
          return (
            <AnimatedScalePressable
              key={opt.value}
              scaleTo={0.98}
              onPress={() =>
                roleTarget && handleSelectMemberRole(roleTarget, opt.value)
              }
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <CustomText variant="Medium" color={theme.primaryTextColor}>
                {opt.label}
              </CustomText>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </AnimatedScalePressable>
          );
        })}
      </AppBottomSheet>

      {/* Pending Invite Role Picker Sheet */}
      <AppBottomSheet
        visible={Boolean(inviteRoleTarget)}
        onClose={() => setInviteRoleTarget(null)}
        title="Invitation Role"
        snapPoints={['48%']}>
        {WORKSPACE_ROLE_OPTIONS.filter(
          opt => rawRole === 0 || opt.value <= rawRole,
        ).map(opt => {
          const active = Number(inviteRoleTarget?.role) === opt.value;
          return (
            <AnimatedScalePressable
              key={opt.value}
              scaleTo={0.98}
              onPress={() =>
                inviteRoleTarget &&
                handleUpdateInviteRole(inviteRoleTarget, opt.value)
              }
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <CustomText variant="Medium" color={theme.primaryTextColor}>
                {opt.label}
              </CustomText>
              {active ? <Check size={18} color={theme.primaryColour} /> : null}
            </AnimatedScalePressable>
          );
        })}
      </AppBottomSheet>

      {/* Member Actions Sheet */}
      <AppBottomSheet
        visible={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={
          actionTarget
            ? getMemberFullName(actionTarget, actionIsMe)
            : 'Member actions'
        }
        snapPoints={['44%']}>
        {actionTarget?.member?.id ? (
          <AnimatedScalePressable
            scaleTo={0.98}
            onPress={() => {
              const userId = actionTarget.member.id;
              setActionTarget(null);
              navigation.navigate('UserProfile', { userId });
            }}
            style={[
              styles.sheetActionRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <View style={[styles.sheetIconWrap, { backgroundColor: subtleBg }]}>
              <User size={16} color={theme.secondaryTextColor} />
            </View>
            <CustomText variant="Medium" weight="Medium" color={theme.primaryTextColor}>
              View Profile
            </CustomText>
          </AnimatedScalePressable>
        ) : null}

        {canActivateAction && actionTarget ? (
          <AnimatedScalePressable
            scaleTo={0.98}
            onPress={() => handleActivateMember(actionTarget)}
            style={[
              styles.sheetActionRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <View
              style={[
                styles.sheetIconWrap,
                { backgroundColor: theme.secondaryBackgroundActiveColor },
              ]}>
              <ShieldCheck size={16} color={theme.primaryColour} />
            </View>
            <CustomText variant="Medium" weight="Medium" color={theme.primaryTextColor}>
              Activate
            </CustomText>
          </AnimatedScalePressable>
        ) : null}

        {canInactivateAction && actionTarget ? (
          <AnimatedScalePressable
            scaleTo={0.98}
            onPress={() => handleInactivateMember(actionTarget)}
            style={[
              styles.sheetActionRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <View style={[styles.sheetIconWrap, { backgroundColor: subtleBg }]}>
              <ShieldBan size={16} color={theme.secondaryTextColor} />
            </View>
            <CustomText variant="Medium" weight="Medium" color={theme.primaryTextColor}>
              Inactivate
            </CustomText>
          </AnimatedScalePressable>
        ) : null}

        {canLeaveAction && actionTarget ? (
          <AnimatedScalePressable
            scaleTo={0.98}
            onPress={() => handleLeaveWorkspace(actionTarget)}
            style={styles.sheetActionRow}>
            <View style={[styles.sheetIconWrap, { backgroundColor: deleteBg }]}>
              <LogOut size={16} color={theme.textErrorColor} />
            </View>
            <CustomText variant="Medium" weight="Medium" color={theme.textErrorColor}>
              Leave
            </CustomText>
          </AnimatedScalePressable>
        ) : null}

        {canRemoveAction && actionTarget ? (
          <AnimatedScalePressable
            scaleTo={0.98}
            onPress={() => handleRemoveMember(actionTarget)}
            style={styles.sheetActionRow}>
            <View style={[styles.sheetIconWrap, { backgroundColor: deleteBg }]}>
              <Trash2 size={16} color={theme.textErrorColor} />
            </View>
            <CustomText variant="Medium" weight="Medium" color={theme.textErrorColor}>
              Remove
            </CustomText>
          </AnimatedScalePressable>
        ) : null}
      </AppBottomSheet>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: BorderWidth.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsWrap: {
    paddingHorizontal: Spacing[4],
    paddingTop: Spacing[2.5],
    paddingBottom: Spacing[2.5],
    gap: Spacing[2.5],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing[3],
    gap: Spacing[2],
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
  filterRow: {
    gap: 7,
    paddingRight: Spacing[2],
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 6.5,
    borderRadius: BorderRadius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 10,
  },
  card: {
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
  info: { flex: 1, gap: 2, minWidth: 0 },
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
  metaText: {
    marginTop: 1,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  inviteMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 5,
    flexWrap: 'wrap',
  },
  statusPill: {
    paddingHorizontal: 8.5,
    paddingVertical: 3,
    borderRadius: 999,
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetRow: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetActionRow: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
