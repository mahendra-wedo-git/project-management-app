import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, CheckCircle2, Circle } from 'lucide-react-native';
import { SvgAssets } from '../../assets';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { ShimmerCardList } from '../../components/ShimmerLoader';
import { switchActiveWorkspace } from '../../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { updateIsOnboarded, updateProfile } from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import {
  fetchWorkspaceInvitations,
  fetchWorkspaces,
  joinWorkspaces,
} from '../../store/slices/workspaceSlice';
import { StateEnum, ToastType } from '../../types/enums';
import type { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'JoinWorkspaces'>;
type Route = RouteProp<RootStackParamList, 'JoinWorkspaces'>;

export const JoinWorkspacesScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const fromOnboard = route.params?.fromOnboard ?? false;

  const dispatch = useAppDispatch();
  const theme = useTheme();
  const invitations = useAppSelector(s => s.workspace.workspaceInvitations);
  const invState = useAppSelector(s => s.workspace.invitationsState);
  const webUrl = useAppSelector(s => s.config.data.webUrl);
  const lastWorkspaceId = useAppSelector(s => s.profile.userProfile.last_workspace_id);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    dispatch(fetchWorkspaceInvitations());
  }, [dispatch]);

  const toggleId = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    );
  };

  const handleJoin = async () => {
    if (selectedIds.length === 0) {
      dispatch(
        showToast({
          message: 'Please select at least one workspace',
          type: ToastType.default,
        }),
      );
      return;
    }
    setSubmitting(true);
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

      const joinRes = await dispatch(joinWorkspaces(selectedIds));
      if (!joinWorkspaces.fulfilled.match(joinRes)) {
        dispatch(
          showToast({
            message:
              (joinRes.payload as string) ||
              'Failed to join workspace. Please try again.',
            type: ToastType.failure,
          }),
        );
        return;
      }

      if (fromOnboard) {
        await dispatch(updateIsOnboarded(true));
        await dispatch(
          updateProfile({
            onboarding_step: {
              workspace_join: true,
              profile_complete: true,
              workspace_create: false,
              workspace_invite: false,
            },
          }),
        );
        const wsRes = await dispatch(
          fetchWorkspaces({
            lastWorkspaceId: targetWsId || lastWorkspaceId,
            webUrl,
          }),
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
        }
        navigation.navigate('SetupWorkspace');
      } else {
        const wsRes = await dispatch(
          fetchWorkspaces({
            lastWorkspaceId: targetWsId || lastWorkspaceId,
            webUrl,
          }),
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
        }
        navigation.goBack();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    await dispatch(
      updateProfile({
        onboarding_step: {
          workspace_join: true,
          profile_complete: true,
          workspace_create: false,
          workspace_invite: false,
        },
      }),
    );
    await dispatch(fetchWorkspaces({ lastWorkspaceId, webUrl }));
    navigation.navigate('SetupWorkspace');
  };

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      {!fromOnboard ? (
        <CustomAppBar
          title="Workspace invites"
          onLeftPress={() => navigation.goBack()}
        />
      ) : null}

      <View style={styles.content}>
        {fromOnboard ? (
          <>
            <SvgAssets.logo width={36} height={36} />
            <CustomText
              variant="H4"
              weight="Semibold"
              color={theme.primaryTextColor}
              style={styles.title}>
              Join Workspaces
            </CustomText>
          </>
        ) : null}

        {invState === StateEnum.loading ? (
          <ShimmerCardList count={4} />
        ) : invitations.length === 0 ? (
          <View style={styles.emptyWrap}>
            <CustomText
              variant="Small"
              color={theme.primaryTextColor}
              textAlign="center">
              Currently you have no invited workspaces to join.
            </CustomText>
          </View>
        ) : (
          <FlatList
            data={invitations}
            keyExtractor={(item, idx) => String(item?.id ?? idx)}
            renderItem={({ item }) => {
              const id = String(item.id);
              const selected = selectedIds.includes(id);
              const ws = item.workspace ?? {};
              return (
                <TouchableOpacity
                  onPress={() => toggleId(id)}
                  style={styles.row}>
                  <View style={styles.leftRow}>
                    {ws.logo ? (
                      <Image source={{ uri: ws.logo }} style={styles.logo} />
                    ) : (
                      <View
                        style={[
                          styles.logo,
                          styles.logoFallback,
                          { backgroundColor: theme.primary500Color },
                        ]}>
                        <CustomText
                          variant="Small"
                          weight="Semibold"
                          overrideColor
                          color="#FFFFFF">
                          {String(ws.name ?? 'W')[0].toUpperCase()}
                        </CustomText>
                      </View>
                    )}
                    <View>
                      <CustomText variant="Small" weight="Medium">
                        {ws.name ?? 'Workspace'}
                      </CustomText>
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}>
                        Invited
                      </CustomText>
                    </View>
                  </View>
                  {selected ? (
                    <CheckCircle2 size={24} color={theme.primaryColour} />
                  ) : (
                    <Circle size={24} color={theme.placeholderTextColor} />
                  )}
                </TouchableOpacity>
              );
            }}
          />
        )}

        {selectedIds.length > 0 ? (
          <CustomButton
            text="Accept & join"
            loading={submitting}
            onPress={handleJoin}
            style={styles.joinBtn}
          />
        ) : null}

        {fromOnboard ? (
          <>
            <CustomButton
              text="Skip"
              filled={false}
              removeStroke
              textColor={theme.placeholderTextColor}
              onPress={handleSkip}
              style={styles.skipBtn}
            />
            <TouchableOpacity
              style={styles.backRow}
              onPress={() => navigation.goBack()}>
              <ArrowLeft size={18} color={theme.placeholderTextColor} />
              <CustomText
                variant="Small"
                weight="Semibold"
                color={theme.placeholderTextColor}
                style={styles.ml6}>
                Go back
              </CustomText>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  title: { marginTop: 28, marginBottom: 20 },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 5,
    marginRight: 12,
  },
  logoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtn: { marginTop: 12 },
  skipBtn: { marginTop: 8 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  ml6: { marginLeft: 6 },
});
