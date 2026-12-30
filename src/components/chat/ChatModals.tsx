import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Search,
  Send,
  X,
} from 'lucide-react-native';
import { chatSocketService } from '../../api/chatSocketService';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  addMembersToGroup,
  forwardChatMessage,
  searchGroupMessages,
} from '../../store/slices/chatSlice';
import { showToast } from '../../store/slices/uiSlice';
import { ToastType } from '../../types/enums';
import type { ChatGroup, ChatMessage } from '../../types/models';
import {
  buildChatMemberMap,
  CHAT_EMOJI_CATEGORIES,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  getGroupMessageReadReceipt,
  getMessagePreviewText,
  openExternalUrl,
  resolveChatImageSource,
  resolveChatMediaUrl,
} from '../../utils/chatUtils';
import { stripHtml } from '../../utils/htmlUtils';
import { timeAgo } from '../../utils/timeManager';
import { Avatar } from '../Avatar';
import { CustomButton } from '../CustomButton';
import { CustomText } from '../CustomText';
import { ChatGroupAvatar } from './ChatGroupAvatar';
import { AnimatedScalePressable } from './ChatPrimitives';
import { ChatSheetModal } from './ChatSheetModal';

/** Renders plain text extracted from HTML with tappable HTTP/HTTPS links. */
export const ChatRichText: React.FC<{
  text: string;
  color: string;
  linkColor: string;
}> = ({ text, color, linkColor }) => {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s<>")\]]+)/gi;
  const parts: Array<{ text: string; isUrl: boolean }> = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = urlRegex.exec(text)) !== null) {
    if (match.index > cursor) {
      parts.push({ text: text.slice(cursor, match.index), isUrl: false });
    }
    parts.push({ text: match[0], isUrl: true });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), isUrl: false });
  }

  return (
    <Text style={[styles.richText, { color }]}>
      {parts.map((part, idx) =>
        part.isUrl ? (
          <Text
            key={idx}
            onPress={() => openExternalUrl(part.text)}
            style={[styles.richLink, { color: linkColor }]}>
            {part.text}
          </Text>
        ) : (
          <Text key={idx}>{part.text}</Text>
        ),
      )}
    </Text>
  );
};

