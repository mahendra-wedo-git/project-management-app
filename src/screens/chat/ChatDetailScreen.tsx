import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  FileText,
  Info,
  Paperclip,
  Pencil,
  Reply,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react-native';
import { pick } from '@react-native-documents/picker';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { chatSocketService } from '../../api/chatSocketService';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  deleteMessageOptimistic,
  editMessageOptimistic,
  fetchChatMessages,
  sendMessageOptimistic,
  setActiveGroupId,
  setEditingMessage,
  setReplyingTo,
  toggleReactionOptimistic,
  uploadChatAttachment,
} from '../../store/slices/chatSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import type { ChatMessage, GroupAttachment } from '../../types/models';
import {
  buildChatMemberMap,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
} from '../../utils/chatUtils';
import { formatReactionEmoji, stripHtml } from '../../utils/htmlUtils';
import { formatTime } from '../../utils/timeManager';
import { Avatar } from '../../components/Avatar';
import { CustomText } from '../../components/CustomText';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatDetail'>;

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🎉', '🔥', '👀'];

export const ChatDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { groupId } = route.params;
  const theme = useTheme();
  const dispatch = useAppDispatch();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const currentUserId = userProfile?.id || '';
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const {
    groupMap,
    membersById,
    messagesByGroup,
    nextCursorByGroup,
    hasMoreByGroup,
    loadingMessagesByGroup,
    typingUsersByGroup,
    replyingTo,
    editingMessage,
  } = useAppSelector(s => s.chat);

  const group = groupMap[groupId];
  const messages = messagesByGroup[groupId] || [];
  const nextCursor = nextCursorByGroup[groupId];
  const hasMore = Boolean(hasMoreByGroup[groupId]);
  const isLoading = Boolean(loadingMessagesByGroup[groupId]);
  const typingUserIds = (typingUsersByGroup[groupId] || []).filter(
    id => id !== currentUserId,
  );

  const [inputText, setInputText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<GroupAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showEmojiStrip, setShowEmojiStrip] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const lastTypingSentAt = useRef<number>(0);

  useEffect(() => {
    dispatch(setActiveGroupId(groupId));
    if (slug) {
      dispatch(fetchChatMessages({ slug, groupId }));
    }
    return () => {
      dispatch(setActiveGroupId(null));
    };
  }, [dispatch, slug, groupId]);

  useEffect(() => {
    if (editingMessage) {
      setInputText(stripHtml(editingMessage.content));
    }
  }, [editingMessage]);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const getMemberName = useCallback(
    (uid: string) => getChatMemberName(memberMap[uid]),
    [memberMap],
  );

  const headerDisplay = useMemo(() => {
    if (!group) return { title: 'Chat', avatar: undefined, subtitle: '' };
    return getChatGroupDisplay(group, currentUserId, memberMap);
  }, [group, currentUserId, memberMap]);

  const handleTextChange = (text: string) => {
    setInputText(text);
    const now = Date.now();
    if (text.length > 0 && now - lastTypingSentAt.current > 2500) {
      lastTypingSentAt.current = now;
      chatSocketService.send({ type: 'typing', group_id: groupId });
    }
  };

  const uploadLocalFile = async (uri: string, name: string, type: string) => {
    if (!slug) return;
    setUploading(true);
    const res = await dispatch(uploadChatAttachment({ slug, uri, name, type }));
    setUploading(false);
    if (uploadChatAttachment.fulfilled.match(res) && res.payload) {
      setPendingAttachments(prev => [...prev, res.payload]);
    } else {
      dispatch(showToast({ message: 'Failed to upload file', type: ToastType.failure }));
    }
  };

  const handlePickImage = async (fromCamera: boolean) => {
    setShowAttachmentMenu(false);
    const result = fromCamera
      ? await launchCamera({ mediaType: 'photo', quality: 0.8 })
      : await launchImageLibrary({ mediaType: 'photo', quality: 0.8 });
    const asset = result.assets?.[0];
    if (asset?.uri) {
      await uploadLocalFile(
        asset.uri,
        asset.fileName || `photo-${Date.now()}.jpg`,
        asset.type || 'image/jpeg',
      );
    }
  };

  const handlePickDocument = async () => {
    setShowAttachmentMenu(false);
    try {
      const files = await pick({ allowMultiSelection: false });
      const file = files?.[0];
      if (file?.uri) {
        await uploadLocalFile(
          file.uri,
          file.name || `document-${Date.now()}`,
          file.type || 'application/octet-stream',
        );
      }
    } catch {
      // Cancelled
    }
  };

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    if (editingMessage) {
      dispatch(
        editMessageOptimistic({
          groupId,
          message: editingMessage,
          newText: trimmed,
        }),
      );
      setInputText('');
      return;
    }

    dispatch(
      sendMessageOptimistic({
        groupId,
        text: trimmed,
        currentUserId,
        attachments: pendingAttachments,
        replyToId: replyingTo?.id ?? null,
      }),
    );
    setInputText('');
    setPendingAttachments([]);
    setShowEmojiStrip(false);
  };

  const handleLoadMore = () => {
    if (slug && hasMore && nextCursor && !isLoading) {
      dispatch(fetchChatMessages({ slug, groupId, cursor: nextCursor }));
    }
  };

  const handleDeleteMsg = (msg: ChatMessage) => {
    setSelectedMessage(null);
    Alert.alert('Delete Message', 'Delete this message for everyone?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          dispatch(deleteMessageOptimistic({ groupId, message: msg, currentUserId })),
      },
    ]);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isMe = item.sender === currentUserId;
    const sender = memberMap[item.sender];
    const senderName = getMemberName(item.sender);
    const plain = stripHtml(item.content);

    const groupedReactions = item.reactions.reduce<Record<string, number>>((acc, r) => {
      const emoji = formatReactionEmoji(r.emoji);
      if (emoji) acc[emoji] = (acc[emoji] || 0) + 1;
      return acc;
    }, {});

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onLongPress={() => !item.isDeleted && setSelectedMessage(item)}
        style={[styles.msgRow, isMe ? styles.msgRowMe : styles.msgRowOther]}>
        {!isMe ? (
          <Avatar
            name={senderName}
            uri={getChatMemberAvatar(sender)}
            size={30}
          />
        ) : null}

        <View
          style={[
            styles.bubble,
            {
              backgroundColor: isMe
                ? theme.primaryColour
                : theme.secondaryBackgroundDefaultColor,
              borderColor: isMe ? theme.primaryColour : theme.borderSubtle01Color,
            },
          ]}>
          {!isMe ? (
            <CustomText variant="XSmall" weight="Semibold" color={theme.primaryColour}>
              {senderName}
            </CustomText>
          ) : null}

          {item.replyTo ? (
            <View
              style={[
                styles.replyBox,
                { backgroundColor: isMe ? 'rgba(255,255,255,0.16)' : theme.primaryBackgroundDefaultColor },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={isMe ? '#FFFFFF' : theme.primaryColour}>
                {getMemberName(item.replyTo.sender)}
              </CustomText>
              <CustomText
                variant="XSmall"
                numberOfLines={1}
                color={isMe ? 'rgba(255,255,255,0.85)' : theme.secondaryTextColor}>
                {stripHtml(item.replyTo.content) || 'Attachment'}
              </CustomText>
            </View>
          ) : null}

          {item.isDeleted ? (
            <CustomText
              variant="Small"
              color={isMe ? 'rgba(255,255,255,0.7)' : theme.placeholderTextColor}>
              This message was deleted
            </CustomText>
          ) : (
            <>
              {plain.length > 0 ? (
                <CustomText variant="Medium" color={isMe ? '#FFFFFF' : theme.primaryTextColor}>
                  {plain}
                </CustomText>
              ) : null}

              {item.attachments.map((att, idx) => {
                const url = att.assetUrl || att.asset || '';
                const isImage =
                  att.fileType?.startsWith('image/') ||
                  /\.(png|jpg|jpeg|gif|webp)$/i.test(url);
                if (isImage && url) {
                  return (
                    <TouchableOpacity key={att.id || idx} onPress={() => Linking.openURL(url)}>
                      <Image source={{ uri: url }} style={styles.attImage} resizeMode="cover" />
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={att.id || idx}
                    onPress={() => url && Linking.openURL(url)}
                    style={[
                      styles.attChip,
                      {
                        backgroundColor: isMe
                          ? 'rgba(255,255,255,0.16)'
                          : theme.primaryBackgroundDefaultColor,
                      },
                    ]}>
                    <FileText size={14} color={isMe ? '#FFFFFF' : theme.primaryColour} />
                    <CustomText
                      variant="XSmall"
                      numberOfLines={1}
                      color={isMe ? '#FFFFFF' : theme.primaryTextColor}>
                      {att.fileName || 'Attachment'}
                    </CustomText>
                  </TouchableOpacity>
                );
              })}
            </>
          )}

          <View style={styles.msgMeta}>
            {item.isEdited && !item.isDeleted ? (
              <CustomText
                variant="XSmall"
                color={isMe ? 'rgba(255,255,255,0.75)' : theme.placeholderTextColor}>
                edited •
              </CustomText>
            ) : null}
            <CustomText
              variant="XSmall"
              color={isMe ? 'rgba(255,255,255,0.75)' : theme.placeholderTextColor}>
              {formatTime(item.createdAt)}
            </CustomText>
          </View>

          {Object.keys(groupedReactions).length > 0 ? (
            <View style={styles.reactionsRow}>
              {Object.entries(groupedReactions).map(([emoji, count]) => (
                <TouchableOpacity
                  key={emoji}
                  onPress={() =>
                    dispatch(
                      toggleReactionOptimistic({
                        groupId,
                        message: item,
                        rawEmoji: emoji,
                        currentUserId,
                      }),
                    )
                  }
                  style={[
                    styles.reactionPill,
                    {
                      backgroundColor: theme.primaryBackgroundDefaultColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <CustomText variant="XSmall">
                    {emoji} {count}
                  </CustomText>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <View style={[styles.header, { borderBottomColor: theme.borderSubtle01Color }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <ArrowLeft size={22} color={theme.primaryTextColor} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate('ChatInfo', { groupId })}
          style={styles.headerCenter}>
          <Avatar name={headerDisplay.title} uri={headerDisplay.avatar} size={36} />
          <View style={styles.headerTitleWrap}>
            <CustomText variant="Medium" weight="Semibold" numberOfLines={1}>
              {headerDisplay.title}
            </CustomText>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              {typingUserIds.length > 0
                ? `${getMemberName(typingUserIds[0])} is typing...`
                : headerDisplay.subtitle}
            </CustomText>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate('ChatInfo', { groupId })}
          style={styles.iconBtn}>
          <Info size={20} color={theme.primaryTextColor} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          data={messages}
          keyExtractor={m => m.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          ListHeaderComponent={
            hasMore ? (
              <TouchableOpacity onPress={handleLoadMore} style={styles.loadMoreBtn}>
                {isLoading ? (
                  <ActivityIndicator size="small" color={theme.primaryColour} />
                ) : (
                  <CustomText variant="Small" color={theme.primaryColour}>
                    Load older messages
                  </CustomText>
                )}
              </TouchableOpacity>
            ) : undefined
          }
        />

        {(replyingTo || editingMessage) ? (
          <View
            style={[
              styles.composerBanner,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderTopColor: theme.borderSubtle01Color,
              },
            ]}>
            <View style={styles.bannerText}>
              <CustomText variant="XSmall" weight="Semibold" color={theme.primaryColour}>
                {editingMessage
                  ? 'Editing message'
                  : `Replying to ${getMemberName(replyingTo?.sender || '')}`}
              </CustomText>
              <CustomText variant="XSmall" numberOfLines={1} color={theme.secondaryTextColor}>
                {stripHtml((editingMessage || replyingTo)?.content)}
              </CustomText>
            </View>
            <TouchableOpacity
              onPress={() => {
                dispatch(setReplyingTo(null));
                dispatch(setEditingMessage(null));
                if (editingMessage) setInputText('');
              }}>
              <X size={18} color={theme.placeholderTextColor} />
            </TouchableOpacity>
          </View>
        ) : null}

        {pendingAttachments.length > 0 ? (
          <View
            style={[
              styles.pendingBar,
              { backgroundColor: theme.secondaryBackgroundDefaultColor },
            ]}>
            {pendingAttachments.map((att, idx) => (
              <View
                key={att.id || idx}
                style={[styles.pendingChip, { borderColor: theme.borderSubtle01Color }]}>
                <CustomText variant="XSmall" numberOfLines={1}>
                  {att.fileName || 'File'}
                </CustomText>
                <TouchableOpacity
                  onPress={() =>
                    setPendingAttachments(prev => prev.filter((_, i) => i !== idx))
                  }>
                  <X size={14} color={theme.placeholderTextColor} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}

        {showEmojiStrip ? (
          <View
            style={[
              styles.emojiStrip,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderTopColor: theme.borderSubtle01Color,
              },
            ]}>
            {QUICK_EMOJIS.map(em => (
              <TouchableOpacity
                key={em}
                onPress={() => setInputText(prev => `${prev}${em}`)}
                style={styles.emojiBtn}>
                <CustomText variant="H5">{em}</CustomText>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        <View
          style={[
            styles.composer,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderTopColor: theme.borderSubtle01Color,
            },
          ]}>
          <TouchableOpacity
            onPress={() => setShowAttachmentMenu(true)}
            disabled={uploading}
            style={styles.composerIcon}>
            {uploading ? (
              <ActivityIndicator size="small" color={theme.primaryColour} />
            ) : (
              <Paperclip size={20} color={theme.secondaryTextColor} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowEmojiStrip(v => !v)}
            style={styles.composerIcon}>
            <Smile size={20} color={theme.secondaryTextColor} />
          </TouchableOpacity>
          <TextInput
            value={inputText}
            onChangeText={handleTextChange}
            placeholder="Write a message..."
            placeholderTextColor={theme.placeholderTextColor}
            multiline
            style={[
              styles.input,
              {
                color: theme.primaryTextColor,
                backgroundColor: theme.primaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}
          />
          <TouchableOpacity
            onPress={handleSend}
            style={[styles.sendBtn, { backgroundColor: theme.primaryColour }]}>
            <Send size={17} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Attachment Picker Modal */}
      <Modal
        visible={showAttachmentMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAttachmentMenu(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowAttachmentMenu(false)}
          style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            <CustomText variant="H6" weight="Semibold">
              Attach Media or File
            </CustomText>
            <TouchableOpacity
              onPress={() => handlePickImage(false)}
              style={[styles.sheetRow, { borderBottomColor: theme.borderSubtle01Color }]}>
              <CustomText variant="Medium">Photo from Gallery</CustomText>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handlePickImage(true)}
              style={[styles.sheetRow, { borderBottomColor: theme.borderSubtle01Color }]}>
              <CustomText variant="Medium">Take Photo</CustomText>
            </TouchableOpacity>
            <TouchableOpacity onPress={handlePickDocument} style={styles.sheetRow}>
              <CustomText variant="Medium">Choose Document</CustomText>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Message Long-press Actions Modal */}
      <Modal
        visible={selectedMessage !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMessage(null)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setSelectedMessage(null)}
          style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            {selectedMessage ? (
              <>
                <View style={styles.reactionBar}>
                  {QUICK_EMOJIS.map(em => (
                    <TouchableOpacity
                      key={em}
                      onPress={() => {
                        dispatch(
                          toggleReactionOptimistic({
                            groupId,
                            message: selectedMessage,
                            rawEmoji: em,
                            currentUserId,
                          }),
                        );
                        setSelectedMessage(null);
                      }}
                      style={styles.emojiBtn}>
                      <CustomText variant="H5">{em}</CustomText>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={() => {
                    dispatch(setReplyingTo(selectedMessage));
                    setSelectedMessage(null);
                  }}
                  style={[styles.sheetRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Reply size={18} color={theme.primaryTextColor} />
                  <CustomText variant="Medium">Reply</CustomText>
                </TouchableOpacity>

                {selectedMessage.sender === currentUserId ? (
                  <>
                    <TouchableOpacity
                      onPress={() => {
                        dispatch(setEditingMessage(selectedMessage));
                        setSelectedMessage(null);
                      }}
                      style={[
                        styles.sheetRow,
                        { borderBottomColor: theme.borderSubtle01Color },
                      ]}>
                      <Pencil size={18} color={theme.primaryTextColor} />
                      <CustomText variant="Medium">Edit Message</CustomText>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteMsg(selectedMessage)}
                      style={styles.sheetRow}>
                      <Trash2 size={18} color="#EF4444" />
                      <CustomText variant="Medium" color="#EF4444">
                        Delete Message
                      </CustomText>
                    </TouchableOpacity>
                  </>
                ) : null}
              </>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  iconBtn: { padding: 4 },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitleWrap: { flex: 1 },
  messageList: { padding: 14, gap: 10 },
  loadMoreBtn: { alignItems: 'center', paddingVertical: 10 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 6 },
  msgRowMe: { justifyContent: 'flex-end' },
  msgRowOther: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  replyBox: { padding: 6, borderRadius: 6, marginBottom: 2 },
  attImage: { width: 200, height: 150, borderRadius: 8, marginTop: 4 },
  attChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    marginTop: 4,
  },
  msgMeta: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4, marginTop: 2 },
  reactionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  reactionPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  composerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  bannerText: { flex: 1, gap: 2 },
  pendingBar: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
  pendingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    maxWidth: 160,
  },
  emojiStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  emojiBtn: { padding: 4 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    gap: 6,
  },
  composerIcon: { padding: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 15,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 8,
  },
  reactionBar: { flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 8 },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
