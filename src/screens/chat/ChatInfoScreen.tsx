import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BellOff,
  Camera,
  ExternalLink,
  FileText,
  LogOut,
  Pencil,
  Pin,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchGroupAttachments,
  fetchGroupLogs,
  removeMemberFromGroup,
  renameChatGroup,
  toggleMuteChatGroup,
  togglePinChatGroup,
  updateChatGroupAvatar,
} from '../../store/slices/chatSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import {
  buildChatMemberMap,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  isImageAttachment,
  openExternalUrl,
  resolveChatMediaUrl,
} from '../../utils/chatUtils';
import { timeAgo } from '../../utils/timeManager';
import { createChatGroupSchema } from '../../validation/schemas';
import { Avatar } from '../../components/Avatar';
import {
  AddGroupMembersModal,
  ImagePreviewModal,
} from '../../components/chat/ChatModals';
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
  const attachments = useMemo(
    () => attachmentsByGroup[groupId] || [],
    [attachmentsByGroup, groupId],
  );
  const logs = logsByGroup[groupId] || [];

  const [tabIdx, setTabIdx] = useState(0);
  const [renameModal, setRenameModal] = useState(false);
  const [addMembersModal, setAddMembersModal] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title?: string;
  } | null>(null);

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
    : { title: 'Group', avatar: undefined, subtitle: '', isDm: false };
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

  const handleUploadGroupAvatar = async () => {
    if (!slug || !group || uploadingAvatar) return;
    const res = await launchImageLibrary({ mediaType: 'photo', quality: 0.8 });
    const asset = res.assets?.[0];
    if (!asset?.uri) return;
    setUploadingAvatar(true);
    const up = await dispatch(
      updateChatGroupAvatar({
        slug,
        groupId: group.id,
        uri: asset.uri,
        name: asset.fileName || `group-avatar-${Date.now()}.jpg`,
        type: asset.type || 'image/jpeg',
      }),
    );
    setUploadingAvatar(false);
    if (updateChatGroupAvatar.fulfilled.match(up)) {
      dispatch(
        showToast({ message: 'Group avatar updated', type: ToastType.success }),
      );
    } else {
      dispatch(
        showToast({
          message: (up.payload as string) || 'Failed to update avatar',
          type: ToastType.failure,
        }),
      );
    }
  };

  const handleLeaveGroup = () => {
    if (!slug || !group || !currentUserId) return;
    Alert.alert(
      'Leave Group',
      `Are you sure you want to leave "${displayName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            await dispatch(
              removeMemberFromGroup({
                slug,
                groupId: group.id,
                userId: currentUserId,
                currentUserId,
              }),
            );
            navigation.navigate('HomeTabs');
          },
        },
      ],
    );
  };

  const handleRemoveMember = (uid: string) => {
    if (!slug || !group) return;
    const name = getMemberName(uid);
    Alert.alert('Remove Member', `Remove ${name} from this group?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          dispatch(
            removeMemberFromGroup({
              slug,
              groupId: group.id,
              userId: uid,
              currentUserId,
            }),
          ),
      },
    ]);
  };

  const imageAttachments = useMemo(
    () => attachments.filter(isImageAttachment),
    [attachments],
  );
  const fileAttachments = useMemo(
    () => attachments.filter(a => !isImageAttachment(a)),
    [attachments],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <CustomAppBar title="Chat Details" onLeftPress={() => navigation.goBack()} />

      <View style={styles.hero}>
        <View style={styles.avatarWrap}>
          <Avatar
            name={displayName}
            uri={displayAvatar}
            size={74}
            rounded
            fallbackBackgroundColor={theme.primary500Color}
            fallbackIcon={
              isGroup ? <Users size={32} color="#FFFFFF" /> : undefined
            }
          />
          {isGroup && group ? (
            <TouchableOpacity
              onPress={handleUploadGroupAvatar}
              disabled={uploadingAvatar}
              style={[
                styles.avatarCamBtn,
                {
                  backgroundColor: theme.primaryColour,
                  borderColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Camera size={14} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          ) : null}
        </View>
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
        <CustomText variant="XSmall" color={theme.placeholderTextColor}>
          {groupDisplay.subtitle}
        </CustomText>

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
            {isGroup ? (
              <>
                <TouchableOpacity
                  onPress={() => setAddMembersModal(true)}
                  style={[styles.quickBtn, { borderColor: theme.borderSubtle01Color }]}>
                  <UserPlus size={16} color={theme.primaryColour} />
                  <CustomText variant="Small">Add</CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleLeaveGroup}
                  style={[styles.quickBtn, { borderColor: theme.borderSubtle01Color }]}>
                  <LogOut size={16} color={theme.textErrorColor} />
                  <CustomText variant="Small" color={theme.textErrorColor}>
                    Leave
                  </CustomText>
                </TouchableOpacity>
              </>
            ) : null}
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
              const isMe = uid === currentUserId;
              return (
                <TouchableOpacity
                  key={uid}
                  onPress={() => navigation.navigate('UserProfile', { userId: uid })}
                  style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Avatar
                    name={getMemberName(uid)}
                    uri={getChatMemberAvatar(m)}
                    size={36}
                    rounded
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <View style={styles.rowText}>
                    <CustomText variant="Medium" weight="Medium">
                      {getMemberName(uid)}
                      {isMe ? ' (You)' : ''}
                    </CustomText>
                    {m?.email ? (
                      <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                        {m.email}
                      </CustomText>
                    ) : null}
                  </View>
                  {isGroup && !isMe ? (
                    <TouchableOpacity
                      onPress={() => handleRemoveMember(uid)}
                      style={styles.removeBtn}>
                      <Trash2 size={17} color={theme.textErrorColor} />
                    </TouchableOpacity>
                  ) : null}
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
              {imageAttachments.length > 0 ? (
                <>
                  <CustomText variant="Small" weight="Semibold" style={styles.mediaHeading}>
                    Images ({imageAttachments.length})
                  </CustomText>
                  <View style={styles.imageGrid}>
                    {imageAttachments.map((att, idx) => {
                      const url = resolveChatMediaUrl(att.assetUrl || att.asset);
                      if (!url) return null;
                      return (
                        <TouchableOpacity
                          key={att.id || idx}
                          onPress={() =>
                            setPreviewImage({
                              url,
                              title: att.fileName || 'Image',
                            })
                          }
                          style={styles.gridTile}>
                          <Image
                            source={{ uri: url }}
                            style={styles.gridImg}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {fileAttachments.length > 0 ? (
                <>
                  <CustomText variant="Small" weight="Semibold" style={styles.mediaHeading}>
                    Files ({fileAttachments.length})
                  </CustomText>
                  {fileAttachments.map((att, idx) => {
                    const rawUrl = att.assetUrl || att.asset || '';
                    return (
                      <TouchableOpacity
                        key={att.id || idx}
                        onPress={() => openExternalUrl(rawUrl)}
                        style={[styles.row, { borderBottomColor: theme.borderSubtle01Color }]}>
                        <FileText size={24} color={theme.primaryColour} />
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
                        <ExternalLink size={16} color={theme.placeholderTextColor} />
                      </TouchableOpacity>
                    );
                  })}
                </>
              ) : null}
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
              {logs.map(log => {
                const actor = log.actor ? getMemberName(log.actor) : 'Someone';
                const target = log.targetUser ? getMemberName(log.targetUser) : '';
                const summary =
                  log.description ||
                  `${actor} ${log.action || 'updated'} ${target}`.trim();
                return (
                  <View
                    key={log.id}
                    style={[styles.logRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                    <CustomText variant="Small">{summary}</CustomText>
                    <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                      {timeAgo(log.createdAt)}
                    </CustomText>
                  </View>
                );
              })}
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

      <AddGroupMembersModal
        visible={addMembersModal}
        group={group ?? null}
        onClose={() => setAddMembersModal(false)}
      />

      <ImagePreviewModal
        visible={previewImage !== null}
        url={previewImage?.url || ''}
        title={previewImage?.title}
        onClose={() => setPreviewImage(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  hero: { alignItems: 'center', paddingVertical: 18, gap: 8 },
  avatarWrap: { position: 'relative' },
  avatarCamBtn: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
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
  removeBtn: { padding: 6 },
  mediaHeading: { marginTop: 6, marginBottom: 4 },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  gridTile: { width: '31%', aspectRatio: 1, borderRadius: 8, overflow: 'hidden' },
  gridImg: { width: '100%', height: '100%' },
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