export const ImagePreviewModal: React.FC<{
  visible: boolean;
  url: string;
  workspaceSlug?: string;
  title?: string;
  onClose: () => void;
}> = ({ visible, url, workspaceSlug, title, onClose }) => {
  const resolved = resolveChatMediaUrl(url, workspaceSlug);
  const imageSource = resolveChatImageSource(url, workspaceSlug);
  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <SafeAreaView style={styles.previewRoot}>
        <View style={styles.previewBar}>
          <View style={styles.flex1}>
            <CustomText
              variant="Medium"
              weight="Semibold"
              overrideColor
              color="#FFFFFF"
              numberOfLines={1}>
              {title || 'Image Preview'}
            </CustomText>
          </View>
          {resolved ? (
            <AnimatedScalePressable
              scaleTo={0.9}
              onPress={() => openExternalUrl(resolved, workspaceSlug)}
              style={styles.previewActionBtn}>
              <ExternalLink size={18} color="#FFFFFF" />
            </AnimatedScalePressable>
          ) : null}
          <AnimatedScalePressable
            scaleTo={0.9}
            onPress={onClose}
            style={styles.previewActionBtn}>
            <X size={20} color="#FFFFFF" />
          </AnimatedScalePressable>
        </View>
        <ScrollView
          contentContainerStyle={styles.previewBody}
          maximumZoomScale={4}
          minimumZoomScale={1}
          centerContent>
          {imageSource ? (
            <Image
              source={imageSource}
              style={styles.previewImg}
              resizeMode="contain"
            />
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

export const EmojiPickerModal: React.FC<{
  visible: boolean;
  title?: string;
  onSelect: (emoji: string) => void;
  onClose: () => void;
}> = ({ visible, title = 'Pick an emoji', onSelect, onClose }) => {
  const theme = useTheme();
  const [activeCat, setActiveCat] = useState(0);

  useEffect(() => {
    if (visible) {
      setActiveCat(0);
    }
  }, [visible]);

  const currentCategory = CHAT_EMOJI_CATEGORIES[activeCat] ?? CHAT_EMOJI_CATEGORIES[0];

  return (
    <ChatSheetModal
      visible={visible}
      onClose={onClose}
      title={title}
      maxHeightRatio={0.62}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catTabs}>
        {CHAT_EMOJI_CATEGORIES.map((cat, idx) => {
          const active = idx === activeCat;
          return (
            <AnimatedScalePressable
              key={cat.label}
              scaleTo={0.94}
              onPress={() => setActiveCat(idx)}
              style={[
                styles.catPill,
                {
                  backgroundColor: active
                    ? theme.secondaryBackgroundActiveColor
                    : theme.secondaryBackgroundDefaultColor,
                  borderColor: active
                    ? theme.primaryColour
                    : theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight={active ? 'Semibold' : 'Medium'}
                color={active ? theme.primaryColour : theme.secondaryTextColor}>
                {cat.label}
              </CustomText>
            </AnimatedScalePressable>
          );
        })}
      </ScrollView>

      <ScrollView
        style={styles.emojiScroll}
        contentContainerStyle={styles.emojiGrid}
        showsVerticalScrollIndicator={false}>
        {currentCategory.emojis.map(em => (
          <AnimatedScalePressable
            key={em}
            scaleTo={0.82}
            onPress={() => onSelect(em)}
            style={[
              styles.emojiCell,
              { backgroundColor: theme.secondaryBackgroundDefaultColor },
            ]}>
            <CustomText fontSize={24} lineHeight={28}>
              {em}
            </CustomText>
          </AnimatedScalePressable>
        ))}
      </ScrollView>
    </ChatSheetModal>
  );
};

export const ForwardMessageModal: React.FC<{
  message: ChatMessage | null;
  onClose: () => void;
}> = ({ message, onClose }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const currentUserId = userProfile?.id || '';
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const { groupMap, membersById } = useAppSelector(s => s.chat);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (message) {
      setSelectedIds([]);
      setNote('');
      setQuery('');
    }
  }, [message]);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(groupMap).filter(g => {
      if (!q) return true;
      return getChatGroupDisplay(g, currentUserId, memberMap)
        .title.toLowerCase()
        .includes(q);
    });
  }, [groupMap, query, currentUserId, memberMap]);

  const handleForward = () => {
    if (!message || selectedIds.length === 0) return;
    if (!chatSocketService.isConnected) {
      dispatch(
        showToast({
          message: 'Not connected to live chat. Please try again.',
          type: ToastType.failure,
        }),
      );
      return;
    }
    dispatch(
      forwardChatMessage({
        message,
        targetGroupIds: selectedIds,
        note,
      }),
    );
    dispatch(
      showToast({
        message:
          selectedIds.length === 1
            ? 'Message forwarded'
            : `Forwarded to ${selectedIds.length} chats`,
        type: ToastType.success,
      }),
    );
    onClose();
  };

  const forwardPreview = message
    ? getMessagePreviewText(message.content, message.attachments, message.isDeleted)
    : '';

  return (
    <ChatSheetModal
      visible={message !== null}
      onClose={onClose}
      title="Forward Message"
      subtitle="Select one or more conversations"
      maxHeightRatio={0.85}>
      {message ? (
        <View
          style={[
            styles.forwardPreviewCard,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View
            style={[
              styles.forwardAccentBar,
              { backgroundColor: theme.primaryColour },
            ]}
          />
          <View style={styles.forwardPreviewBody}>
            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={theme.primaryColour}>
              {getChatMemberName(memberMap[message.sender])}
            </CustomText>
            <CustomText
              variant="Small"
              color={theme.secondaryTextColor}
              numberOfLines={2}>
              {forwardPreview || 'Attachment'}
            </CustomText>
          </View>
        </View>
      ) : null}

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Add an optional note..."
        placeholderTextColor={theme.placeholderTextColor}
        style={[
          styles.textInputBox,
          {
            color: theme.primaryTextColor,
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}
      />

      <View
        style={[
          styles.searchInputWrap,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <Search size={16} color={theme.placeholderTextColor} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search people or groups..."
          placeholderTextColor={theme.placeholderTextColor}
          style={[styles.searchField, { color: theme.primaryTextColor }]}
        />
        {query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery('')}>
            <X size={15} color={theme.placeholderTextColor} />
          </TouchableOpacity>
        ) : null}
      </View>

      {selectedIds.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipStrip}>
          {selectedIds.map(id => {
            const g = groupMap[id];
            if (!g) return null;
            const d = getChatGroupDisplay(g, currentUserId, memberMap);
            return (
              <TouchableOpacity
                key={id}
                onPress={() => setSelectedIds(prev => prev.filter(x => x !== id))}
                style={[
                  styles.selectedChip,
                  {
                    backgroundColor: theme.secondaryBackgroundActiveColor,
                    borderColor: theme.borderPrimaryColor,
                  },
                ]}>
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={theme.primaryColour}
                  numberOfLines={1}>
                  {d.title}
                </CustomText>
                <X size={12} color={theme.primaryColour} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
        {groups.length === 0 ? (
          <CustomText
            variant="Small"
            color={theme.placeholderTextColor}
            style={styles.emptyCopy}>
            No matching conversations found
          </CustomText>
        ) : (
          groups.map(g => {
            const display = getChatGroupDisplay(g, currentUserId, memberMap);
            const selected = selectedIds.includes(g.id);
            return (
              <AnimatedScalePressable
                key={g.id}
                scaleTo={0.98}
                onPress={() =>
                  setSelectedIds(prev =>
                    selected
                      ? prev.filter(id => id !== g.id)
                      : [...prev, g.id],
                  )
                }
                style={[
                  styles.row,
                  {
                    borderBottomColor: theme.borderSubtle00Color,
                    backgroundColor: selected
                      ? theme.secondaryBackgroundActiveColor
                      : 'transparent',
                  },
                ]}>
                <ChatGroupAvatar
                  name={display.title}
                  uri={display.avatar}
                  isDm={display.isDm}
                  isMuted={g.isMuted}
                  size={40}
                />
                <View style={styles.flex1}>
                  <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                    {display.title}
                  </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.placeholderTextColor}>
                    {display.subtitle}
                  </CustomText>
                </View>
                <View
                  style={[
                    styles.checkCircle,
                    {
                      backgroundColor: selected
                        ? theme.primaryColour
                        : 'transparent',
                      borderColor: selected
                        ? theme.primaryColour
                        : theme.borderStrong01Color,
                    },
                  ]}>
                  {selected ? <Check size={13} color="#FFFFFF" /> : null}
                </View>
              </AnimatedScalePressable>
            );
          })
        )}
      </ScrollView>

      <View style={styles.footerBtnWrap}>
        <CustomButton
          text={
            selectedIds.length > 0
              ? `Forward to ${selectedIds.length}`
              : 'Select chats to forward'
          }
          leftIcon={<Send size={15} color="#FFFFFF" />}
          disabled={selectedIds.length === 0}
          onPress={handleForward}
        />
      </View>
    </ChatSheetModal>
  );
};

export const SearchMessagesModal: React.FC<{
  visible: boolean;
  groupId: string;
  onSelectMessage?: (messageId: string) => void;
  onClose: () => void;
}> = ({ visible, groupId, onSelectMessage, onClose }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const membersById = useAppSelector(s => s.chat.membersById);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults([]);
      setLoading(false);
      setHasSearched(false);
    }
  }, [visible]);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const runSearch = async () => {
    if (!slug || !query.trim()) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    setLoading(true);
    setHasSearched(true);
    const res = await dispatch(
      searchGroupMessages({ slug, groupId, query: query.trim() }),
    );
    setLoading(false);
    if (searchGroupMessages.fulfilled.match(res)) {
      setResults(res.payload);
    }
  };

  return (
    <ChatSheetModal
      visible={visible}
      onClose={onClose}
      title="Search in Chat"
      subtitle={
        hasSearched && !loading
          ? `${results.length} result${results.length === 1 ? '' : 's'}`
          : 'Find messages by keyword'
      }
      maxHeightRatio={0.82}>
      <View style={styles.searchBarRow}>
        <View
          style={[
            styles.searchInputWrap,
            styles.flex1,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <Search size={16} color={theme.placeholderTextColor} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={runSearch}
            returnKeyType="search"
            autoFocus
            placeholder="Search messages..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.searchField, { color: theme.primaryTextColor }]}
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                setQuery('');
                setResults([]);
                setHasSearched(false);
              }}>
              <X size={15} color={theme.placeholderTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
        <AnimatedScalePressable
          scaleTo={0.92}
          onPress={runSearch}
          style={[
            styles.searchGoBtn,
            { backgroundColor: theme.primaryColour },
          ]}>
          <Search size={18} color="#FFFFFF" />
        </AnimatedScalePressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={theme.primaryColour} />
          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            Searching conversation...
          </CustomText>
        </View>
      ) : (
        <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
          {results.length === 0 ? (
            <View style={styles.emptySearchWrap}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: theme.secondaryBackgroundDefaultColor },
                ]}>
                <Search size={22} color={theme.placeholderTextColor} />
              </View>
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.secondaryTextColor}>
                {hasSearched
                  ? 'No matching messages'
                  : 'Search conversation history'}
              </CustomText>
              <CustomText
                variant="XSmall"
                color={theme.placeholderTextColor}
                textAlign="center">
                {hasSearched
                  ? `No results found for "${query.trim()}"`
                  : 'Type a word or phrase and tap search to jump to a message.'}
              </CustomText>
            </View>
          ) : (
            results.map(msg => {
              const sender = memberMap[msg.sender];
              const senderName = getChatMemberName(sender);
              return (
                <AnimatedScalePressable
                  key={msg.id}
                  scaleTo={0.98}
                  onPress={() => {
                    onSelectMessage?.(msg.id);
                    onClose();
                  }}
                  style={[
                    styles.searchItem,
                    { borderBottomColor: theme.borderSubtle00Color },
                  ]}>
                  <Avatar
                    name={senderName}
                    uri={getChatMemberAvatar(sender)}
                    size={34}
                    rounded
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <View style={styles.flex1}>
                    <View style={styles.searchMeta}>
                      <CustomText variant="Small" weight="Semibold" numberOfLines={1}>
                        {senderName}
                      </CustomText>
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}>
                        {timeAgo(msg.createdAt)}
                      </CustomText>
                    </View>
                    <CustomText
                      variant="Small"
                      color={theme.secondaryTextColor}
                      numberOfLines={2}>
                      {msg.isDeleted ? 'Message deleted' : stripHtml(msg.content)}
                    </CustomText>
                  </View>
                  {onSelectMessage ? (
                    <ArrowRight size={15} color={theme.placeholderTextColor} />
                  ) : null}
                </AnimatedScalePressable>
              );
            })
          )}
        </ScrollView>
      )}
    </ChatSheetModal>
  );
};

