import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Trash2 } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  fetchPendingInvites,
  fetchWorkspaceMembers,
  removePendingInvite,
  updateWorkspaceMember,
} from '../../store/slices/workspaceSlice';
import { CRUD, Role, StateEnum, ToastType } from '../../types/enums';
import { parseRole } from '../../utils/issueNormalizer';
import { Avatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import { SwipeableTabs } from '../../components/SwipeableTabs';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceMembers'>;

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

export const WorkspaceMembersScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const currentUserId = useAppSelector(s => s.profile.userProfile?.id || '');
  const { workspaceMembers, workspaceInvitationsMembers, membersState, role } = useAppSelector(
    s => s.workspace,
  );
  const isAdmin = role === Role.admin;

  const [tab, setTab] = useState<'members' | 'invites'>('members');

  useEffect(() => {
    if (!slug) return;
    dispatch(fetchWorkspaceMembers(slug));
    dispatch(fetchPendingInvites(slug));
  }, [dispatch, slug]);

  const handleCycleRole = async (memberId: string, currentRole: Role) => {
    if (!slug || !isAdmin) return;
    const nextRole =
      currentRole === Role.admin ? 15 : currentRole === Role.member ? 10 : 20;
    await dispatch(
      updateWorkspaceMember({
        slug,
        userId: memberId,
        data: { role: nextRole },
        method: CRUD.update,
      }),
    );
    dispatch(showToast({ message: 'Member role updated', type: ToastType.success }));
  };

  const handleRemoveMember = (memberId: string, name: string) => {
    Alert.alert('Remove Member', `Remove ${name} from workspace?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(
            updateWorkspaceMember({
              slug,
              userId: memberId,
              method: CRUD.delete,
            }),
          );
          dispatch(showToast({ message: 'Member removed', type: ToastType.default }));
        },
      },
    ]);
  };

  const handleCancelInvite = (inviteId: string, email: string) => {
    Alert.alert('Revoke Invite', `Cancel invitation to ${email}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          if (!slug) return;
          await dispatch(removePendingInvite({ slug, inviteId }));
          dispatch(showToast({ message: 'Invitation cancelled', type: ToastType.default }));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar
        title="Members"
        onLeftPress={() => navigation.goBack()}
        actions={
          isAdmin ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('InviteMembers')}
              style={styles.iconBtn}>
              <Plus size={20} color={theme.primaryColour} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      <SwipeableTabs
        tabs={[
          { key: 'members', label: `Members (${workspaceMembers.length})` },
          {
            key: 'invites',
            label: `Pending (${workspaceInvitationsMembers.length})`,
          },
        ]}
        activeIndex={tab === 'members' ? 0 : 1}
        onChangeIndex={idx => setTab(idx === 0 ? 'members' : 'invites')}>
        {membersState === StateEnum.loading && workspaceMembers.length === 0 ? (
          <ShimmerCardList count={5} />
        ) : (
          <ScrollView nestedScrollEnabled contentContainerStyle={styles.content}>
            {workspaceMembers.map(wm => {
              const name =
                wm.member?.display_name ||
                `${wm.member?.first_name || ''} ${wm.member?.last_name || ''}`.trim() ||
                wm.member?.email ||
                'Member';
              const memberRole = parseRole(wm.role);
              const isMe = wm.member?.id === currentUserId;
              return (
                <TouchableOpacity
                  key={wm.id}
                  onPress={() =>
                    wm.member?.id && navigation.navigate('UserProfile', { userId: wm.member.id })
                  }
                  style={[
                    styles.card,
                    {
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <Avatar
                    name={name}
                    uri={wm.member?.avatar_url || wm.member?.avatar}
                    size={38}
                  />
                  <View style={styles.info}>
                    <CustomText variant="Medium" weight="Semibold">
                      {name}
                      {isMe ? ' (You)' : ''}
                    </CustomText>
                    <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                      {wm.member?.email || ''}
                    </CustomText>
                  </View>
                  <TouchableOpacity
                    disabled={!isAdmin || isMe || !wm.id}
                    onPress={() => wm.id && handleCycleRole(wm.id, memberRole)}
                    style={[styles.roleBadge, { borderColor: theme.borderSubtle01Color }]}>
                    <CustomText variant="XSmall">{roleLabel(memberRole)}</CustomText>
                  </TouchableOpacity>
                  {isAdmin && !isMe && wm.id ? (
                    <TouchableOpacity
                      onPress={() => wm.id && handleRemoveMember(wm.id, name)}
                      style={styles.iconBtn}>
                      <Trash2 size={16} color={theme.textErrorColor} />
                    </TouchableOpacity>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <ScrollView nestedScrollEnabled contentContainerStyle={styles.content}>
          {workspaceInvitationsMembers.length === 0 ? (
            <EmptyState
              title="No pending invitations"
              description="Invite teammates by email to join this workspace."
              actionLabel={isAdmin ? 'Invite Members' : undefined}
              onActionPress={isAdmin ? () => navigation.navigate('InviteMembers') : undefined}
            />
          ) : (
            workspaceInvitationsMembers.map((inv: any) => (
              <View
                key={inv.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <Avatar name={inv.email || 'Invite'} size={36} />
                <View style={styles.info}>
                  <CustomText variant="Medium" weight="Medium">
                    {inv.email}
                  </CustomText>
                  <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                    Role: {roleLabel(parseRole(inv.role))}
                  </CustomText>
                </View>
                {isAdmin ? (
                  <TouchableOpacity
                    onPress={() => handleCancelInvite(inv.id, inv.email)}
                    style={styles.iconBtn}>
                    <Trash2 size={16} color={theme.textErrorColor} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      </SwipeableTabs>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  iconBtn: { padding: 4 },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  content: { padding: 16, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  info: { flex: 1, gap: 2 },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
});
