import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellOff, FileText, Pencil, Pin } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchGroupAttachments,
  fetchGroupLogs,
  renameChatGroup,
  toggleMuteChatGroup,
  togglePinChatGroup,
} from '../../store/slices/chatSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import {
  buildChatMemberMap,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
} from '../../utils/chatUtils';
import { timeAgo } from '../../utils/timeManager';
import { createChatGroupSchema } from '../../validation/schemas';
import { Avatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';
import { SwipeableTabs } from '../../components/SwipeableTabs';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatInfo'>;

const INFO_TABS = ['Members', 'Media & Files', 'Logs'] as const;

interface RenameForm {
  name: string;
}

export const ChatInfoScreen: React.FC<Props> = ({ navigation, route }) => {
  const { groupId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const currentUserId = userProfile?.id || '';
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const { groupMap, membersById, attachmentsByGroup, logsByGroup } = useAppSelector(s => s.chat);

  const group = groupMap[groupId];
  const attachments = attachmentsByGroup[groupId] || [];
  const logs = logsByGroup[groupId] || [];

  const [tabIdx, setTabIdx] = useState(0);
  const [renameModal, setRenameModal] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<RenameForm>({
    resolver: yupResolver(createChatGroupSchema) as any,
    defaultValues: { name: group?.groupName || group?.name || '' },
  });

  useEffect(() => {
    if (!slug) return;
    dispatch(fetchGroupAttachments({ slug, groupId }));
    dispatch(fetchGroupLogs({ slug, groupId }));
  }, [dispatch, slug, groupId]);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );
  const getMember = (uid: string) => memberMap[uid];
  const getMemberName = (uid: string) => getChatMemberName(getMember(uid));

  const groupDisplay = group
    ? getChatGroupDisplay(group, currentUserId, memberMap)
    : { title: 'Group', avatar: undefined, isDm: false };
  const isGroup = !groupDisplay.isDm;
  const displayName = groupDisplay.title;
  const displayAvatar = groupDisplay.avatar;

  const onRename = async (values: RenameForm) => {
    if (!slug) return;
    const res = await dispatch(
      renameChatGroup({ slug, groupId, name: values.name.trim() }),
    );
    if (renameChatGroup.fulfilled.match(res)) {
      setRenameModal(false);
      dispatch(showToast({ message: 'Group renamed', type: ToastType.success }));
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Chat Details" onLeftPress={() => navigation.goBack()} />

      <View style={styles.hero}>
        <Avatar name={displayName} uri={displayAvatar} size={74} />
        <View style={styles.nameRow}>
          <CustomText variant="H5" weight="Bold">
            {displayName}
          </CustomText>
          {isGroup ? (
            <TouchableOpacity
              onPress={() => {
                reset({ name: group?.groupName || group?.name || '' });
                setRenameModal(true);
              }}>
              <Pencil size={16} color={theme.primaryColour} />
            </TouchableOpacity>
          ) : null}
        </View>

        {group ? (
          <View style={styles.quickActions}>
            <TouchableOpacity
              onPress={() => slug && dispatch(togglePinChatGroup({ slug, group }))}
              style={[styles.quickBtn, { borderColor: theme.borderSubtle01Color }]}>
              <Pin
                size={16}
                color={group.isPinned ? theme.primaryColour : theme.primaryTextColor}
              />
              <CustomText variant="Small">
                {group.isPinned ? 'Unpin' : 'Pin'}
              </CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => slug && dispatch(toggleMuteChatGroup({ slug, group }))}
              style={[styles.quickBtn, { borderColor: theme.borderSubtle01Color }]}>
              <BellOff
                size={16}
                color={group.isMuted ? theme.primaryColour : theme.primaryTextColor}
              />
              <CustomText variant="Small">
                {group.isMuted ? 'Unmute' : 'Mute'}
              </CustomText>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <SwipeableTabs
        tabs={INFO_TABS.map(label => ({ key: label, label }))}
        activeIndex={tabIdx}
        onChangeIndex={setTabIdx}
        textVariant="Small">
        <ScrollView nestedScrollEnabled contentContainerStyle={styles.body}>
          <View style={styles.list}>
            {(group?.members || []).map(uid => {
              const m = getMember(uid);
              return (
                <TouchableOpacity
                  key={uid}
                  onPress={() => navigation.navigate('UserProfile', { userId: uid })}
                  style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Avatar name={getMemberName(uid)} uri={getChatMemberAvatar(m)} size={36} />
                  <View style={styles.rowText}>
                    <CustomText variant="Medium" weight="Medium">
                      {getMemberName(uid)}
                      {uid === currentUserId ? ' (You)' : ''}
                    </CustomText>
                    {m?.email ? (
                      <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                        {m.email}
                      </CustomText>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <ScrollView nestedScrollEnabled contentContainerStyle={styles.body}>
          {attachments.length === 0 ? (
            <EmptyState
              title="No shared files"
              description="Photos and files shared in this conversation appear here."
            />
          ) : (
            <View style={styles.list}>
              {attachments.map((att, idx) => {
                const url = att.assetUrl || att.asset || '';
                const isImg =
                  att.fileType?.startsWith('image/') ||
                  /\.(png|jpg|jpeg|gif|webp)$/i.test(url);
                return (
                  <TouchableOpacity
                    key={att.id || idx}
                    onPress={() => url && Linking.openURL(url)}
                    style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
                    {isImg && url ? (
                      <Image source={{ uri: url }} style={styles.thumb} />
                    ) : (
                      <FileText size={24} color={theme.primaryColour} />
                    )}
                    <View style={styles.rowText}>
                      <CustomText variant="Medium" numberOfLines={1}>
                        {att.fileName || 'Attachment'}
                      </CustomText>
                      {att.createdAt ? (
                        <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                          {timeAgo(att.createdAt)}
                        </CustomText>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>

        <ScrollView nestedScrollEnabled contentContainerStyle={styles.body}>
          {logs.length === 0 ? (
            <EmptyState
              title="No activity logs"
              description="Group events and membership updates will show here."
            />
          ) : (
            <View style={styles.list}>
              {logs.map(log => (
                <View
                  key={log.id}
                  style={[styles.logRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <CustomText variant="Small">
                    {log.description || `${log.action || 'Activity'}`}
                  </CustomText>
                  <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                    {timeAgo(log.createdAt)}
                  </CustomText>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </SwipeableTabs>

      <Modal
        visible={renameModal}
        transparent
        animationType="slide"
        onRequestClose={() => setRenameModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            <CustomText variant="H6" weight="Semibold">
              Rename Group
            </CustomText>
            <FormInput control={control} name="name" label="Group Name" required />
            <View style={styles.modalBtns}>
              <CustomButton
                text="Cancel"
                filled={false}
                style={styles.modalBtn}
                onPress={() => setRenameModal(false)}
              />
              <CustomButton
                text="Save"
                loading={isSubmitting}
                style={styles.modalBtn}
                onPress={handleSubmit(onRename)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  hero: { alignItems: 'center', paddingVertical: 18, gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quickActions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  body: { padding: 16, flexGrow: 1 },
  list: { gap: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
  thumb: { width: 42, height: 42, borderRadius: 6 },
  logRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 12 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  modalBtn: { flex: 1 },
});
