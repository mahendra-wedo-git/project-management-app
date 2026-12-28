import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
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
  Check,
  CheckCheck,
  Clock,
  Copy,
  FileText,
  Forward,
  Info,
  Paperclip,
  Pencil,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  Users,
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
  openChatGroup,
  sendMessageOptimistic,
  setActiveGroupId,
  setEditingMessage,
  setReplyingTo,
  toggleReactionOptimistic,
  uploadChatAttachment,
} from '../../store/slices/chatSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import type {
  ChatMessage,
  ChatMessageLite,
  GroupAttachment,
} from '../../types/models';
import {
  buildChatMemberMap,
  copyTextToClipboard,
  formatMessageDateHeader,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  isImageAttachment,
  openExternalUrl,
  resolveChatMediaUrl,
  shouldShowDateHeader,
} from '../../utils/chatUtils';
import { formatReactionEmoji, stripHtml } from '../../utils/htmlUtils';
import { formatTime } from '../../utils/timeManager';
import { Avatar } from '../../components/Avatar';
import {
  ChatRichText,
  EmojiPickerModal,
  ForwardMessageModal,
  ImagePreviewModal,
  SearchMessagesModal,
} from '../../components/chat/ChatModals';
import { SwipeableReplyRow } from '../../components/chat/SwipeableReplyRow';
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
  const messages = useMemo(
    () => messagesByGroup[groupId] || [],
    [messagesByGroup, groupId],
  );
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
  const [emojiPickerTarget, setEmojiPickerTarget] = useState<
    'composer' | ChatMessage | null
  >(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title?: string;
  } | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(
    null,
  );
  const lastTypingSentAt = useRef<number>(0);
  const flatListRef = useRef<FlatList<ChatMessage>>(null);
  const inputRef = useRef<any>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (slug) {
      dispatch(openChatGroup({ slug, groupId, currentUserId }));
    } else {
      dispatch(setActiveGroupId(groupId));
    }
    return () => {
      dispatch(setActiveGroupId(null));
    };
  }, [dispatch, slug, groupId, currentUserId]);

  useEffect(() => {
    if (editingMessage) {
      setInputText(stripHtml(editingMessage.content));
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    }
  }, [editingMessage]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const getMemberName = useCallback(
    (uid: string) => getChatMemberName(memberMap[uid]),
    [memberMap],
  );

  const headerDisplay = useMemo(() => {
    if (!group) return { title: 'Chat', avatar: undefined, subtitle: '', isDm: false };
    return getChatGroupDisplay(group, currentUserId, memberMap);
  }, [group, currentUserId, memberMap]);

  const reversedMessages = useMemo(
    () => [...messages].reverse(),
    [messages],
  );

  const handleTextChange = (text: string) => {
    setInputText(text);
    const now = Date.now();
    if (text.length > 0 && now - lastTypingSentAt.current > 1500) {
      lastTypingSentAt.current = now;
      chatSocketService.send({
        type: 'typing',
        group: groupId,
        group_id: groupId,
        sender: currentUserId,
      });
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
    setEmojiPickerTarget(null);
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

  const triggerReply = useCallback(
    (msg: ChatMessage) => {
      if (msg.isDeleted) return;
      dispatch(setReplyingTo(msg));
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    },
    [dispatch],
  );

  const scrollToMessage = useCallback(
    (targetId: string) => {
      const idx = reversedMessages.findIndex(m => m.id === targetId);
      if (idx === -1) return;
      try {
        flatListRef.current?.scrollToIndex({
          index: idx,
          animated: true,
          viewPosition: 0.5,
        });
      } catch {}
      setHighlightedMessageId(targetId);
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = setTimeout(() => {
        setHighlightedMessageId(null);
      }, 1200);
    },
    [reversedMessages],
  );

  const renderQuoteBox = (quote: ChatMessageLite, isMe: boolean) => {
    const quoteAuthor =
      quote.sender === currentUserId ? 'You' : getMemberName(quote.sender);
    const quoteText = quote.isDeleted
      ? 'Message deleted'
      : stripHtml(quote.content) ||
        quote.attachments?.[0]?.fileName ||
        'Attachment';
    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => quote.id && scrollToMessage(quote.id)}
        style={[
          styles.replyBox,
          {
            backgroundColor: isMe
              ? 'rgba(255,255,255,0.16)'
              : theme.primaryBackgroundDefaultColor,
            borderLeftColor: isMe ? '#FFFFFF' : theme.primaryColour,
          },
        ]}>
        <CustomText
          variant="XSmall"
          weight="Semibold"
          color={isMe ? '#FFFFFF' : theme.primaryColour}>
          {quoteAuthor}
        </CustomText>
        <CustomText
          variant="XSmall"
          numberOfLines={2}
          color={isMe ? 'rgba(255,255,255,0.85)' : theme.secondaryTextColor}>
          {quoteText}
        </CustomText>
      </TouchableOpacity>
    );
  };

  const renderMessage = ({
    item,
    index: revIdx,
  }: {
    item: ChatMessage;
    index: number;
  }) => {
    const idx = messages.length - 1 - revIdx;
    const prevMsg = idx > 0 ? messages[idx - 1] : null;
    const showDateHeader = shouldShowDateHeader(item.createdAt, prevMsg?.createdAt);
    const isMe = item.sender === currentUserId;
    const showSenderHeader =
      !isMe && (!prevMsg || prevMsg.sender !== item.sender || showDateHeader);
    const sender = memberMap[item.sender];
    const senderName = getMemberName(item.sender);
    const plain = stripHtml(item.content);
    const dateLabel = showDateHeader
      ? formatMessageDateHeader(item.createdAt)
      : '';

    const reactionCounts: Record<string, number> = {};
    const myReactions = new Set<string>();
    item.reactions.forEach(r => {
      const emoji = formatReactionEmoji(r.emoji);
      if (!emoji) return;
      reactionCounts[emoji] = (reactionCounts[emoji] || 0) + 1;
      if (r.user === currentUserId) {
        myReactions.add(emoji);
      }
    });

    return (
      <View>
        {dateLabel ? (
          <View style={styles.dateDividerWrap}>
            <View
              style={[
                styles.dateDividerPill,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText variant="XSmall" color={theme.secondaryTextColor}>
                {dateLabel}
              </CustomText>
            </View>
          </View>
        ) : null}

        <SwipeableReplyRow
          enabled={!item.isDeleted}
          onReply={() => triggerReply(item)}>
          <TouchableOpacity
            activeOpacity={0.85}
            onLongPress={() => !item.isDeleted && setSelectedMessage(item)}
            style={[
              styles.msgRow,
              isMe ? styles.msgRowMe : styles.msgRowOther,
              showSenderHeader ? styles.msgRowGroupedTop : undefined,
              highlightedMessageId === item.id && {
                backgroundColor: theme.primaryBackgroundSelectedColour,
              },
            ]}>
          {!isMe ? (
            showSenderHeader ? (
              <Avatar
                name={senderName}
                uri={getChatMemberAvatar(sender)}
                size={30}
                rounded
                fallbackBackgroundColor={theme.primary500Color}
              />
            ) : (
              <View style={styles.avatarSpacer} />
            )
          ) : null}

          <View
            style={[
              styles.bubble,
              {
                backgroundColor: isMe
                  ? theme.primary300Color
                  : theme.secondaryBackgroundDefaultColor,
                borderColor: isMe
                  ? theme.primary300Color
                  : theme.borderSubtle01Color,
              },
            ]}>
            {showSenderHeader && !headerDisplay.isDm ? (
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={theme.primary500Color}>
                {senderName}
              </CustomText>
            ) : null}

            {item.isForwarded ? (
              <View style={styles.forwardedTag}>
                <Forward
                  size={12}
                  color={isMe ? 'rgba(255,255,255,0.8)' : theme.secondaryTextColor}
                />
                <CustomText
                  variant="XSmall"
                  color={isMe ? 'rgba(255,255,255,0.8)' : theme.secondaryTextColor}>
                  Forwarded
                </CustomText>
              </View>
            ) : null}

            {item.replyTo ? renderQuoteBox(item.replyTo, isMe) : null}
            {item.forwardedFrom ? renderQuoteBox(item.forwardedFrom, isMe) : null}

            {item.isDeleted ? (
              <CustomText
                variant="Small"
                color={isMe ? 'rgba(255,255,255,0.7)' : theme.placeholderTextColor}>
                This message was deleted
              </CustomText>
            ) : (
              <>
                {plain.length > 0 ? (
                  <ChatRichText
                    text={plain}
                    color={isMe ? '#FFFFFF' : theme.primaryTextColor}
                    linkColor={isMe ? '#FFFFFF' : theme.primary300Color}
                  />
                ) : null}

                {item.attachments.map((att, attIdx) => {
                  const rawUrl = att.assetUrl || att.asset || '';
                  const url = resolveChatMediaUrl(rawUrl);
                  if (isImageAttachment(att) && url) {
                    return (
                      <TouchableOpacity
                        key={att.id || attIdx}
                        onPress={() =>
                          setPreviewImage({
                            url,
                            title: att.fileName || 'Image',
                          })
                        }>
                        <Image
                          source={{ uri: url }}
                          style={styles.attImage}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={att.id || attIdx}
                      onPress={() => openExternalUrl(rawUrl)}
                      style={[
                        styles.attChip,
                        {
                          backgroundColor: isMe
                            ? 'rgba(255,255,255,0.16)'
                            : theme.primaryBackgroundDefaultColor,
                        },
                      ]}>
                      <FileText
                        size={14}
                        color={isMe ? '#FFFFFF' : theme.primaryColour}
                      />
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
              {isMe ? (
                item.isOptimistic ? (
                  <Clock size={12} color="rgba(255,255,255,0.75)" />
                ) : (
                  <CheckCheck size={13} color="rgba(255,255,255,0.85)" />
                )
              ) : null}
            </View>

            {Object.keys(reactionCounts).length > 0 && !item.isDeleted ? (
              <View style={styles.reactionsRow}>
                {Object.entries(reactionCounts).map(([emoji, count]) => {
                  const isMine = myReactions.has(emoji);
                  return (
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
                          backgroundColor: isMine
                            ? theme.primaryBackgroundSelectedColour
                            : theme.primaryBackgroundDefaultColor,
                          borderColor: isMine
                            ? theme.primaryColour
                            : theme.borderSubtle01Color,
                        },
                      ]}>
                      <CustomText variant="XSmall">
                        {emoji} {count}
                      </CustomText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </View>
        </TouchableOpacity>
        </SwipeableReplyRow>
      </View>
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
          <Avatar
            name={headerDisplay.title}
            uri={headerDisplay.avatar}
            size={36}
            rounded
            fallbackBackgroundColor={theme.primary500Color}
            fallbackIcon={
              !headerDisplay.isDm ? (
                <Users size={16} color="#FFFFFF" />
              ) : undefined
            }
          />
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
          onPress={() => setShowSearchModal(true)}
          style={styles.iconBtn}>
          <Search size={20} color={theme.primaryTextColor} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate('ChatInfo', { groupId })}
          style={styles.iconBtn}>
          <Info size={20} color={theme.primaryTextColor} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <FlatList
          ref={flatListRef}
          data={reversedMessages}
          inverted
          keyExtractor={m => m.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          onScrollToIndexFailed={() => {}}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.25}
          ListFooterComponent={
            hasMore && isLoading ? (
              <View style={styles.loadMoreBtn}>
                <ActivityIndicator size="small" color={theme.primaryColour} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            isLoading ? (
              <View style={styles.emptyStateWrap}>
                <ActivityIndicator size="small" color={theme.primaryColour} />
              </View>
            ) : (
              <View style={styles.emptyStateWrap}>
                <CustomText variant="Small" color={theme.secondaryTextColor}>
                  No messages yet. Say hello!
                </CustomText>
              </View>
            )
          }
        />

        {(replyingTo || editingMessage) ? (() => {
          const bannerTarget = editingMessage || replyingTo;
          const bannerAtt = bannerTarget?.attachments?.[0];
          const bannerThumbUrl =
            bannerAtt && isImageAttachment(bannerAtt)
              ? resolveChatMediaUrl(bannerAtt.assetUrl || bannerAtt.asset || '')
              : '';
          const bannerExcerpt = bannerTarget?.isDeleted
            ? 'Message deleted'
            : stripHtml(bannerTarget?.content) ||
              bannerAtt?.fileName ||
              'Attachment';
          const replySenderLabel =
            replyingTo?.sender === currentUserId
              ? 'You'
              : getMemberName(replyingTo?.sender || '');

          return (
            <View
              style={[
                styles.composerBanner,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderTopColor: theme.borderSubtle01Color,
                },
              ]}>
              <View
                style={[
                  styles.composerBannerCard,
                  {
                    backgroundColor: theme.primaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View
                  style={[
                    styles.bannerAccentBar,
                    { backgroundColor: theme.primaryColour },
                  ]}
                />
                <View style={styles.bannerText}>
                  <View style={styles.bannerTitleRow}>
                    {editingMessage ? (
                      <Pencil size={12} color={theme.primaryColour} />
                    ) : (
                      <Reply size={13} color={theme.primaryColour} />
                    )}
                    <CustomText
                      variant="XSmall"
                      weight="Semibold"
                      color={theme.primaryColour}>
                      {editingMessage
                        ? 'Editing message'
                        : `Replying to ${replySenderLabel}`}
                    </CustomText>
                  </View>
                  <CustomText
                    variant="XSmall"
                    numberOfLines={2}
                    color={theme.secondaryTextColor}>
                    {bannerExcerpt}
                  </CustomText>
                </View>
                {bannerThumbUrl ? (
                  <Image
                    source={{ uri: bannerThumbUrl }}
                    style={styles.bannerThumb}
                    resizeMode="cover"
                  />
                ) : null}
                <TouchableOpacity
                  onPress={() => {
                    dispatch(setReplyingTo(null));
                    dispatch(setEditingMessage(null));
                    if (editingMessage) setInputText('');
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.bannerCloseBtn}>
                  <X size={17} color={theme.placeholderTextColor} />
                </TouchableOpacity>
              </View>
            </View>
          );
        })() : null}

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

        <View
          style={[
            styles.composer,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderTopColor: theme.borderSubtle01Color,
            },
          ]}>
          {!editingMessage ? (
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
          ) : null}
          <TouchableOpacity
            onPress={() => setEmojiPickerTarget('composer')}
            style={styles.composerIcon}>
            <Smile size={20} color={theme.secondaryTextColor} />
          </TouchableOpacity>
          <TextInput
            ref={inputRef}
            value={inputText}
            onChangeText={handleTextChange}
            placeholder={editingMessage ? 'Edit message...' : 'Write a message...'}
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
            {editingMessage ? (
              <Check size={17} color="#FFFFFF" />
            ) : (
              <Send size={17} color="#FFFFFF" />
            )}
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
                  <TouchableOpacity
                    onPress={() => {
                      const target = selectedMessage;
                      setSelectedMessage(null);
                      setEmojiPickerTarget(target);
                    }}
                    style={styles.emojiBtn}>
                    <Plus size={20} color={theme.secondaryTextColor} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    const target = selectedMessage;
                    setSelectedMessage(null);
                    triggerReply(target);
                  }}
                  style={[styles.sheetRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Reply size={18} color={theme.primaryTextColor} />
                  <CustomText variant="Medium">Reply</CustomText>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    const target = selectedMessage;
                    setSelectedMessage(null);
                    setForwardingMessage(target);
                  }}
                  style={[styles.sheetRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Forward size={18} color={theme.primaryTextColor} />
                  <CustomText variant="Medium">Forward</CustomText>
                </TouchableOpacity>

                {stripHtml(selectedMessage.content).length > 0 ? (
                  <TouchableOpacity
                    onPress={async () => {
                      const text = stripHtml(selectedMessage.content);
                      setSelectedMessage(null);
                      const ok = await copyTextToClipboard(text);
                      if (ok) {
                        dispatch(
                          showToast({
                            message: 'Copied to clipboard',
                            type: ToastType.success,
                          }),
                        );
                      }
                    }}
                    style={[styles.sheetRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                    <Copy size={18} color={theme.primaryTextColor} />
                    <CustomText variant="Medium">Copy Text</CustomText>
                  </TouchableOpacity>
                ) : null}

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
                      <Trash2 size={18} color={theme.textErrorColor} />
                      <CustomText variant="Medium" color={theme.textErrorColor}>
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

      <EmojiPickerModal
        visible={emojiPickerTarget !== null}
        title={emojiPickerTarget === 'composer' ? 'Insert Emoji' : 'Add Reaction'}
        onSelect={em => {
          if (emojiPickerTarget === 'composer') {
            setInputText(prev => `${prev}${em}`);
          } else if (emojiPickerTarget) {
            dispatch(
              toggleReactionOptimistic({
                groupId,
                message: emojiPickerTarget,
                rawEmoji: em,
                currentUserId,
              }),
            );
          }
          setEmojiPickerTarget(null);
        }}
        onClose={() => setEmojiPickerTarget(null)}
      />

      <ForwardMessageModal
        message={forwardingMessage}
        onClose={() => setForwardingMessage(null)}
      />

      <SearchMessagesModal
        visible={showSearchModal}
        groupId={groupId}
        onClose={() => setShowSearchModal(false)}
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
  messageList: { padding: 14, gap: 6, flexGrow: 1 },
  loadMoreBtn: { alignItems: 'center', paddingVertical: 10 },
  emptyStateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  dateDividerWrap: { alignItems: 'center', marginVertical: 10 },
  dateDividerPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 3 },
  msgRowGroupedTop: { marginTop: 6 },
  avatarSpacer: { width: 30 },
  msgRowMe: { justifyContent: 'flex-end' },
  msgRowOther: { justifyContent: 'flex-start' },
  forwardedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  replyBox: {
    padding: 6,
    borderRadius: 6,
    borderLeftWidth: 3,
    marginBottom: 2,
  },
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
  msgMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  reactionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  reactionPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  composerBanner: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    borderTopWidth: 1,
  },
  composerBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    paddingRight: 8,
    gap: 8,
  },
  bannerAccentBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  bannerText: {
    flex: 1,
    paddingVertical: 8,
    gap: 2,
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bannerThumb: {
    width: 36,
    height: 36,
    borderRadius: 6,
  },
  bannerCloseBtn: {
    padding: 4,
  },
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
