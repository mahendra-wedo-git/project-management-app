import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BellOff,
  Camera,
  ExternalLink,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Pin,
  Search,
  Trash2,
  UserPlus,
  X,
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
import { Shadows } from '../../theme/tokens';
import { ToastType } from '../../types/enums';
import {
  buildChatMemberMap,
  formatFileSize,
  formatGroupLogMessage,
  getAttachmentMediaRef,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  getFileAccentColor,
  getFileExtension,
  isImageAttachment,
  openExternalUrl,
  resolveChatImageSource,
  resolveChatMediaUrl,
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
import { ChatGroupAvatar } from '../../components/chat/ChatGroupAvatar';
import {
  AddGroupMembersModal,
  ImagePreviewModal,
} from '../../components/chat/ChatModals';
import { AnimatedScalePressable } from '../../components/chat/ChatPrimitives';
import { ChatSheetModal } from '../../components/chat/ChatSheetModal';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatInfo'>;

const INFO_TABS = ['Members', 'Media & Files', 'Activity'] as const;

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
  const { groupMap, membersById, attachmentsByGroup, logsByGroup } = useAppSelector(
    s => s.chat,
  );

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
  const [memberSearch, setMemberSearch] = useState('');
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

  const filteredMemberIds = useMemo(() => {
    const all = group?.members || [];
    const q = memberSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(uid => {
      const m = memberMap[uid];
      const name = getChatMemberName(m).toLowerCase();
      const email = String(m?.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [group?.members, memberSearch, memberMap]);

  const onRename = async (values: RenameForm) => {
    if (!slug) return;
    const res = await dispatch(
      renameChatGroup({ slug, groupId, name: values.name.trim() }),
    );
    if (renameChatGroup.fulfilled.match(res)) {
      setRenameModal(false);
      dispatch(showToast({ message: 'Group renamed', type: ToastType.success }));
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to rename group',
          type: ToastType.failure,
        }),
      );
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
            const res = await dispatch(
              removeMemberFromGroup({
                slug,
                groupId: group.id,
                userId: currentUserId,
                currentUserId,
              }),
            );
            if (removeMemberFromGroup.fulfilled.match(res)) {
              navigation.navigate('HomeTabs');
            } else {
              dispatch(
                showToast({
                  message: (res.payload as string) || 'Could not leave group',
                  type: ToastType.failure,
                }),
              );
            }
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
        onPress: async () => {
          const res = await dispatch(
            removeMemberFromGroup({
              slug,
              groupId: group.id,
              userId: uid,
              currentUserId,
            }),
          );
          if (removeMemberFromGroup.rejected.match(res)) {
            dispatch(
              showToast({
                message: (res.payload as string) || 'Could not remove member',
                type: ToastType.failure,
              }),
            );
          }
        },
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
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title={isGroup ? 'Group Details' : 'Chat Details'}
        onLeftPress={() => navigation.goBack()}
      />

      {/* Hero Section */}
      <View
        style={[
          styles.hero,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <View
          style={[
            styles.avatarRing,
            {
              borderColor: theme.borderPrimaryColor,
              backgroundColor: theme.secondaryBackgroundActiveColor,
            },
          ]}>
          <ChatGroupAvatar
            name={displayName}
            uri={displayAvatar}
            isDm={!isGroup}
            isMuted={group?.isMuted}
            size={84}
          />
          {isGroup && group ? (
            <AnimatedScalePressable
              scaleTo={0.88}
              onPress={handleUploadGroupAvatar}
              disabled={uploadingAvatar}
              style={[
                styles.avatarCamBtn,
                Shadows.xs,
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
            </AnimatedScalePressable>
          ) : null}
        </View>

        <View style={styles.nameRow}>
          <CustomText variant="H4" weight="Bold" numberOfLines={1}>
            {displayName}
          </CustomText>
          {isGroup ? (
            <AnimatedScalePressable
              scaleTo={0.88}
              onPress={() => {
                reset({ name: group?.groupName || group?.name || '' });
                setRenameModal(true);
              }}
              style={[
                styles.editNameBtn,
                { backgroundColor: theme.secondaryBackgroundActiveColor },
              ]}>
              <Pencil size={13} color={theme.primaryColour} />
            </AnimatedScalePressable>
          ) : null}
        </View>

        <View
          style={[
            styles.subtitlePill,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText
            variant="XSmall"
            weight="Medium"
            color={theme.secondaryTextColor}>
            {isGroup
              ? `${group?.isPrivate ? 'Private Group' : 'Group Channel'} · ${group?.members.length ?? 0} members`
              : 'Direct Message'}
          </CustomText>
        </View>

        {group ? (
          <View style={styles.quickActionsRow}>
            <AnimatedScalePressable
              scaleTo={0.92}
              onPress={() => slug && dispatch(togglePinChatGroup({ slug, group }))}
              style={styles.quickTile}>
              <View
                style={[
                  styles.quickIconCircle,
                  {
                    backgroundColor: group.isPinned
                      ? theme.secondaryBackgroundActiveColor
                      : theme.secondaryBackgroundDefaultColor,
                    borderColor: group.isPinned
                      ? theme.primaryColour
                      : theme.borderSubtle01Color,
                  },
                ]}>
                <Pin
                  size={18}
                  color={group.isPinned ? theme.primaryColour : theme.primaryTextColor}
                />
              </View>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={group.isPinned ? theme.primaryColour : theme.secondaryTextColor}>
                {group.isPinned ? 'Unpin' : 'Pin'}
              </CustomText>
            </AnimatedScalePressable>

            <AnimatedScalePressable
              scaleTo={0.92}
              onPress={() => slug && dispatch(toggleMuteChatGroup({ slug, group }))}
              style={styles.quickTile}>
              <View
                style={[
                  styles.quickIconCircle,
                  {
                    backgroundColor: group.isMuted
                      ? theme.secondaryBackgroundActiveColor
                      : theme.secondaryBackgroundDefaultColor,
                    borderColor: group.isMuted
                      ? theme.primaryColour
                      : theme.borderSubtle01Color,
                  },
                ]}>
                <BellOff
                  size={18}
                  color={group.isMuted ? theme.primaryColour : theme.primaryTextColor}
                />
              </View>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={group.isMuted ? theme.primaryColour : theme.secondaryTextColor}>
                {group.isMuted ? 'Unmute' : 'Mute'}
              </CustomText>
            </AnimatedScalePressable>

            {isGroup ? (
              <>
                <AnimatedScalePressable
                  scaleTo={0.92}
                  onPress={() => setAddMembersModal(true)}
                  style={styles.quickTile}>
                  <View
                    style={[
                      styles.quickIconCircle,
                      {
                        backgroundColor: theme.secondaryBackgroundActiveColor,
                        borderColor: theme.borderPrimaryColor,
                      },
                    ]}>
                    <UserPlus size={18} color={theme.primaryColour} />
                  </View>
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.primaryColour}>
                    Add
                  </CustomText>
                </AnimatedScalePressable>

                <AnimatedScalePressable
                  scaleTo={0.92}
                  onPress={handleLeaveGroup}
                  style={styles.quickTile}>
                  <View
                    style={[
                      styles.quickIconCircle,
                      {
                        backgroundColor: 'rgba(220, 62, 62, 0.1)',
                        borderColor: 'rgba(220, 62, 62, 0.25)',
                      },
                    ]}>
                    <LogOut size={18} color={theme.textErrorColor} />
                  </View>
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.textErrorColor}>
                    Leave
                  </CustomText>
                </AnimatedScalePressable>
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
        {/* Members Tab */}
        <ScrollView
          nestedScrollEnabled
          contentContainerStyle={[
            styles.body,
            { backgroundColor: theme.canvasBackgroundColor },
          ]}>
          {(group?.members.length ?? 0) > 5 ? (
            <View
              style={[
                styles.memberSearchWrap,
                {
                  backgroundColor: theme.layer2BackgroundColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <Search size={15} color={theme.placeholderTextColor} />
              <TextInput
                value={memberSearch}
                onChangeText={setMemberSearch}
                placeholder="Filter members..."
                placeholderTextColor={theme.placeholderTextColor}
                style={[styles.memberSearchInput, { color: theme.primaryTextColor }]}
              />
              {memberSearch.length > 0 ? (
                <TouchableOpacity onPress={() => setMemberSearch('')}>
                  <X size={14} color={theme.placeholderTextColor} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <View
            style={[
              styles.cardGroup,
              Shadows.xs2,
              {
                backgroundColor: theme.layer2BackgroundColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            {filteredMemberIds.map((uid, idx) => {
              const m = getMember(uid);
              const isMe = uid === currentUserId;
              const isLast = idx === filteredMemberIds.length - 1;
              return (
                <AnimatedScalePressable
                  key={uid}
                  scaleTo={0.98}
                  onPress={() => navigation.navigate('UserProfile', { userId: uid })}
                  style={[
                    styles.row,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: theme.borderSubtle00Color,
                    },
                  ]}>
                  <Avatar
                    name={getMemberName(uid)}
                    uri={getChatMemberAvatar(m)}
                    size={40}
                    rounded
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <View style={styles.rowText}>
                    <View style={styles.memberNameRow}>
                      <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                        {getMemberName(uid)}
                      </CustomText>
                      {isMe ? (
                        <View
                          style={[
                            styles.youBadge,
                            { backgroundColor: theme.secondaryBackgroundActiveColor },
                          ]}>
                          <CustomText
                            fontSize={10}
                            lineHeight={12}
                            weight="Semibold"
                            color={theme.primaryColour}>
                            You
                          </CustomText>
                        </View>
                      ) : null}
                    </View>
                    {m?.email ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}
                        numberOfLines={1}>
                        {m.email}
                      </CustomText>
                    ) : null}
                  </View>
                  {isGroup && !isMe ? (
                    <AnimatedScalePressable
                      scaleTo={0.86}
                      onPress={() => handleRemoveMember(uid)}
                      style={[
                        styles.removeBtn,
                        { backgroundColor: 'rgba(220, 62, 62, 0.1)' },
                      ]}>
                      <Trash2 size={15} color={theme.textErrorColor} />
                    </AnimatedScalePressable>
                  ) : null}
                </AnimatedScalePressable>
              );
            })}
          </View>
        </ScrollView>

        {/* Media & Files Tab */}
        <ScrollView
          nestedScrollEnabled
          contentContainerStyle={[
            styles.body,
            { backgroundColor: theme.canvasBackgroundColor },
          ]}>
          {attachments.length === 0 ? (
            <EmptyState
              illustration={
                <View
                  style={[
                    styles.emptyIconCircle,
                    { backgroundColor: theme.secondaryBackgroundActiveColor },
                  ]}>
                  <ImageIcon size={28} color={theme.primaryColour} />
                </View>
              }
              title="No shared media yet"
              description="Photos and files shared in this conversation will appear here."
            />
          ) : (
            <View style={styles.mediaSections}>
              {imageAttachments.length > 0 ? (
                <View style={styles.mediaSection}>
                  <CustomText
                    fontSize={11}
                    lineHeight={14}
                    weight="Bold"
                    color={theme.placeholderTextColor}
                    style={styles.sectionHeading}>
                    PHOTOS ({imageAttachments.length})
                  </CustomText>
                  <View style={styles.imageGrid}>
                    {imageAttachments.map((att, idx) => {
                      const mediaRef = getAttachmentMediaRef(att);
                      const imageSource = resolveChatImageSource(mediaRef, slug);
                      const resolvedUrl = resolveChatMediaUrl(mediaRef, slug);
                      if (!imageSource) return null;
                      return (
                        <AnimatedScalePressable
                          key={att.id || idx}
                          scaleTo={0.94}
                          onPress={() =>
                            setPreviewImage({
                              url: resolvedUrl || mediaRef,
                              title: att.fileName || 'Image',
                            })
                          }
                          style={[
                            styles.gridTile,
                            { backgroundColor: theme.tertiaryBackgroundDefaultColor },
                          ]}>
                          <Image
                            source={imageSource}
                            style={styles.gridImg}
                            resizeMode="cover"
                          />
                        </AnimatedScalePressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {fileAttachments.length > 0 ? (
                <View style={styles.mediaSection}>
                  <CustomText
                    fontSize={11}
                    lineHeight={14}
                    weight="Bold"
                    color={theme.placeholderTextColor}
                    style={styles.sectionHeading}>
                    FILES ({fileAttachments.length})
                  </CustomText>
                  <View
                    style={[
                      styles.cardGroup,
                      Shadows.xs2,
                      {
                        backgroundColor: theme.layer2BackgroundColor,
                        borderColor: theme.borderSubtle01Color,
                      },
                    ]}>
                    {fileAttachments.map((att, idx) => {
                      const rawUrl = att.assetUrl || att.asset || '';
                      const ext = getFileExtension(att);
                      const accent = getFileAccentColor(ext);
                      const sizeLabel = formatFileSize(att.fileSize);
                      const isLast = idx === fileAttachments.length - 1;
                      return (
                        <AnimatedScalePressable
                          key={att.id || idx}
                          scaleTo={0.98}
                          onPress={() => openExternalUrl(rawUrl, slug)}
                          style={[
                            styles.row,
                            !isLast && {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: theme.borderSubtle00Color,
                            },
                          ]}>
                          <View
                            style={[
                              styles.fileBadge,
                              { backgroundColor: `${accent}1A` },
                            ]}>
                            <CustomText
                              fontSize={10}
                              lineHeight={12}
                              weight="Bold"
                              overrideColor
                              color={accent}>
                              {ext}
                            </CustomText>
                          </View>
                          <View style={styles.rowText}>
                            <CustomText
                              variant="Small"
                              weight="Medium"
                              numberOfLines={1}>
                              {att.fileName || 'Attachment'}
                            </CustomText>
                            <CustomText
                              variant="XSmall"
                              color={theme.placeholderTextColor}>
                              {[sizeLabel, att.createdAt ? timeAgo(att.createdAt) : '']
                                .filter(Boolean)
                                .join(' · ')}
                            </CustomText>
                          </View>
                          <ExternalLink
                            size={15}
                            color={theme.placeholderTextColor}
                          />
                        </AnimatedScalePressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        {/* Activity Logs Tab */}
        <ScrollView
          nestedScrollEnabled
          contentContainerStyle={[
            styles.body,
            { backgroundColor: theme.canvasBackgroundColor },
          ]}>
          {logs.length === 0 ? (
            <EmptyState
              title="No activity logs"
              description="Group events and membership updates will show here."
            />
          ) : (
            <View
              style={[
                styles.timelineCard,
                Shadows.xs2,
                {
                  backgroundColor: theme.layer2BackgroundColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              {logs.map((log, idx) => {
                const summary = formatGroupLogMessage(log, getMemberName);
                const isLast = idx === logs.length - 1;
                return (
                  <View key={log.id} style={styles.timelineRow}>
                    <View style={styles.timelineRail}>
                      <View
                        style={[
                          styles.timelineDot,
                          { backgroundColor: theme.primaryColour },
                        ]}
                      />
                      {!isLast ? (
                        <View
                          style={[
                            styles.timelineLine,
                            { backgroundColor: theme.borderSubtle01Color },
                          ]}
                        />
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.timelineBody,
                        !isLast && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: theme.borderSubtle00Color,
                        },
                      ]}>
                      <CustomText variant="Small" color={theme.primaryTextColor}>
                        {summary}
                      </CustomText>
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}>
                        {timeAgo(log.createdAt)}
                      </CustomText>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SwipeableTabs>

      <ChatSheetModal
        visible={renameModal}
        onClose={() => setRenameModal(false)}
        title="Rename Group"
        subtitle="Update how this group appears to everyone"
        maxHeightRatio={0.48}>
        <FormInput
          control={control}
          name="name"
          label="Group Name"
          required
          placeholder="Enter group name"
        />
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
      </ChatSheetModal>

      <AddGroupMembersModal
        visible={addMembersModal}
        group={group ?? null}
        onClose={() => setAddMembersModal(false)}
      />

      <ImagePreviewModal
        visible={previewImage !== null}
        url={previewImage?.url || ''}
        workspaceSlug={slug}
        title={previewImage?.title}
        onClose={() => setPreviewImage(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  hero: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 20,
    gap: 10,
  },
  avatarRing: {
    position: 'relative',
    padding: 4,
    borderRadius: 48,
    borderWidth: 1.5,
  },
  avatarCamBtn: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '90%',
  },
  editNameBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitlePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 8,
  },
  quickTile: {
    alignItems: 'center',
    gap: 6,
    minWidth: 56,
  },
  quickIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
    flexGrow: 1,
    gap: 12,
  },
  memberSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
  },
  memberSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  cardGroup: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  youBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaSections: {
    gap: 18,
  },
  mediaSection: {
    gap: 8,
  },
  sectionHeading: {
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridTile: {
    width: '31.5%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  gridImg: {
    width: '100%',
    height: '100%',
  },
  fileBadge: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineRail: {
    alignItems: 'center',
    width: 14,
    paddingTop: 14,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineLine: {
    flex: 1,
    width: 1.5,
    marginTop: 4,
  },
  timelineBody: {
    flex: 1,
    paddingVertical: 10,
    gap: 3,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  modalBtn: {
    flex: 1,
  },
});