export const AddGroupMembersModal: React.FC<{
  visible: boolean;
  group: ChatGroup | null;
  onClose: () => void;
}> = ({ visible, group, onClose }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const membersById = useAppSelector(s => s.chat.membersById);

  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setSelectedIds([]);
      setSubmitting(false);
    }
  }, [visible]);

  const allMerged = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const candidates = useMemo(() => {
    const existing = new Set(group?.members ?? []);
    const q = query.trim().toLowerCase();
    return Object.entries(allMerged)
      .map(([id, m]) => ({
        id,
        name: getChatMemberName(m),
        email: String(m.email ?? ''),
        avatar: getChatMemberAvatar(m),
      }))
      .filter(m => !existing.has(m.id) && m.id !== userProfile?.id)
      .filter(
        m =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q),
      );
  }, [group, allMerged, userProfile?.id, query]);

  const handleAdd = async () => {
    if (!slug || !group || selectedIds.length === 0) return;
    setSubmitting(true);
    const res = await dispatch(
      addMembersToGroup({ slug, groupId: group.id, members: selectedIds }),
    );
    setSubmitting(false);
    if (addMembersToGroup.fulfilled.match(res)) {
      dispatch(showToast({ message: 'Members added', type: ToastType.success }));
      onClose();
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Could not add members',
          type: ToastType.failure,
        }),
      );
    }
  };

  return (
    <ChatSheetModal
      visible={visible}
      onClose={onClose}
      title="Add Members"
      subtitle="Invite workspace teammates to this group"
      maxHeightRatio={0.82}>
      <View
        style={[
          styles.searchInputWrap,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <Search size={16} color={theme.placeholderTextColor} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search teammates..."
          placeholderTextColor={theme.placeholderTextColor}
          style={[styles.searchField, { color: theme.primaryTextColor }]}
        />
        {query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery('')}>
            <X size={15} color={theme.placeholderTextColor} />
          </TouchableOpacity>
        ) : null}
      </View>

      {selectedIds.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipStrip}>
          {selectedIds.map(id => {
            const name = getChatMemberName(allMerged[id]);
            return (
              <TouchableOpacity
                key={id}
                onPress={() => setSelectedIds(prev => prev.filter(x => x !== id))}
                style={[
                  styles.selectedChip,
                  {
                    backgroundColor: theme.secondaryBackgroundActiveColor,
                    borderColor: theme.borderPrimaryColor,
                  },
                ]}>
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={theme.primaryColour}
                  numberOfLines={1}>
                  {name}
                </CustomText>
                <X size={12} color={theme.primaryColour} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : null}

      <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
        {candidates.length === 0 ? (
          <CustomText
            variant="Small"
            color={theme.placeholderTextColor}
            style={styles.emptyCopy}>
            No additional teammates available
          </CustomText>
        ) : (
          candidates.map(m => {
            const selected = selectedIds.includes(m.id);
            return (
              <AnimatedScalePressable
                key={m.id}
                scaleTo={0.98}
                onPress={() =>
                  setSelectedIds(prev =>
                    selected
                      ? prev.filter(id => id !== m.id)
                      : [...prev, m.id],
                  )
                }
                style={[
                  styles.row,
                  {
                    borderBottomColor: theme.borderSubtle00Color,
                    backgroundColor: selected
                      ? theme.secondaryBackgroundActiveColor
                      : 'transparent',
                  },
                ]}>
                <Avatar
                  name={m.name}
                  uri={m.avatar}
                  size={38}
                  fallbackBackgroundColor={theme.primary500Color}
                />
                <View style={styles.flex1}>
                  <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                    {m.name}
                  </CustomText>
                  {m.email ? (
                    <CustomText
                      variant="XSmall"
                      color={theme.placeholderTextColor}
                      numberOfLines={1}>
                      {m.email}
                    </CustomText>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.checkCircle,
                    {
                      backgroundColor: selected
                        ? theme.primaryColour
                        : 'transparent',
                      borderColor: selected
                        ? theme.primaryColour
                        : theme.borderStrong01Color,
                    },
                  ]}>
                  {selected ? <Check size={13} color="#FFFFFF" /> : null}
                </View>
              </AnimatedScalePressable>
            );
          })
        )}
      </ScrollView>

      <View style={styles.footerBtnWrap}>
        <CustomButton
          text={
            selectedIds.length > 0
              ? `Add ${selectedIds.length} Member${selectedIds.length === 1 ? '' : 's'}`
              : 'Select members to add'
          }
          loading={submitting}
          disabled={selectedIds.length === 0}
          onPress={handleAdd}
        />
      </View>
    </ChatSheetModal>
  );
};

export const MessageInfoModal: React.FC<{
  message: ChatMessage | null;
  group: ChatGroup | null;
  onClose: () => void;
}> = ({ message, group, onClose }) => {
  const theme = useTheme();
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const currentUserId = userProfile?.id || '';
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const membersById = useAppSelector(s => s.chat.membersById);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const receipt = useMemo(
    () => getGroupMessageReadReceipt(group, message, currentUserId, memberMap),
    [group, message, currentUserId, memberMap],
  );

  const senderRecord = message ? memberMap[message.sender] : undefined;
  const senderName = message
    ? message.sender === currentUserId
      ? 'You'
      : getChatMemberName(senderRecord)
    : '';
  const previewText = message
    ? getMessagePreviewText(message.content, message.attachments, message.isDeleted)
    : '';

  const sentTimeLabel = useMemo(() => {
    if (!message?.createdAt) return '';
    const dt = new Date(message.createdAt);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleString([], {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [message?.createdAt]);

  const formatReadTime = (iso?: string | null): string => {
    if (!iso) return '';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    const now = new Date();
    const sameDay =
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate();
    if (sameDay) {
      return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return dt.toLocaleString([], {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <ChatSheetModal
      visible={message !== null}
      onClose={onClose}
      title="Message Info"
      subtitle={
        receipt.totalRecipients > 0
          ? `Read by ${receipt.readBy.length} of ${receipt.totalRecipients} member${
              receipt.totalRecipients === 1 ? '' : 's'
            }`
          : 'Group read receipts'
      }
      maxHeightRatio={0.82}>
      {message ? (
        <ScrollView
          style={styles.infoScroll}
          showsVerticalScrollIndicator={false}>
          {/* Message Preview Card (matches timely-fronted) */}
          <View
            style={[
              styles.forwardPreviewCard,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.forwardAccentBar,
                { backgroundColor: theme.primaryColour },
              ]}
            />
            <View style={styles.forwardPreviewBody}>
              <View style={styles.infoPreviewHeader}>
                <Avatar
                  name={getChatMemberName(senderRecord, senderName)}
                  uri={getChatMemberAvatar(senderRecord)}
                  size={20}
                  rounded
                  fallbackBackgroundColor={theme.primary500Color}
                />
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.primaryColour}
                  numberOfLines={1}
                  style={styles.flex1}>
                  {senderName}
                </CustomText>
                {sentTimeLabel ? (
                  <CustomText
                    fontSize={10.5}
                    lineHeight={14}
                    color={theme.placeholderTextColor}>
                    {sentTimeLabel}
                  </CustomText>
                ) : null}
              </View>
              <CustomText
                variant="Small"
                color={theme.primaryTextColor}
                numberOfLines={3}>
                {previewText || 'Attachment'}
              </CustomText>
            </View>
          </View>

          {/* Read By List */}
          <View style={styles.infoSectionHeader}>
            <CheckCheck size={15} color="#10B981" />
            <CustomText
              variant="Small"
              weight="Semibold"
              color={theme.primaryTextColor}>
              Read by
            </CustomText>
          </View>

          {receipt.readBy.length === 0 ? (
            <View
              style={[
                styles.infoEmptyCard,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText variant="Small" color={theme.placeholderTextColor}>
                No one has read yet
              </CustomText>
            </View>
          ) : (
            <View style={styles.infoListWrap}>
              {receipt.readBy.map(member => (
                <View
                  key={member.userId}
                  style={[
                    styles.infoMemberRow,
                    { borderBottomColor: theme.borderSubtle00Color },
                  ]}>
                  <Avatar
                    name={member.name}
                    uri={member.avatar}
                    size={36}
                    rounded
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <View style={styles.flex1}>
                    <CustomText
                      variant="Medium"
                      weight="Medium"
                      color={theme.primaryTextColor}
                      numberOfLines={1}>
                      {member.name}
                    </CustomText>
                    {member.email ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}
                        numberOfLines={1}>
                        {member.email}
                      </CustomText>
                    ) : null}
                  </View>
                  {member.readAt ? (
                    <View style={styles.infoTimeBadge}>
                      <CheckCheck size={13} color="#10B981" />
                      <CustomText
                        fontSize={11}
                        lineHeight={14}
                        color={theme.placeholderTextColor}>
                        {formatReadTime(member.readAt)}
                      </CustomText>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          )}

          {/* Yet to Read List */}
          {receipt.remaining.length > 0 ? (
            <>
              <View style={[styles.infoSectionHeader, styles.infoSectionSpacing]}>
                <Clock size={14} color={theme.placeholderTextColor} />
                <CustomText
                  variant="Small"
                  weight="Semibold"
                  color={theme.secondaryTextColor}>
                  Yet to read ({receipt.remaining.length})
                </CustomText>
              </View>
              <View style={styles.infoListWrap}>
                {receipt.remaining.map(member => (
                  <View
                    key={member.userId}
                    style={[
                      styles.infoMemberRow,
                      { borderBottomColor: theme.borderSubtle00Color },
                    ]}>
                    <Avatar
                      name={member.name}
                      uri={member.avatar}
                      size={36}
                      rounded
                      fallbackBackgroundColor={theme.primary500Color}
                    />
                    <View style={styles.flex1}>
                      <CustomText
                        variant="Medium"
                        weight="Medium"
                        color={theme.secondaryTextColor}
                        numberOfLines={1}>
                        {member.name}
                      </CustomText>
                      {member.email ? (
                        <CustomText
                          variant="XSmall"
                          color={theme.placeholderTextColor}
                          numberOfLines={1}>
                          {member.email}
                        </CustomText>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      ) : null}
    </ChatSheetModal>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  richText: { fontSize: 14.5, lineHeight: 20.5 },
  richLink: { textDecorationLine: 'underline', fontWeight: '500' },
  previewRoot: { flex: 1, backgroundColor: '#050505' },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  previewActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImg: { width: '100%', height: '100%' },
  catTabs: {
    gap: 8,
    paddingBottom: 12,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  emojiScroll: {
    maxHeight: 290,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 8,
    paddingBottom: 12,
  },
  emojiCell: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forwardPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 12,
  },
  forwardAccentBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  forwardPreviewBody: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  textInputBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  searchField: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  chipStrip: {
    gap: 8,
    paddingBottom: 10,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  listScroll: {
    maxHeight: 300,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnWrap: {
    paddingTop: 12,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  searchGoBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  loadingWrap: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptySearchWrap: {
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  searchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  emptyCopy: {
    paddingVertical: 28,
    textAlign: 'center',
  },
  infoScroll: {
    maxHeight: 440,
  },
  infoPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  infoSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  infoSectionSpacing: {
    marginTop: 16,
  },
  infoEmptyCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  infoListWrap: {
    marginBottom: 4,
  },
  infoMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
