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
import { Check, Search, X } from 'lucide-react-native';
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
  openExternalUrl,
  resolveChatMediaUrl,
} from '../../utils/chatUtils';
import { stripHtml } from '../../utils/htmlUtils';
import { timeAgo } from '../../utils/timeManager';
import { Avatar } from '../Avatar';
import { CustomButton } from '../CustomButton';
import { CustomText } from '../CustomText';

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
  title?: string;
  onClose: () => void;
}> = ({ visible, url, title, onClose }) => {
  const resolved = resolveChatMediaUrl(url);
  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.previewRoot}>
        <View style={styles.previewBar}>
          <CustomText
            variant="Medium"
            weight="Semibold"
            overrideColor
            color="#FFFFFF"
            numberOfLines={1}
            style={styles.flex1}>
            {title || 'Image'}
          </CustomText>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <X size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <ScrollView
          contentContainerStyle={styles.previewBody}
          maximumZoomScale={4}
          minimumZoomScale={1}
          centerContent>
          {resolved ? (
            <Image
              source={{ uri: resolved }}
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
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.primaryBackgroundDefaultColor },
          ]}>
          <View style={styles.sheetHeader}>
            <CustomText variant="H6" weight="Semibold">
              {title}
            </CustomText>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.emojiScroll}>
            {CHAT_EMOJI_CATEGORIES.map(cat => (
              <View key={cat.label} style={styles.emojiCat}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}>
                  {cat.label.toUpperCase()}
                </CustomText>
                <View style={styles.emojiGrid}>
                  {cat.emojis.map(em => (
                    <TouchableOpacity
                      key={em}
                      onPress={() => onSelect(em)}
                      style={styles.emojiCell}>
                      <CustomText variant="H4">{em}</CustomText>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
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
    dispatch(
      forwardChatMessage({
        message,
        targetGroupIds: selectedIds,
        note,
      }),
    );
    dispatch(showToast({ message: 'Message forwarded', type: ToastType.success }));
    onClose();
  };

  return (
    <Modal
      visible={message !== null}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.primaryBackgroundDefaultColor },
          ]}>
          <View style={styles.sheetHeader}>
            <CustomText variant="H6" weight="Semibold">
              Forward Message
            </CustomText>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add a note (optional)..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[
              styles.inputBox,
              {
                color: theme.primaryTextColor,
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search chats..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[
              styles.inputBox,
              {
                color: theme.primaryTextColor,
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}
          />
          <ScrollView style={styles.listScroll}>
            {groups.map(g => {
              const display = getChatGroupDisplay(g, currentUserId, memberMap);
              const selected = selectedIds.includes(g.id);
              return (
                <TouchableOpacity
                  key={g.id}
                  onPress={() =>
                    setSelectedIds(prev =>
                      selected
                        ? prev.filter(id => id !== g.id)
                        : [...prev, g.id],
                    )
                  }
                  style={[
                    styles.row,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <Avatar
                    name={display.title}
                    uri={display.avatar}
                    size={36}
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <View style={styles.flex1}>
                    <CustomText variant="Medium" weight="Medium">
                      {display.title}
                    </CustomText>
                    <CustomText
                      variant="XSmall"
                      color={theme.placeholderTextColor}>
                      {display.subtitle}
                    </CustomText>
                  </View>
                  {selected ? (
                    <Check size={18} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <CustomButton
            text={`Send (${selectedIds.length})`}
            disabled={selectedIds.length === 0}
            onPress={handleForward}
          />
        </View>
      </View>
    </Modal>
  );
};

export const SearchMessagesModal: React.FC<{
  visible: boolean;
  groupId: string;
  onClose: () => void;
}> = ({ visible, groupId, onClose }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const membersById = useAppSelector(s => s.chat.membersById);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults([]);
      setLoading(false);
    }
  }, [visible]);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const runSearch = async () => {
    if (!slug || !query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const res = await dispatch(
      searchGroupMessages({ slug, groupId, query: query.trim() }),
    );
    setLoading(false);
    if (searchGroupMessages.fulfilled.match(res)) {
      setResults(res.payload);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.primaryBackgroundDefaultColor },
          ]}>
          <View style={styles.sheetHeader}>
            <CustomText variant="H6" weight="Semibold">
              Search Messages
            </CustomText>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>
          <View style={styles.searchBarRow}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={runSearch}
              returnKeyType="search"
              autoFocus
              placeholder="Search messages in this chat..."
              placeholderTextColor={theme.placeholderTextColor}
              style={[
                styles.inputBox,
                styles.flex1,
                {
                  color: theme.primaryTextColor,
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}
            />
            <TouchableOpacity
              onPress={runSearch}
              style={[
                styles.searchGoBtn,
                { backgroundColor: theme.primaryColour },
              ]}>
              <Search size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator color={theme.primaryColour} />
          ) : null}
          <ScrollView style={styles.listScroll}>
            {results.length === 0 ? (
              <CustomText
                variant="Small"
                color={theme.placeholderTextColor}
                style={styles.emptyCopy}>
                {query.trim()
                  ? 'No matching messages'
                  : 'Enter keywords and tap search'}
              </CustomText>
            ) : (
              results.map(msg => (
                <View
                  key={msg.id}
                  style={[
                    styles.searchItem,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <View style={styles.searchMeta}>
                    <CustomText variant="Small" weight="Semibold">
                      {getChatMemberName(memberMap[msg.sender])}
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
                    numberOfLines={3}>
                    {msg.isDeleted ? 'Message deleted' : stripHtml(msg.content)}
                  </CustomText>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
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

  const candidates = useMemo(() => {
    const existing = new Set(group?.members ?? []);
    const merged = buildChatMemberMap(membersById, workspaceMembers, userProfile);
    const q = query.trim().toLowerCase();
    return Object.entries(merged)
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
  }, [group, membersById, workspaceMembers, userProfile, query]);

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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.primaryBackgroundDefaultColor },
          ]}>
          <View style={styles.sheetHeader}>
            <CustomText variant="H6" weight="Semibold">
              Add Members
            </CustomText>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search teammates..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[
              styles.inputBox,
              {
                color: theme.primaryTextColor,
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}
          />
          <ScrollView style={styles.listScroll}>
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
                  <TouchableOpacity
                    key={m.id}
                    onPress={() =>
                      setSelectedIds(prev =>
                        selected
                          ? prev.filter(id => id !== m.id)
                          : [...prev, m.id],
                      )
                    }
                    style={[
                      styles.row,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Avatar
                      name={m.name}
                      uri={m.avatar}
                      size={34}
                      fallbackBackgroundColor={theme.primary500Color}
                    />
                    <View style={styles.flex1}>
                      <CustomText variant="Medium" weight="Medium">
                        {m.name}
                      </CustomText>
                      {m.email ? (
                        <CustomText
                          variant="XSmall"
                          color={theme.placeholderTextColor}>
                          {m.email}
                        </CustomText>
                      ) : null}
                    </View>
                    {selected ? (
                      <Check size={18} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
          <CustomButton
            text={`Add (${selectedIds.length})`}
            loading={submitting}
            disabled={selectedIds.length === 0}
            onPress={handleAdd}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  iconBtn: { padding: 4 },
  richText: { fontSize: 14.5, lineHeight: 20 },
  richLink: { textDecorationLine: 'underline' },
  previewRoot: { flex: 1, backgroundColor: '#000000' },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  previewBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImg: { width: '100%', height: '100%' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '82%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emojiScroll: { maxHeight: 320 },
  emojiCat: { gap: 8, marginBottom: 14 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiCell: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  listScroll: { maxHeight: 300 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchBarRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchGoBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchItem: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  searchMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emptyCopy: { paddingVertical: 16, textAlign: 'center' },
});
