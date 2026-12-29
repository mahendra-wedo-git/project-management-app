import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { switchActiveWorkspace } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  fetchWorkspaceInvitations,
  fetchWorkspaces,
  joinWorkspaces,
} from '../../store/slices/workspaceSlice';
import { ToastType } from '../../types/enums';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from '../../components/AnimatedListPrimitives';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceInvites'>;

export const WorkspaceInvitesScreen: React.FC<Props> = ({ navigation }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const invitations = useAppSelector(s => s.workspace.workspaceInvitations);
  const webUrl = useAppSelector(s => s.config.data.webUrl || 'https://app.plane.so');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    dispatch(fetchWorkspaceInvitations());
  }, [dispatch]);

  const toggleId = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleJoin = async () => {
    if (selectedIds.length === 0) return;
    setJoining(true);
    try {
      const firstInviteId = selectedIds[0];
      const firstInvite = invitations.find(
        (inv: any) => String(inv?.id) === String(firstInviteId),
      );
      const invitedWs = firstInvite?.workspace ?? {};
      const targetWsId = String(
        invitedWs.id || firstInvite?.workspace_id || '',
      );
      const targetWsSlug = String(
        invitedWs.slug || firstInvite?.workspace_slug || '',
      );

      const res = await dispatch(joinWorkspaces(selectedIds));
      if (!joinWorkspaces.fulfilled.match(res)) {
        dispatch(
          showToast({
            message:
              (res.payload as string) ||
              'Failed to join workspace. Please try again.',
            type: ToastType.failure,
          }),
        );
        return;
      }

      // Mirror timely-fronted: fetch updated workspaces, persist last_workspace_id,
      // and switch the active workspace to the first accepted invitation.
      const wsRes = await dispatch(
        fetchWorkspaces({ lastWorkspaceId: targetWsId || undefined, webUrl }),
      );
      if (fetchWorkspaces.fulfilled.match(wsRes)) {
        const targetWorkspace =
          (targetWsId
            ? wsRes.payload.workspaces.find(w => w.id === targetWsId)
            : undefined) ??
          (targetWsSlug
            ? wsRes.payload.workspaces.find(w => w.slug === targetWsSlug)
            : undefined) ??
          wsRes.payload.selected;

        if (targetWorkspace?.id && targetWorkspace?.slug) {
          dispatch(switchActiveWorkspace(targetWorkspace));
        }
        dispatch(fetchWorkspaceInvitations());
        setSelectedIds([]);
        dispatch(
          showToast({
            message: targetWorkspace?.name
              ? `Joined ${targetWorkspace.name}!`
              : 'Joined workspace!',
            type: ToastType.success,
          }),
        );
      } else {
        dispatch(
          showToast({
            message: 'Joined workspace!',
            type: ToastType.success,
          }),
        );
      }
      navigation.goBack();
    } finally {
      setJoining(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Workspace Invitations" onLeftPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        {invitations.length === 0 ? (
          <EmptyState
            title="No invitations"
            description="You have no pending workspace invitations right now."
          />
        ) : (
          invitations.map((inv: any, idx: number) => {
            const ws = inv.workspace || {};
            const active = selectedIds.includes(inv.id);
            return (
              <AnimatedListItem
                key={inv.id}
                index={idx}
                staggerMs={38}
                maxStaggerIndex={10}
                translateY={10}>
                <AnimatedScalePressable
                  scaleTo={0.98}
                  onPress={() => toggleId(inv.id)}
                  style={[
                    styles.card,
                    {
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                      borderColor: active ? theme.primaryColour : theme.borderSubtle01Color,
                    },
                  ]}>
                  <View style={styles.info}>
                    <CustomText variant="H6" weight="Semibold">
                      {ws.name || inv.workspace_name || 'Workspace'}
                    </CustomText>
                    <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                      {inv.email || ''}
                    </CustomText>
                  </View>
                  {active ? <Check size={20} color={theme.primaryColour} /> : null}
                </AnimatedScalePressable>
              </AnimatedListItem>
            );
          })
        )}
      </ScrollView>

      {selectedIds.length > 0 ? (
        <View style={[styles.footer, { borderTopColor: theme.borderSubtle01Color }]}>
          <CustomButton
            text={`Accept & Join (${selectedIds.length})`}
            loading={joining}
            onPress={handleJoin}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 16, gap: 10, flexGrow: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  info: { flex: 1, gap: 3 },
  footer: { padding: 16, borderTopWidth: 1 },
});
