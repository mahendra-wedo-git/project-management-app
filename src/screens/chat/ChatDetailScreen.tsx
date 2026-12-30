import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowLeft,
  Camera,
  Copy,
  FileText,
  Forward,
  Image as ImageIcon,
  Info,
  LogOut,
  Pencil,
  Plus,
  Reply,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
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
  fetchChatGroupDetails,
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
import { Shadows } from '../../theme/tokens';
import { ToastType } from '../../types/enums';
import type {
  ChatGroupLog,
  ChatMessage,
  GroupAttachment,
} from '../../types/models';
import {
  buildChatMemberMap,
  copyTextToClipboard,
  formatGroupLogMessage,
  formatMessageDateHeader,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  getMessagePreviewText,
  shouldShowDateHeader,
} from '../../utils/chatUtils';
import { stripHtml } from '../../utils/htmlUtils';
import { Avatar } from '../../components/Avatar';
import { CustomText } from '../../components/CustomText';
import { ChatGroupAvatar } from '../../components/chat/ChatGroupAvatar';
import {
  EmojiPickerModal,
  ForwardMessageModal,
  ImagePreviewModal,
  MessageInfoModal,
  SearchMessagesModal,
} from '../../components/chat/ChatModals';
import {
  AnimatedScalePressable,
  ChatMessagesSkeleton,
  ChatStatusBanner,
  ConnectionPulseDot,
  TypingIndicatorDots,
} from '../../components/chat/ChatPrimitives';
import { ChatSheetModal } from '../../components/chat/ChatSheetModal';
import { MessageBubble } from '../../components/chat/MessageBubble';
import { MessageComposer } from '../../components/chat/MessageComposer';

type Props = NativeStackScreenProps<RootStackParamList, 'ChatDetail'>;

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🎉', '🔥', '👀'];
const QUICK_STARTERS = ['Hey! 👋', 'Quick question', 'Got a minute?'];
const GROUP_TIME_WINDOW_MS = 5 * 60 * 1000;

type TimelineItem =
  | { kind: 'message'; key: string; createdAt?: string | null; data: ChatMessage }
  | { kind: 'log'; key: string; createdAt?: string | null; data: ChatGroupLog };

function isWithinGroupWindow(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return false;
  return Math.abs(ta - tb) <= GROUP_TIME_WINDOW_MS;
}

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
    logsByGroup,
    nextCursorByGroup,
    hasMoreByGroup,
    loadingMessagesByGroup,
    typingUsersByGroup,
    replyingTo,
    editingMessage,
    isSocketConnected,
  } = useAppSelector(s => s.chat);

  const group = groupMap[groupId];
  const messages = useMemo(
    () => messagesByGroup[groupId] || [],
    [messagesByGroup, groupId],
  );
  const logs = useMemo(
    () => logsByGroup[groupId] || [],
    [logsByGroup, groupId],
  );
  const nextCursor = nextCursorByGroup[groupId];
  const hasMore = Boolean(hasMoreByGroup[groupId]);
  const isLoading = Boolean(loadingMessagesByGroup[groupId]);
  const typingUserIds = useMemo(
    () => (typingUsersByGroup[groupId] || []).filter(id => id !== currentUserId),
    [typingUsersByGroup, groupId, currentUserId],
  );

  const [inputText, setInputText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<GroupAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [emojiPickerTarget, setEmojiPickerTarget] = useState<
    'composer' | ChatMessage | null
  >(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [messageInfoTarget, setMessageInfoTarget] = useState<ChatMessage | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title?: string;
  } | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(
    null,
  );
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const lastTypingSentAt = useRef<number>(0);
  const flatListRef = useRef<FlatList<TimelineItem>>(null);
  const inputRef = useRef<any>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sheetActionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasEditingRef = useRef(false);
  const knownMessageIdsRef = useRef<Set<string>>(new Set());
  const animatedMessageIdsRef = useRef<Set<string>>(new Set());
  const didSeedInitialIdsRef = useRef(false);
  const lastRequestedCursorRef = useRef<string | null>(null);
  const scrollFabAnim = useSharedValue(0);

  /**
   * iOS UIKit refuses to present a second <Modal> or Alert while the action
   * sheet's <Modal> is still running its 210ms dismiss animation. Wait for
   * dismissal to finish before invoking any follow-up modal/alert.
   */
  const runAfterActionSheetDismiss = useCallback((fn: () => void) => {
    setSelectedMessage(null);
    if (sheetActionTimerRef.current) {
      clearTimeout(sheetActionTimerRef.current);
    }
    sheetActionTimerRef.current = setTimeout(() => {
      sheetActionTimerRef.current = null;
      fn();
    }, 280);
  }, []);

  useEffect(() => {
    didSeedInitialIdsRef.current = false;
    knownMessageIdsRef.current = new Set();
    animatedMessageIdsRef.current = new Set();
    lastRequestedCursorRef.current = null;
    if (slug) {
      dispatch(openChatGroup({ slug, groupId, currentUserId }));
    } else {
      dispatch(setActiveGroupId(groupId));
    }
    return () => {
      dispatch(setActiveGroupId(null));
    };
  }, [dispatch, slug, groupId, currentUserId]);

  // Seed initial history IDs so only newly arriving/sent messages animate in
  useEffect(() => {
    if (messages.length === 0) return;
    if (!didSeedInitialIdsRef.current) {
      messages.forEach(m => knownMessageIdsRef.current.add(m.id));
      didSeedInitialIdsRef.current = true;
      return;
    }
    const last = messages[messages.length - 1];
    if (last && !knownMessageIdsRef.current.has(last.id)) {
      animatedMessageIdsRef.current.add(last.id);
    }
    messages.forEach(m => knownMessageIdsRef.current.add(m.id));
  }, [messages]);

  useEffect(() => {
    if (editingMessage) {
      wasEditingRef.current = true;
      setInputText(stripHtml(editingMessage.content));
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    } else if (wasEditingRef.current) {
      wasEditingRef.current = false;
      setInputText('');
    }
  }, [editingMessage]);

  useEffect(() => {
    scrollFabAnim.value = withSpring(showScrollBottom ? 1 : 0, {
      damping: 16,
      stiffness: 280,
    });
  }, [scrollFabAnim, showScrollBottom]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
      if (sheetActionTimerRef.current) {
        clearTimeout(sheetActionTimerRef.current);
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
    if (!group) {
      return { title: 'Chat', avatar: undefined, subtitle: '', isDm: false };
    }
    return getChatGroupDisplay(group, currentUserId, memberMap);
  }, [group, currentUserId, memberMap]);

  // Merge messages & group activity logs chronologically (matches timely-fronted groupChatData)
  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [];
    messages.forEach(m => {
      items.push({
        kind: 'message',
        key: `m-${m.id}`,
        createdAt: m.createdAt,
        data: m,
      });
    });
    logs.forEach(l => {
      items.push({
        kind: 'log',
        key: `l-${l.id}`,
        createdAt: l.createdAt,
        data: l,
      });
    });
    items.sort((a, b) => {
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return ta - tb;
    });
    return items;
  }, [messages, logs]);

  const reversedTimeline = useMemo(
    () => [...timeline].reverse(),
    [timeline],
  );

  // Latest peer read status for DM read receipts (matches timely-fronted message-item.tsx)
  const peerReadStatus = useMemo(() => {
    if (!headerDisplay.isDm) return null;
    return (
      (group?.readStatus ?? []).find(rs => rs.user && rs.user !== currentUserId) ??
      null
    );
  }, [currentUserId, group?.readStatus, headerDisplay.isDm]);

  const handleTextChange = useCallback(
    (text: string) => {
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
    },
    [currentUserId, groupId],
  );

  const uploadLocalFile = useCallback(
    async (uri: string, name: string, type: string) => {
      if (!slug) return;
      setUploading(true);
      const res = await dispatch(uploadChatAttachment({ slug, uri, name, type }));
      setUploading(false);
      if (uploadChatAttachment.fulfilled.match(res) && res.payload) {
        setPendingAttachments(prev => [...prev, res.payload]);
      } else {
        dispatch(
          showToast({ message: 'Failed to upload file', type: ToastType.failure }),
        );
      }
    },
    [dispatch, slug],
  );

  const handlePickImage = useCallback(
    async (fromCamera: boolean) => {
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
    },
    [uploadLocalFile],
  );

  const handlePickDocument = useCallback(async () => {
    setShowAttachmentMenu(false);
    try {
      const files = await pick({ allowMultiSelection: false });
      const file = files?.[0];
      if (!file?.uri) return;
      const MAX_FILE_BYTES = 5 * 1024 * 1024;
      if (typeof file.size === 'number' && file.size > MAX_FILE_BYTES) {
        dispatch(
          showToast({
            message: 'File size limit exceeded (max 5 MB).',
            type: ToastType.failure,
          }),
        );
        return;
      }
      await uploadLocalFile(
        file.uri,
        file.name || `document-${Date.now()}`,
        file.type || 'application/octet-stream',
      );
    } catch (err: any) {
      const code = String(err?.code ?? '');
      const msg = String(err?.message ?? '');
      const isCancel =
        code === 'OPERATION_CANCELED' ||
        code === 'DOCUMENT_PICKER_CANCELED' ||
        /cancel/i.test(msg);
      if (!isCancel) {
        dispatch(
          showToast({
            message: 'Could not open document picker.',
            type: ToastType.failure,
          }),
        );
      }
    }
  }, [dispatch, uploadLocalFile]);

  const handleSend = useCallback(() => {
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
        replyToId:
          replyingTo && !replyingTo.isOptimistic ? replyingTo.id : null,
      }),
    );
    setInputText('');
    setPendingAttachments([]);
    setEmojiPickerTarget(null);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [
    currentUserId,
    dispatch,
    editingMessage,
    groupId,
    inputText,
    pendingAttachments,
    replyingTo,
  ]);

  const handleQuickStarter = useCallback(
    (text: string) => {
      dispatch(
        sendMessageOptimistic({
          groupId,
          text,
          currentUserId,
          attachments: [],
          replyToId: null,
        }),
      );
    },
    [currentUserId, dispatch, groupId],
  );

  const handleLoadMore = useCallback(() => {
    if (
      !slug ||
      !hasMore ||
      !nextCursor ||
      isLoading ||
      messages.length === 0 ||
      lastRequestedCursorRef.current === nextCursor
    ) {
      return;
    }
    lastRequestedCursorRef.current = nextCursor;
    dispatch(fetchChatMessages({ slug, groupId, cursor: nextCursor })).then(
      res => {
        if (fetchChatMessages.rejected.match(res)) {
          lastRequestedCursorRef.current = null;
        }
      },
    );
  }, [dispatch, groupId, hasMore, isLoading, messages.length, nextCursor, slug]);

  const handleDeleteMsg = useCallback(
    (msg: ChatMessage) => {
      runAfterActionSheetDismiss(() => {
        Alert.alert('Delete Message', 'Delete this message for everyone?', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () =>
              dispatch(
                deleteMessageOptimistic({ groupId, message: msg, currentUserId }),
              ),
          },
        ]);
      });
    },
    [currentUserId, dispatch, groupId, runAfterActionSheetDismiss],
  );

  const triggerReply = useCallback(
    (msg: ChatMessage) => {
      if (msg.isDeleted || msg.isOptimistic) return;
      dispatch(setReplyingTo(msg));
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    },
    [dispatch],
  );

  const handleToggleReaction = useCallback(
    (msg: ChatMessage, emoji: string) => {
      dispatch(
        toggleReactionOptimistic({
          groupId,
          message: msg,
          rawEmoji: emoji,
          currentUserId,
        }),
      );
    },
    [currentUserId, dispatch, groupId],
  );

  const scrollToMessage = useCallback(
    (targetId: string) => {
      const idx = reversedTimeline.findIndex(
        it => it.kind === 'message' && it.data.id === targetId,
      );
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
      }, 1600);
    },
    [reversedTimeline],
  );

  const handleListScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      setShowScrollBottom(offsetY > 180);
    },
    [],
  );

  const handleScrollToBottom = useCallback(() => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const handleRemoveAttachment = useCallback((idx: number) => {
    setPendingAttachments(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const handleCancelContext = useCallback(() => {
    dispatch(setReplyingTo(null));
    dispatch(setEditingMessage(null));
    if (editingMessage) setInputText('');
  }, [dispatch, editingMessage]);

  const scrollFabStyle = useAnimatedStyle(() => ({
    opacity: scrollFabAnim.value,
    transform: [
      { scale: interpolate(scrollFabAnim.value, [0, 1], [0.65, 1]) },
      { translateY: interpolate(scrollFabAnim.value, [0, 1], [16, 0]) },
    ],
  }));

  const renderTimelineItem = useCallback(
    ({ item: entry, index: revIdx }: { item: TimelineItem; index: number }) => {
      const idx = timeline.length - 1 - revIdx;
      const prevEntry = idx > 0 ? timeline[idx - 1] : null;
      const nextEntry = idx < timeline.length - 1 ? timeline[idx + 1] : null;

      const showDateHeader = shouldShowDateHeader(
        entry.createdAt,
        prevEntry?.createdAt,
      );
      const dateHeaderLabel = showDateHeader
        ? formatMessageDateHeader(entry.createdAt)
        : '';

      if (entry.kind === 'log') {
        const log = entry.data;
        const action = (log.action || '').toLowerCase();
        const logText = formatGroupLogMessage(log, getMemberName);
        const LogIcon =
          action === 'added'
            ? UserPlus
            : action === 'removed'
            ? UserMinus
            : action === 'left'
            ? LogOut
            : Pencil;

        return (
          <View>
            {dateHeaderLabel ? (
              <View style={styles.dateDividerWrap}>
                <View
                  style={[
                    styles.dateDividerPill,
                    Shadows.xs2,
                    {
                      backgroundColor: theme.layer2BackgroundColor,
                      borderColor: theme.borderSubtle01Color,
                    },
                  ]}>
                  <CustomText
                    fontSize={11}
                    lineHeight={14}
                    weight="Medium"
                    color={theme.secondaryTextColor}>
                    {dateHeaderLabel}
                  </CustomText>
                </View>
              </View>
            ) : null}
            <View style={styles.logItemWrap}>
              <View
                style={[
                  styles.logItemPill,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <LogIcon
                  size={12.5}
                  color={theme.placeholderTextColor}
                  style={styles.logItemIcon}
                />
                <CustomText
                  fontSize={11.5}
                  lineHeight={15}
                  color={theme.secondaryTextColor}
                  style={styles.logItemText}>
                  {logText}
                </CustomText>
              </View>
            </View>
          </View>
        );
      }

      const item = entry.data;
      const prevMsg = prevEntry?.kind === 'message' ? prevEntry.data : null;
      const nextMsg = nextEntry?.kind === 'message' ? nextEntry.data : null;

      const nextShowsDate = nextEntry
        ? shouldShowDateHeader(nextEntry.createdAt, entry.createdAt)
        : true;

      const isFirstInGroup =
        !prevMsg ||
        showDateHeader ||
        prevMsg.sender !== item.sender ||
        !isWithinGroupWindow(item.createdAt, prevMsg.createdAt);

      const isLastInGroup =
        !nextMsg ||
        nextShowsDate ||
        nextMsg.sender !== item.sender ||
        !isWithinGroupWindow(nextMsg.createdAt, item.createdAt);

      const isMe = item.sender === currentUserId;
      let readState: 'sending' | 'sent' | 'delivered' | 'read' | undefined;
      if (isMe) {
        if (item.isOptimistic) {
          readState = 'sending';
        } else if (headerDisplay.isDm && peerReadStatus) {
          const lastReadMs = peerReadStatus.updatedAt
            ? Date.parse(peerReadStatus.updatedAt)
            : NaN;
          const msgMs = item.createdAt ? Date.parse(item.createdAt) : NaN;
          if (peerReadStatus.lastReadMessage === item.id) {
            readState = 'read';
          } else if (
            !Number.isNaN(lastReadMs) &&
            !Number.isNaN(msgMs) &&
            msgMs <= lastReadMs
          ) {
            readState = 'read';
          } else {
            readState = 'delivered';
          }
        } else {
          readState = 'delivered';
        }
      }

      return (
        <MessageBubble
          message={item}
          workspaceSlug={slug}
          isMe={isMe}
          isDm={headerDisplay.isDm}
          isFirstInGroup={isFirstInGroup}
          isLastInGroup={isLastInGroup}
          dateHeaderLabel={dateHeaderLabel}
          currentUserId={currentUserId}
          senderMember={memberMap[item.sender]}
          senderName={getMemberName(item.sender)}
          readState={readState}
          highlighted={highlightedMessageId === item.id}
          shouldAnimateEntrance={animatedMessageIdsRef.current.has(item.id)}
          memberMap={memberMap}
          onLongPress={setSelectedMessage}
          onReply={triggerReply}
          onToggleReaction={handleToggleReaction}
          onScrollToMessage={scrollToMessage}
          onPreviewImage={setPreviewImage}
        />
      );
    },
    [
      currentUserId,
      getMemberName,
      handleToggleReaction,
      headerDisplay.isDm,
      highlightedMessageId,
      memberMap,
      peerReadStatus,
      scrollToMessage,
      slug,
      theme.borderSubtle01Color,
      theme.layer2BackgroundColor,
      theme.placeholderTextColor,
      theme.secondaryBackgroundDefaultColor,
      theme.secondaryTextColor,
      timeline,
      triggerReply,
    ],
  );

  const typingBubble = useMemo(() => {
    if (typingUserIds.length === 0) return null;
    const firstTyper = memberMap[typingUserIds[0]];
    const firstName = getMemberName(typingUserIds[0]);
    const label =
      typingUserIds.length === 1
        ? `${firstName} is typing`
        : `${typingUserIds.length} people are typing`;

    return (
      <View style={styles.typingRow}>
        <Avatar
          name={firstName}
          uri={getChatMemberAvatar(firstTyper)}
          size={28}
          rounded
          fallbackBackgroundColor={theme.primary500Color}
        />
        <View
          style={[
            styles.typingBubbleCard,
            Shadows.xs2,
            {
              backgroundColor: theme.layer2BackgroundColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <TypingIndicatorDots size={6} gap={4} color={theme.primaryColour} />
          <CustomText
            fontSize={11}
            lineHeight={14}
            color={theme.placeholderTextColor}>
            {label}
          </CustomText>
        </View>
      </View>
    );
  }, [
    getMemberName,
    memberMap,
    theme.borderSubtle01Color,
    theme.layer2BackgroundColor,
    theme.placeholderTextColor,
    theme.primary500Color,
    theme.primaryColour,
    typingUserIds,
  ]);

  const replyAuthorName =
    replyingTo?.sender === currentUserId
      ? 'yourself'
      : getMemberName(replyingTo?.sender || '');

  const headerSubtitleText = typingUserIds.length > 0
    ? typingUserIds.length === 1
      ? `${getMemberName(typingUserIds[0])} typing`
      : `${typingUserIds.length} typing`
    : headerDisplay.isDm
    ? isSocketConnected
      ? 'Direct Message · Live'
      : 'Direct Message · Reconnecting'
    : headerDisplay.subtitle;

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      {/* Enhanced Chat Header */}
      <View
        style={[
          styles.header,
          Shadows.xs2,
          {
            backgroundColor: theme.primaryBackgroundDefaultColor,
            borderBottomColor: theme.borderSubtle01Color,
          },
        ]}>
        <AnimatedScalePressable
          scaleTo={0.88}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Back"
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          style={styles.backBtn}>
          <ArrowLeft size={21} color={theme.primaryTextColor} />
        </AnimatedScalePressable>

        <AnimatedScalePressable
          scaleTo={0.97}
          onPress={() => navigation.navigate('ChatInfo', { groupId })}
          style={styles.headerCenter}>
          <View style={styles.headerAvatarWrap}>
            <ChatGroupAvatar
              name={headerDisplay.title}
              uri={headerDisplay.avatar}
              isDm={headerDisplay.isDm}
              isMuted={group?.isMuted}
              size={38}
            />
            <View
              style={[
                styles.headerStatusWrap,
                { backgroundColor: theme.primaryBackgroundDefaultColor },
              ]}>
              <ConnectionPulseDot connected={isSocketConnected} size={4.5} />
            </View>
          </View>
          <View style={styles.headerTitleWrap}>
            <CustomText
              variant="Medium"
              weight="Semibold"
              numberOfLines={1}
              color={theme.primaryTextColor}>
              {headerDisplay.title}
            </CustomText>
            <View style={styles.headerSubtitleRow}>
              <CustomText
                fontSize={11.5}
                lineHeight={14}
                weight={typingUserIds.length > 0 ? 'Medium' : 'Regular'}
                color={
                  typingUserIds.length > 0
                    ? theme.primaryColour
                    : theme.placeholderTextColor
                }
                numberOfLines={1}>
                {headerSubtitleText}
              </CustomText>
              {typingUserIds.length > 0 ? (
                <TypingIndicatorDots
                  size={3.5}
                  gap={2}
                  color={theme.primaryColour}
                />
              ) : null}
            </View>
          </View>
        </AnimatedScalePressable>

        <View style={styles.headerActions}>
          <AnimatedScalePressable
            scaleTo={0.88}
            onPress={() => setShowSearchModal(true)}
            accessibilityLabel="Search messages"
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <Search size={17} color={theme.primaryTextColor} />
          </AnimatedScalePressable>
          <AnimatedScalePressable
            scaleTo={0.88}
            onPress={() => navigation.navigate('ChatInfo', { groupId })}
            accessibilityLabel="Chat details"
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <Info size={17} color={theme.primaryTextColor} />
          </AnimatedScalePressable>
        </View>
      </View>

      <ChatStatusBanner
        visible={!isSocketConnected}
        label="Reconnecting to live chat"
      />

      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: theme.canvasBackgroundColor }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.listStage}>
          <FlatList
            ref={flatListRef}
            data={reversedTimeline}
            inverted
            keyExtractor={it => it.key}
            renderItem={renderTimelineItem}
            initialNumToRender={16}
            maxToRenderPerBatch={12}
            windowSize={9}
            removeClippedSubviews={Platform.OS === 'android'}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            scrollEventThrottle={16}
            onScroll={handleListScroll}
            onScrollToIndexFailed={() => {}}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.25}
            contentContainerStyle={styles.messageList}
            ListHeaderComponent={typingBubble ?? undefined}
            ListFooterComponent={
              hasMore && isLoading && messages.length > 0 ? (
                <View style={styles.loadMoreWrap}>
                  <ActivityIndicator size="small" color={theme.primaryColour} />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              isLoading ? (
                <ChatMessagesSkeleton />
              ) : (
                <View style={styles.emptyWrap}>
                  <View
                    style={[
                      styles.emptyCard,
                      Shadows.xs,
                      {
                        backgroundColor: theme.layer2BackgroundColor,
                        borderColor: theme.borderSubtle01Color,
                      },
                    ]}>
                    <ChatGroupAvatar
                      name={headerDisplay.title}
                      uri={headerDisplay.avatar}
                      isDm={headerDisplay.isDm}
                      isMuted={group?.isMuted}
                      size={58}
                    />
                    <CustomText
                      variant="H6"
                      weight="Semibold"
                      textAlign="center"
                      color={theme.primaryTextColor}>
                      {headerDisplay.isDm
                        ? `Say hello to ${headerDisplay.title}`
                        : `Welcome to ${headerDisplay.title}`}
                    </CustomText>
                    <CustomText
                      variant="Small"
                      textAlign="center"
                      color={theme.secondaryTextColor}>
                      Start the conversation with a message or pick a quick starter below.
                    </CustomText>
                    <View style={styles.starterRow}>
                      {QUICK_STARTERS.map(starter => (
                        <AnimatedScalePressable
                          key={starter}
                          scaleTo={0.93}
                          onPress={() => handleQuickStarter(starter)}
                          style={[
                            styles.starterChip,
                            {
                              backgroundColor: theme.secondaryBackgroundActiveColor,
                              borderColor: theme.borderPrimaryColor,
                            },
                          ]}>
                          <CustomText
                            variant="XSmall"
                            weight="Semibold"
                            color={theme.primaryColour}>
                            {starter}
                          </CustomText>
                        </AnimatedScalePressable>
                      ))}
                    </View>
                  </View>
                </View>
              )
            }
          />

          {/* Animated Scroll-to-Bottom Button */}
          <Animated.View
            pointerEvents={showScrollBottom ? 'auto' : 'none'}
            style={[styles.scrollFabWrap, scrollFabStyle]}>
            <AnimatedScalePressable
              scaleTo={0.88}
              onPress={handleScrollToBottom}
              accessibilityLabel="Scroll to latest message"
              style={[
                styles.scrollFab,
                Shadows.sm,
                {
                  backgroundColor: theme.layer2BackgroundColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <ArrowDown size={19} color={theme.primaryColour} />
            </AnimatedScalePressable>
          </Animated.View>
        </View>

        <MessageComposer
          inputRef={inputRef}
          workspaceSlug={slug}
          value={inputText}
          onChangeText={handleTextChange}
          onSend={handleSend}
          onOpenAttachments={() => setShowAttachmentMenu(true)}
          onOpenEmoji={() => setEmojiPickerTarget('composer')}
          attachmentMenuOpen={showAttachmentMenu}
          uploading={uploading}
          pendingAttachments={pendingAttachments}
          onRemoveAttachment={handleRemoveAttachment}
          replyingTo={replyingTo}
          editingMessage={editingMessage}
          replyAuthorName={replyAuthorName}
          onCancelContext={handleCancelContext}
        />
      </KeyboardAvoidingView>

      {/* Attachment Picker Sheet */}
      <ChatSheetModal
        visible={showAttachmentMenu}
        onClose={() => setShowAttachmentMenu(false)}
        title="Share Attachment"
        subtitle="Send photos or documents in this chat"
        dismissKeyboardOnOpen
        maxHeightRatio={0.45}>
        <View style={styles.attachGrid}>
          <AnimatedScalePressable
            scaleTo={0.93}
            onPress={() => handlePickImage(false)}
            style={[
              styles.attachTile,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.attachIconCircle,
                { backgroundColor: 'rgba(63, 118, 255, 0.14)' },
              ]}>
              <ImageIcon size={22} color="#3F76FF" />
            </View>
            <CustomText variant="Small" weight="Medium">
              Gallery
            </CustomText>
          </AnimatedScalePressable>

          <AnimatedScalePressable
            scaleTo={0.93}
            onPress={() => handlePickImage(true)}
            style={[
              styles.attachTile,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.attachIconCircle,
                { backgroundColor: 'rgba(16, 185, 129, 0.14)' },
              ]}>
              <Camera size={22} color="#10B981" />
            </View>
            <CustomText variant="Small" weight="Medium">
              Camera
            </CustomText>
          </AnimatedScalePressable>

          <AnimatedScalePressable
            scaleTo={0.93}
            onPress={handlePickDocument}
            style={[
              styles.attachTile,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.attachIconCircle,
                { backgroundColor: 'rgba(139, 92, 246, 0.14)' },
              ]}>
              <FileText size={22} color="#8B5CF6" />
            </View>
            <CustomText variant="Small" weight="Medium">
              Document
            </CustomText>
          </AnimatedScalePressable>
        </View>
      </ChatSheetModal>

      {/* Message Long-press Actions Sheet */}
      <ChatSheetModal
        visible={selectedMessage !== null}
        onClose={() => setSelectedMessage(null)}
        dismissKeyboardOnOpen
        maxHeightRatio={0.7}>
        {selectedMessage ? (
          <View style={styles.msgActionSheet}>
            {/* Mini Message Preview */}
            <View
              style={[
                styles.actionPreviewCard,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={theme.primaryColour}>
                {selectedMessage.sender === currentUserId
                  ? 'You'
                  : getMemberName(selectedMessage.sender)}
              </CustomText>
              <CustomText
                variant="Small"
                color={theme.secondaryTextColor}
                numberOfLines={2}>
                {getMessagePreviewText(
                  selectedMessage.content,
                  selectedMessage.attachments,
                  selectedMessage.isDeleted,
                ) || 'Attachment'}
              </CustomText>
            </View>

            {/* Quick Reaction Pill Bar */}
            <View
              style={[
                styles.reactionBar,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              {QUICK_EMOJIS.map(em => (
                <AnimatedScalePressable
                  key={em}
                  scaleTo={0.78}
                  onPress={() => {
                    handleToggleReaction(selectedMessage, em);
                    setSelectedMessage(null);
                  }}
                  style={styles.quickEmojiBtn}>
                  <CustomText fontSize={23} lineHeight={27}>
                    {em}
                  </CustomText>
                </AnimatedScalePressable>
              ))}
              <AnimatedScalePressable
                scaleTo={0.85}
                onPress={() => {
                  const target = selectedMessage;
                  runAfterActionSheetDismiss(() => setEmojiPickerTarget(target));
                }}
                style={[
                  styles.quickEmojiBtn,
                  { backgroundColor: theme.tertiaryBackgroundDefaultColor },
                ]}>
                <Plus size={18} color={theme.secondaryTextColor} />
              </AnimatedScalePressable>
            </View>

            {/* Action Rows */}
            <View style={styles.actionRowsList}>
              <AnimatedScalePressable
                scaleTo={0.98}
                onPress={() => {
                  const target = selectedMessage;
                  setSelectedMessage(null);
                  triggerReply(target);
                }}
                style={[
                  styles.actionRow,
                  { borderBottomColor: theme.borderSubtle00Color },
                ]}>
                <View
                  style={[
                    styles.actionIconWrap,
                    { backgroundColor: theme.secondaryBackgroundActiveColor },
                  ]}>
                  <Reply size={16} color={theme.primaryColour} />
                </View>
                <CustomText variant="Medium" weight="Medium">
                  Reply
                </CustomText>
              </AnimatedScalePressable>

              <AnimatedScalePressable
                scaleTo={0.98}
                onPress={() => {
                  const target = selectedMessage;
                  runAfterActionSheetDismiss(() => setForwardingMessage(target));
                }}
                style={[
                  styles.actionRow,
                  { borderBottomColor: theme.borderSubtle00Color },
                ]}>
                <View
                  style={[
                    styles.actionIconWrap,
                    { backgroundColor: theme.secondaryBackgroundDefaultColor },
                  ]}>
                  <Forward size={16} color={theme.primaryTextColor} />
                </View>
                <CustomText variant="Medium" weight="Medium">
                  Forward
                </CustomText>
              </AnimatedScalePressable>

              {stripHtml(selectedMessage.content).length > 0 ? (
                <AnimatedScalePressable
                  scaleTo={0.98}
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
                  style={[
                    styles.actionRow,
                    selectedMessage.sender !== currentUserId
                      ? styles.noBottomBorder
                      : { borderBottomColor: theme.borderSubtle00Color },
                  ]}>
                  <View
                    style={[
                      styles.actionIconWrap,
                      { backgroundColor: theme.secondaryBackgroundDefaultColor },
                    ]}>
                    <Copy size={16} color={theme.primaryTextColor} />
                  </View>
                  <CustomText variant="Medium" weight="Medium">
                    Copy Text
                  </CustomText>
                </AnimatedScalePressable>
              ) : null}

              {selectedMessage.sender === currentUserId ? (
                <>
                  {!headerDisplay.isDm && !selectedMessage.isDeleted ? (
                    <AnimatedScalePressable
                      scaleTo={0.98}
                      onPress={() => {
                        const target = selectedMessage;
                        runAfterActionSheetDismiss(() => {
                          if (slug) {
                            dispatch(fetchChatGroupDetails({ slug, groupId }));
                          }
                          setMessageInfoTarget(target);
                        });
                      }}
                      style={[
                        styles.actionRow,
                        { borderBottomColor: theme.borderSubtle00Color },
                      ]}>
                      <View
                        style={[
                          styles.actionIconWrap,
                          { backgroundColor: theme.secondaryBackgroundActiveColor },
                        ]}>
                        <Info size={16} color={theme.primaryColour} />
                      </View>
                      <CustomText variant="Medium" weight="Medium">
                        Message Info
                      </CustomText>
                    </AnimatedScalePressable>
                  ) : null}

                  <AnimatedScalePressable
                    scaleTo={0.98}
                    onPress={() => {
                      dispatch(setEditingMessage(selectedMessage));
                      setSelectedMessage(null);
                    }}
                    style={[
                      styles.actionRow,
                      { borderBottomColor: theme.borderSubtle00Color },
                    ]}>
                    <View
                      style={[
                        styles.actionIconWrap,
                        { backgroundColor: theme.secondaryBackgroundDefaultColor },
                      ]}>
                      <Pencil size={16} color={theme.primaryTextColor} />
                    </View>
                    <CustomText variant="Medium" weight="Medium">
                      Edit Message
                    </CustomText>
                  </AnimatedScalePressable>

                  <AnimatedScalePressable
                    scaleTo={0.98}
                    onPress={() => handleDeleteMsg(selectedMessage)}
                    style={[styles.actionRow, styles.noBottomBorder]}>
                    <View
                      style={[
                        styles.actionIconWrap,
                        { backgroundColor: 'rgba(220, 62, 62, 0.12)' },
                      ]}>
                      <Trash2 size={16} color={theme.textErrorColor} />
                    </View>
                    <CustomText
                      variant="Medium"
                      weight="Medium"
                      color={theme.textErrorColor}>
                      Delete Message
                    </CustomText>
                  </AnimatedScalePressable>
                </>
              ) : null}
            </View>
          </View>
        ) : null}
      </ChatSheetModal>

      <EmojiPickerModal
        visible={emojiPickerTarget !== null}
        title={emojiPickerTarget === 'composer' ? 'Insert Emoji' : 'Add Reaction'}
        onSelect={em => {
          if (emojiPickerTarget === 'composer') {
            setInputText(prev => `${prev}${em}`);
          } else if (emojiPickerTarget) {
            handleToggleReaction(emojiPickerTarget, em);
          }
          setEmojiPickerTarget(null);
        }}
        onClose={() => setEmojiPickerTarget(null)}
      />

      <ForwardMessageModal
        message={forwardingMessage}
        onClose={() => setForwardingMessage(null)}
      />

      <MessageInfoModal
        message={messageInfoTarget}
        group={group ?? null}
        onClose={() => setMessageInfoTarget(null)}
      />

      <SearchMessagesModal
        visible={showSearchModal}
        groupId={groupId}
        onSelectMessage={scrollToMessage}
        onClose={() => setShowSearchModal(false)}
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
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
    zIndex: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerAvatarWrap: {
    position: 'relative',
  },
  headerStatusWrap: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    borderRadius: 999,
    padding: 1,
  },
  headerTitleWrap: {
    flex: 1,
    gap: 1,
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listStage: {
    flex: 1,
    position: 'relative',
  },
  messageList: {
    paddingVertical: 14,
    flexGrow: 1,
  },
  loadMoreWrap: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  dateDividerWrap: {
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 10,
  },
  dateDividerPill: {
    paddingHorizontal: 13,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  logItemWrap: {
    alignItems: 'center',
    paddingHorizontal: 20,
    marginVertical: 6,
  },
  logItemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '90%',
  },
  logItemIcon: {
    marginTop: 1,
  },
  logItemText: {
    flexShrink: 1,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 2,
  },
  typingBubbleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 32,
  },
  emptyCard: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingVertical: 26,
    gap: 10,
  },
  starterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  starterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  scrollFabWrap: {
    position: 'absolute',
    right: 14,
    bottom: 14,
  },
  scrollFab: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachGrid: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 8,
  },
  attachTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  attachIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgActionSheet: {
    gap: 12,
  },
  actionPreviewCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 2,
  },
  reactionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickEmojiBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRowsList: {
    gap: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  noBottomBorder: {
    borderBottomWidth: 0,
  },
  actionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
