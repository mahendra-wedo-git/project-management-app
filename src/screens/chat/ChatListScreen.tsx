import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BellOff,
  Check,
  CheckCheck,
  Clock,
  Inbox,
  Info,
  MessageSquare,
  MessageSquarePlus,
  Pin,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  createChatGroup,
  initializeChatWorkspace,
  respondChatRequest,
  sendChatRequest,
  toggleMuteChatGroup,
  togglePinChatGroup,
} from '../../store/slices/chatSlice';
import { showToast } from '../../store/slices/uiSlice';
import { getPaletteColor } from '../../theme/colors';
import { Shadows } from '../../theme/tokens';
import { StateEnum, ToastType } from '../../types/enums';
import type { ChatGroup, ChatMessage } from '../../types/models';
import {
  buildChatMemberMap,
  formatChatListTimestamp,
  getChatAccentIndex,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  getMessagePreviewText,
  isDirectMessageGroup,
} from '../../utils/chatUtils';
import { createChatGroupSchema } from '../../validation/schemas';
import { Avatar } from '../../components/Avatar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { FormInput } from '../../components/FormInput';
import { SwipeableTabs } from '../../components/SwipeableTabs';
import {
  AnimatedScalePressable,
  ChatListRedesignSkeleton,
  ConnectionPulseDot,
  TypingIndicatorDots,
} from '../../components/chat/ChatPrimitives';
import { ChatSheetModal } from '../../components/chat/ChatSheetModal';

type Nav = NativeStackNavigationProp<RootStackParamList>;

type FilterKey = 'all' | 'unread' | 'direct' | 'groups';

interface GroupForm {
  name: string;
}

interface ChatSection {
  key: string;
  title: string;
  data: ChatGroup[];
}

interface ChatRowProps {
  group: ChatGroup;
  title: string;
  avatar?: string;
  isDm: boolean;
  lastMessage?: ChatMessage | null;
  unread: number;
  typingText: string | null;
  currentUserId: string;
  isActive: boolean;
  onPress: (group: ChatGroup) => void;
  onLongPress: (group: ChatGroup) => void;
}

const ChatListRow = React.memo<ChatRowProps>(
  ({
    group,
    title,
    avatar,
    isDm,
    lastMessage,
    unread,
    typingText,
    currentUserId,
    isActive,
    onPress,
    onLongPress,
  }) => {
    const theme = useTheme();
    const sentByMe = Boolean(currentUserId && lastMessage?.sender === currentUserId);
    const hasUnread = unread > 0;
    const isTyping = Boolean(typingText);

    const messagePreview = lastMessage
      ? getMessagePreviewText(
          lastMessage.content,
          lastMessage.attachments,
          lastMessage.isDeleted,
        ) || 'Sent an attachment'
      : 'No messages yet';

    const timestamp = lastMessage?.createdAt
      ? formatChatListTimestamp(lastMessage.createdAt)
      : group.updatedAt
      ? formatChatListTimestamp(group.updatedAt)
      : '';

    const avatarFallbackBg = getPaletteColor(getChatAccentIndex(title || group.id));

    return (
      <AnimatedScalePressable
        scaleTo={0.98}
        onPress={() => onPress(group)}
        onLongPress={() => onLongPress(group)}
        delayLongPress={260}
        style={[
          styles.chatRow,
          {
            backgroundColor: isActive
              ? theme.secondaryBackgroundActiveColor
              : hasUnread
              ? theme.isDark
                ? 'rgba(63, 118, 255, 0.06)'
                : 'rgba(63, 118, 255, 0.04)'
              : 'transparent',
            borderBottomColor: theme.borderSubtle00Color,
          },
        ]}>
        <View style={styles.avatarWrap}>
          <Avatar
            name={title}
            uri={avatar}
            size={48}
            rounded
            fallbackBackgroundColor={avatarFallbackBg}
            fallbackIcon={!isDm ? <Users size={21} color="#FFFFFF" /> : undefined}
          />
          {isTyping ? (
            <View
              style={[
                styles.typingAvatarBadge,
                {
                  backgroundColor: theme.primaryColour,
                  borderColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <TypingIndicatorDots size={2.5} gap={1.5} color="#FFFFFF" />
            </View>
          ) : null}
        </View>

        <View style={styles.chatInfo}>
          <View style={styles.chatTop}>
            <View style={styles.chatTitleWrap}>
              <CustomText
                variant="Medium"
                weight={hasUnread ? 'Bold' : 'Semibold'}
                numberOfLines={1}
                color={theme.primaryTextColor}
                style={styles.chatTitle}>
                {title}
              </CustomText>
              {group.isMuted ? (
                <BellOff size={12.5} color={theme.placeholderTextColor} />
              ) : null}
            </View>

            <View style={styles.metaRight}>
              {group.isPinned ? (
                <Pin size={11.5} color={theme.primaryColour} />
              ) : null}
              {timestamp ? (
                <CustomText
                  fontSize={11.5}
                  lineHeight={14}
                  weight={hasUnread ? 'Semibold' : 'Regular'}
                  color={hasUnread ? theme.primaryColour : theme.placeholderTextColor}>
                  {timestamp}
                </CustomText>
              ) : null}
            </View>
          </View>

          <View style={styles.chatBottom}>
            {isTyping ? (
              <View style={styles.typingPreviewRow}>
                <CustomText
                  variant="Small"
                  weight="Medium"
                  color={theme.primaryColour}
                  numberOfLines={1}
                  style={styles.previewText}>
                  {typingText}
                </CustomText>
                <TypingIndicatorDots size={4} gap={2.5} color={theme.primaryColour} />
              </View>
            ) : (
              <View style={styles.previewRow}>
                {sentByMe && lastMessage && !lastMessage.isDeleted ? (
                  lastMessage.isOptimistic ? (
                    <Clock size={12} color={theme.placeholderTextColor} />
                  ) : (
                    <CheckCheck size={13} color={theme.primaryColour} />
                  )
                ) : null}
                <CustomText
                  variant="Small"
                  weight={hasUnread ? 'Medium' : 'Regular'}
                  color={
                    hasUnread
                      ? theme.primaryTextColor
                      : lastMessage?.isDeleted
                      ? theme.placeholderTextColor
                      : theme.secondaryTextColor
                  }
                  numberOfLines={1}
                  style={[
                    styles.previewText,
                    lastMessage?.isDeleted ? styles.italic : undefined,
                  ]}>
                  {sentByMe ? `You: ${messagePreview}` : messagePreview}
                </CustomText>
              </View>
            )}

            {hasUnread ? (
              <View
                style={[
                  styles.unreadBadge,
                  { backgroundColor: theme.primaryColour },
                ]}>
                <CustomText
                  fontSize={10.5}
                  lineHeight={13}
                  weight="Bold"
                  overrideColor
                  color="#FFFFFF">
                  {unread > 99 ? '99+' : unread}
                </CustomText>
              </View>
            ) : null}
          </View>
        </View>
      </AnimatedScalePressable>
    );
  },
  (prev, next) =>
    prev.group === next.group &&
    prev.title === next.title &&
    prev.avatar === next.avatar &&
    prev.isDm === next.isDm &&
    prev.lastMessage === next.lastMessage &&
    prev.unread === next.unread &&
    prev.typingText === next.typingText &&
    prev.isActive === next.isActive &&
    prev.currentUserId === next.currentUserId,
);

export const ChatListScreen: React.FC = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const navigation = useNavigation<Nav>();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const userProfile = useAppSelector(s => s.profile.userProfile);
  const currentUserId = userProfile?.id || '';
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const {
    groupsState,
    currentWorkspaceSlug,
    isSocketConnected,
    groupMap,
    membersById,
    lastMessages,
    unreadCounts,
    typingUsersByGroup,
    receivedRequests,
    sentRequests,
  } = useAppSelector(s => s.chat);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [actionGroup, setActionGroup] = useState<ChatGroup | null>(null);
  const [requestsModal, setRequestsModal] = useState(false);
  const [newDmModal, setNewDmModal] = useState(false);
  const [newGroupModal, setNewGroupModal] = useState(false);
  const [memberFilter, setMemberFilter] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);
  const [isPrivateGroup, setIsPrivateGroup] = useState(false);
  const [requestsTab, setRequestsTab] = useState<'received' | 'sent'>('received');

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<GroupForm>({
    resolver: yupResolver(createChatGroupSchema) as any,
    defaultValues: { name: '' },
  });

  useEffect(() => {
    if (slug && currentWorkspaceSlug !== slug && groupsState !== StateEnum.loading) {
      dispatch(initializeChatWorkspace({ slug }));
    }
  }, [dispatch, slug, currentWorkspaceSlug, groupsState]);

  const handleRefresh = useCallback(() => {
    if (slug) dispatch(initializeChatWorkspace({ slug }));
  }, [dispatch, slug]);

  const memberMap = useMemo(
    () => buildChatMemberMap(membersById, workspaceMembers, userProfile),
    [membersById, workspaceMembers, userProfile],
  );

  const getMemberName = useCallback(
    (uid: string) => getChatMemberName(memberMap[uid]),
    [memberMap],
  );

  const getGroupDisplay = useCallback(
    (g: ChatGroup) => {
      const display = getChatGroupDisplay(g, currentUserId, memberMap);
      return {
        ...display,
        title: display.title.charAt(0).toUpperCase() + display.title.slice(1),
      };
    },
    [currentUserId, memberMap],
  );

  const allGroupsSorted = useMemo(() => {
    return Object.values(groupMap).sort((a, b) => {
      const aTime =
        lastMessages[a.id]?.lastMessage?.createdAt || a.updatedAt || a.createdAt || '';
      const bTime =
        lastMessages[b.id]?.lastMessage?.createdAt || b.updatedAt || b.createdAt || '';
      return bTime.localeCompare(aTime);
    });
  }, [groupMap, lastMessages]);

  const counts = useMemo(() => {
    let unread = 0;
    let direct = 0;
    let groups = 0;
    allGroupsSorted.forEach(g => {
      if ((unreadCounts[g.id] || 0) > 0) unread += 1;
      if (isDirectMessageGroup(g) && !g.isIntegration) direct += 1;
      else groups += 1;
    });
    return {
      all: allGroupsSorted.length,
      unread,
      direct,
      groups,
    };
  }, [allGroupsSorted, unreadCounts]);

  const sections = useMemo<ChatSection[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = allGroupsSorted.filter(g => {
      if (q && !getGroupDisplay(g).title.toLowerCase().includes(q)) {
        return false;
      }
      if (activeFilter === 'unread') {
        return (unreadCounts[g.id] || 0) > 0;
      }
      if (activeFilter === 'direct') {
        return !g.isIntegration && isDirectMessageGroup(g);
      }
      if (activeFilter === 'groups') {
        return !isDirectMessageGroup(g);
      }
      return true;
    });

    const pinned = filtered.filter(g => g.isPinned);
    const groups = filtered.filter(g => !g.isPinned && !isDirectMessageGroup(g));
    const direct = filtered.filter(
      g => !g.isPinned && !g.isIntegration && isDirectMessageGroup(g),
    );

    const out: ChatSection[] = [];
    if (pinned.length > 0) {
      out.push({ key: 'pinned', title: 'Pinned', data: pinned });
    }
    if (groups.length > 0) {
      out.push({ key: 'groups', title: 'Groups', data: groups });
    }
    if (direct.length > 0) {
      out.push({ key: 'direct', title: 'Direct Messages', data: direct });
    }
    return out;
  }, [allGroupsSorted, searchQuery, activeFilter, unreadCounts, getGroupDisplay]);

  const otherMembers = useMemo(() => {
    const list: Array<{ id: string; name: string; email: string; avatar?: string }> = [];
    Object.entries(memberMap).forEach(([id, m]) => {
      if (!id || id === currentUserId) return;
      list.push({
        id,
        name: getChatMemberName(m),
        email: String(m.email || ''),
        avatar: getChatMemberAvatar(m),
      });
    });
    list.sort((a, b) => a.name.localeCompare(b.name));
    const q = memberFilter.trim().toLowerCase();
    return q
      ? list.filter(
          m => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
        )
      : list;
  }, [memberMap, currentUserId, memberFilter]);

  const pendingRequests = receivedRequests.filter(r => r.status === 'pending');

  const handleOpenGroup = useCallback(
    (group: ChatGroup) => {
      setActiveGroupId(group.id);
      navigation.navigate('ChatDetail', { groupId: group.id });
    },
    [navigation],
  );

  const handleLongPressGroup = useCallback((group: ChatGroup) => {
    setActionGroup(group);
  }, []);

  const handleStartDm = async (memberId: string) => {
    if (!slug) return;
    const existing = Object.values(groupMap).find(
      g =>
        isDirectMessageGroup(g) &&
        g.members.includes(memberId) &&
        g.members.includes(currentUserId),
    );
    if (existing) {
      setNewDmModal(false);
      navigation.navigate('ChatDetail', { groupId: existing.id });
      return;
    }
    const res = await dispatch(
      createChatGroup({ slug, members: [memberId], isPrivate: false }),
    );
    if (createChatGroup.fulfilled.match(res)) {
      setNewDmModal(false);
      navigation.navigate('ChatDetail', { groupId: res.payload.id });
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Could not start chat',
          type: ToastType.failure,
        }),
      );
    }
  };

  const onCreateGroup = async (values: GroupForm) => {
    if (!slug) return;
    if (selectedGroupMembers.length === 0) {
      dispatch(
        showToast({ message: 'Select at least one member', type: ToastType.warning }),
      );
      return;
    }
    const res = await dispatch(
      createChatGroup({
        slug,
        name: values.name.trim(),
        members: selectedGroupMembers,
        isPrivate: isPrivateGroup,
      }),
    );
    if (createChatGroup.fulfilled.match(res)) {
      setNewGroupModal(false);
      reset({ name: '' });
      setSelectedGroupMembers([]);
      setIsPrivateGroup(false);
      navigation.navigate('ChatDetail', { groupId: res.payload.id });
    } else {
      dispatch(
        showToast({
          message: (res.payload as string) || 'Failed to create group',
          type: ToastType.failure,
        }),
      );
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: ChatGroup }) => {
      const display = getGroupDisplay(item);
      const last = lastMessages[item.id]?.lastMessage;
      const unread = unreadCounts[item.id] || 0;
      const typingUsers = (typingUsersByGroup[item.id] || []).filter(
        id => id !== currentUserId,
      );
      const typingText =
        typingUsers.length === 1
          ? `${getMemberName(typingUsers[0])} is typing`
          : typingUsers.length > 1
          ? `${typingUsers.length} people typing`
          : null;

      return (
        <ChatListRow
          group={item}
          title={display.title}
          avatar={display.avatar}
          isDm={display.isDm}
          lastMessage={last}
          unread={unread}
          typingText={typingText}
          currentUserId={currentUserId}
          isActive={activeGroupId === item.id}
          onPress={handleOpenGroup}
          onLongPress={handleLongPressGroup}
        />
      );
    },
    [
      getGroupDisplay,
      lastMessages,
      unreadCounts,
      typingUsersByGroup,
      currentUserId,
      getMemberName,
      activeGroupId,
      handleOpenGroup,
      handleLongPressGroup,
    ],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: ChatSection }) => (
      <View style={styles.sectionHeaderRow}>
        <CustomText
          fontSize={11}
          lineHeight={14}
          weight="Bold"
          color={theme.placeholderTextColor}
          style={styles.sectionHeaderText}>
          {section.title.toUpperCase()}
        </CustomText>
        <View
          style={[
            styles.sectionCountPill,
            { backgroundColor: theme.secondaryBackgroundDefaultColor },
          ]}>
          <CustomText
            fontSize={10}
            lineHeight={13}
            weight="Semibold"
            color={theme.secondaryTextColor}>
            {section.data.length}
          </CustomText>
        </View>
      </View>
    ),
    [theme.placeholderTextColor, theme.secondaryBackgroundDefaultColor, theme.secondaryTextColor],
  );

  const filterChips: Array<{ key: FilterKey; label: string; count?: number }> = [
    { key: 'all', label: 'All' },
    { key: 'unread', label: 'Unread', count: counts.unread },
    { key: 'direct', label: 'Direct' },
    { key: 'groups', label: 'Groups' },
  ];

  const hasAnyGroups = allGroupsSorted.length > 0;
  const isFiltering = searchQuery.trim().length > 0 || activeFilter !== 'all';

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <CustomText variant="H3" weight="Bold">
              Chats
            </CustomText>
            <View
              style={[
                styles.connectionPill,
                {
                  backgroundColor: isSocketConnected
                    ? theme.isDark
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(16, 185, 129, 0.1)'
                    : theme.toastWarningColor,
                  borderColor: isSocketConnected
                    ? 'rgba(16, 185, 129, 0.25)'
                    : theme.toastWarningBorderColor,
                },
              ]}>
              <ConnectionPulseDot connected={isSocketConnected} size={6} />
              <CustomText
                fontSize={10.5}
                lineHeight={13}
                weight="Semibold"
                color={isSocketConnected ? '#10B981' : theme.toastWarningTextColor}>
                {isSocketConnected ? 'Live' : 'Connecting'}
              </CustomText>
            </View>
          </View>
        </View>

        <View style={styles.headerActions}>
          <AnimatedScalePressable
            scaleTo={0.9}
            onPress={() => setRequestsModal(true)}
            accessibilityLabel="Chat requests"
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <Inbox size={18} color={theme.primaryTextColor} />
            {pendingRequests.length > 0 ? (
              <View style={styles.reqBadge}>
                <CustomText
                  fontSize={9.5}
                  lineHeight={11}
                  weight="Bold"
                  overrideColor
                  color="#FFFFFF">
                  {pendingRequests.length > 9 ? '9+' : pendingRequests.length}
                </CustomText>
              </View>
            ) : null}
          </AnimatedScalePressable>

          <AnimatedScalePressable
            scaleTo={0.9}
            onPress={() => {
              setMemberFilter('');
              setNewGroupModal(true);
            }}
            accessibilityLabel="Create group chat"
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <Users size={18} color={theme.primaryTextColor} />
          </AnimatedScalePressable>

          <AnimatedScalePressable
            scaleTo={0.9}
            onPress={() => {
              setMemberFilter('');
              setNewDmModal(true);
            }}
            accessibilityLabel="New direct message"
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: theme.secondaryBackgroundActiveColor,
                borderColor: theme.borderPrimaryColor,
              },
            ]}>
            <MessageSquarePlus size={18} color={theme.primaryColour} />
          </AnimatedScalePressable>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: searchFocused
                ? theme.primaryColour
                : theme.borderSubtle01Color,
            },
          ]}>
          <Search
            size={16}
            color={searchFocused ? theme.primaryColour : theme.placeholderTextColor}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search conversations..."
            placeholderTextColor={theme.placeholderTextColor}
            returnKeyType="search"
            style={[styles.searchInput, { color: theme.primaryTextColor }]}
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[
                styles.clearBtn,
                { backgroundColor: theme.tertiaryBackgroundDefaultColor },
              ]}>
              <X size={12} color={theme.secondaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {groupsState === StateEnum.loading && !hasAnyGroups ? (
        <ChatListRedesignSkeleton />
      ) : (
        <>
          {/* Filter Chips */}
          {hasAnyGroups ? (
            <View style={styles.filtersWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filtersContent}>
                {filterChips.map(chip => {
                  const active = activeFilter === chip.key;
                  return (
                    <AnimatedScalePressable
                      key={chip.key}
                      scaleTo={0.94}
                      onPress={() => setActiveFilter(chip.key)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active
                            ? theme.primaryColour
                            : theme.secondaryBackgroundDefaultColor,
                          borderColor: active
                            ? theme.primaryColour
                            : theme.borderSubtle01Color,
                        },
                      ]}>
                      <CustomText
                        variant="XSmall"
                        weight={active ? 'Semibold' : 'Medium'}
                        overrideColor
                        color={active ? '#FFFFFF' : theme.secondaryTextColor}>
                        {chip.label}
                      </CustomText>
                      {chip.count && chip.count > 0 ? (
                        <View
                          style={[
                            styles.filterCountBadge,
                            {
                              backgroundColor: active
                                ? 'rgba(255,255,255,0.25)'
                                : theme.secondaryBackgroundActiveColor,
                            },
                          ]}>
                          <CustomText
                            fontSize={10}
                            lineHeight={12}
                            weight="Bold"
                            overrideColor
                            color={active ? '#FFFFFF' : theme.primaryColour}>
                            {chip.count}
                          </CustomText>
                        </View>
                      ) : null}
                    </AnimatedScalePressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <SectionList
            sections={sections}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            stickySectionHeadersEnabled={false}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={groupsState === StateEnum.loading}
                onRefresh={handleRefresh}
                tintColor={theme.primaryColour}
                colors={[theme.primaryColour]}
              />
            }
            contentContainerStyle={[
              styles.listContent,
              sections.length === 0 ? styles.listEmptyGrow : undefined,
            ]}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <View
                  style={[
                    styles.emptyIconStage,
                    {
                      backgroundColor: theme.secondaryBackgroundActiveColor,
                      borderColor: theme.borderPrimaryColor,
                    },
                  ]}>
                  {isFiltering ? (
                    <Search size={28} color={theme.primaryColour} />
                  ) : (
                    <MessageSquare size={28} color={theme.primaryColour} />
                  )}
                </View>
                <CustomText
                  variant="H5"
                  weight="Semibold"
                  color={theme.primaryTextColor}
                  textAlign="center">
                  {isFiltering
                    ? 'No matching chats'
                    : 'Start a conversation'}
                </CustomText>
                <CustomText
                  variant="Small"
                  color={theme.secondaryTextColor}
                  textAlign="center"
                  style={styles.emptyDesc}>
                  {isFiltering
                    ? 'Try another search term or clear your active filter.'
                    : 'Message teammates directly or create a group channel to collaborate in real time.'}
                </CustomText>
                <CustomButton
                  text={isFiltering ? 'Clear Filters' : 'New Message'}
                  leftIcon={
                    isFiltering ? undefined : (
                      <MessageSquarePlus size={16} color="#FFFFFF" />
                    )
                  }
                  onPress={() => {
                    if (isFiltering) {
                      setSearchQuery('');
                      setActiveFilter('all');
                    } else {
                      setMemberFilter('');
                      setNewDmModal(true);
                    }
                  }}
                  style={styles.emptyCta}
                />
              </View>
            }
          />
        </>
      )}

      {/* Floating Compose Button positioned above floating tab bar */}
      <AnimatedScalePressable
        scaleTo={0.9}
        onPress={() => {
          setMemberFilter('');
          setNewDmModal(true);
        }}
        accessibilityLabel="Start new message"
        style={[
          styles.fab,
          Shadows.md,
          {
            backgroundColor: theme.primaryColour,
            bottom: Math.max(insets.bottom, 12) + 74,
          },
        ]}>
        <MessageSquarePlus size={22} color="#FFFFFF" />
      </AnimatedScalePressable>

      {/* Long-press Group Action Sheet */}
      <ChatSheetModal
        visible={actionGroup !== null}
        onClose={() => setActionGroup(null)}
        title={actionGroup ? getGroupDisplay(actionGroup).title : undefined}
        subtitle={actionGroup ? getGroupDisplay(actionGroup).subtitle : undefined}
        maxHeightRatio={0.5}>
        {actionGroup ? (
          <View style={styles.sheetActionsList}>
            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => {
                if (slug) dispatch(togglePinChatGroup({ slug, group: actionGroup }));
                setActionGroup(null);
              }}
              style={[
                styles.sheetActionRow,
                { borderBottomColor: theme.borderSubtle00Color },
              ]}>
              <View
                style={[
                  styles.sheetActionIcon,
                  { backgroundColor: theme.secondaryBackgroundActiveColor },
                ]}>
                <Pin size={17} color={theme.primaryColour} />
              </View>
              <CustomText variant="Medium" weight="Medium">
                {actionGroup.isPinned ? 'Unpin Conversation' : 'Pin Conversation'}
              </CustomText>
            </AnimatedScalePressable>

            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => {
                if (slug) dispatch(toggleMuteChatGroup({ slug, group: actionGroup }));
                setActionGroup(null);
              }}
              style={[
                styles.sheetActionRow,
                { borderBottomColor: theme.borderSubtle00Color },
              ]}>
              <View
                style={[
                  styles.sheetActionIcon,
                  { backgroundColor: theme.secondaryBackgroundDefaultColor },
                ]}>
                <BellOff size={17} color={theme.primaryTextColor} />
              </View>
              <CustomText variant="Medium" weight="Medium">
                {actionGroup.isMuted
                  ? 'Unmute Notifications'
                  : 'Mute Notifications'}
              </CustomText>
            </AnimatedScalePressable>

            <AnimatedScalePressable
              scaleTo={0.98}
              onPress={() => {
                const gid = actionGroup.id;
                setActionGroup(null);
                navigation.navigate('ChatInfo', { groupId: gid });
              }}
              style={styles.sheetActionRow}>
              <View
                style={[
                  styles.sheetActionIcon,
                  { backgroundColor: theme.secondaryBackgroundDefaultColor },
                ]}>
                <Info size={17} color={theme.primaryTextColor} />
              </View>
              <CustomText variant="Medium" weight="Medium">
                Conversation Details
              </CustomText>
            </AnimatedScalePressable>
          </View>
        ) : null}
      </ChatSheetModal>

      {/* New Direct Message Sheet */}
      <ChatSheetModal
        visible={newDmModal}
        onClose={() => setNewDmModal(false)}
        title="New Direct Message"
        subtitle="Start a 1-on-1 chat with a teammate"
        maxHeightRatio={0.82}>
        <View
          style={[
            styles.modalSearchWrap,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <Search size={16} color={theme.placeholderTextColor} />
          <TextInput
            value={memberFilter}
            onChangeText={setMemberFilter}
            placeholder="Search teammates..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.modalSearchInput, { color: theme.primaryTextColor }]}
          />
          {memberFilter.length > 0 ? (
            <TouchableOpacity onPress={() => setMemberFilter('')}>
              <X size={15} color={theme.placeholderTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView style={styles.memberList} showsVerticalScrollIndicator={false}>
          {otherMembers.length === 0 ? (
            <CustomText
              variant="Small"
              color={theme.placeholderTextColor}
              style={styles.emptyModalCopy}>
              No matching teammates found
            </CustomText>
          ) : (
            otherMembers.map(m => (
              <AnimatedScalePressable
                key={m.id}
                scaleTo={0.98}
                onPress={() => handleStartDm(m.id)}
                style={[
                  styles.memberRow,
                  { borderBottomColor: theme.borderSubtle00Color },
                ]}>
                <Avatar
                  name={m.name}
                  uri={m.avatar}
                  size={40}
                  fallbackBackgroundColor={theme.primary500Color}
                />
                <View style={styles.memberText}>
                  <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                    {m.name}
                  </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.placeholderTextColor}
                    numberOfLines={1}>
                    {m.email}
                  </CustomText>
                </View>
                <MessageSquare size={16} color={theme.primaryColour} />
              </AnimatedScalePressable>
            ))
          )}
        </ScrollView>
      </ChatSheetModal>

      {/* New Group Chat Sheet */}
      <ChatSheetModal
        visible={newGroupModal}
        onClose={() => setNewGroupModal(false)}
        title="Create Group Chat"
        subtitle="Bring teammates together in one channel"
        maxHeightRatio={0.88}>
        <FormInput
          control={control}
          name="name"
          label="Group Name"
          required
          placeholder="e.g., Mobile Engineering"
        />

        <View
          style={[
            styles.switchCard,
            {
              backgroundColor: theme.secondaryBackgroundDefaultColor,
              borderColor: theme.borderSubtle01Color,
            },
          ]}>
          <View style={styles.memberText}>
            <CustomText variant="Medium" weight="Medium">
              Private Group
            </CustomText>
            <CustomText variant="XSmall" color={theme.placeholderTextColor}>
              Only invited members can view messages
            </CustomText>
          </View>
          <Switch
            value={isPrivateGroup}
            onValueChange={setIsPrivateGroup}
            trackColor={{
              false: theme.borderStrong01Color,
              true: theme.primaryColour,
            }}
          />
        </View>

        <View style={styles.memberPickerHeader}>
          <CustomText
            variant="XSmall"
            weight="Bold"
            color={theme.placeholderTextColor}>
            SELECT MEMBERS ({selectedGroupMembers.length})
          </CustomText>
        </View>

        {selectedGroupMembers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedChipsRow}>
            {selectedGroupMembers.map(id => (
              <TouchableOpacity
                key={id}
                onPress={() =>
                  setSelectedGroupMembers(prev => prev.filter(x => x !== id))
                }
                style={[
                  styles.selectedMemberChip,
                  {
                    backgroundColor: theme.secondaryBackgroundActiveColor,
                    borderColor: theme.borderPrimaryColor,
                  },
                ]}>
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={theme.primaryColour}>
                  {getMemberName(id)}
                </CustomText>
                <X size={12} color={theme.primaryColour} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        <ScrollView style={styles.groupMemberList} showsVerticalScrollIndicator={false}>
          {otherMembers.map(m => {
            const selected = selectedGroupMembers.includes(m.id);
            return (
              <AnimatedScalePressable
                key={m.id}
                scaleTo={0.98}
                onPress={() =>
                  setSelectedGroupMembers(prev =>
                    selected
                      ? prev.filter(id => id !== m.id)
                      : [...prev, m.id],
                  )
                }
                style={[
                  styles.memberRow,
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
                  size={36}
                  fallbackBackgroundColor={theme.primary500Color}
                />
                <View style={styles.memberText}>
                  <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                    {m.name}
                  </CustomText>
                  <CustomText
                    variant="XSmall"
                    color={theme.placeholderTextColor}
                    numberOfLines={1}>
                    {m.email}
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
          })}
        </ScrollView>

        <View style={styles.createGroupBtnWrap}>
          <CustomButton
            text="Create Group"
            loading={isSubmitting}
            onPress={handleSubmit(onCreateGroup)}
          />
        </View>
      </ChatSheetModal>

      {/* Chat Requests Sheet */}
      <ChatSheetModal
        visible={requestsModal}
        onClose={() => setRequestsModal(false)}
        title="Chat Requests"
        subtitle="Manage incoming and sent invites"
        maxHeightRatio={0.86}
        headerRight={
          <AnimatedScalePressable
            scaleTo={0.88}
            onPress={handleRefresh}
            style={[
              styles.refreshIconBtn,
              { backgroundColor: theme.secondaryBackgroundDefaultColor },
            ]}>
            <RefreshCw size={15} color={theme.secondaryTextColor} />
          </AnimatedScalePressable>
        }>
        <View style={styles.reqTabsWrap}>
          <SwipeableTabs
            tabs={[
              { key: 'received', label: `Received (${receivedRequests.length})` },
              { key: 'sent', label: `Sent (${sentRequests.length})` },
            ]}
            tabBarBackgroundColor="transparent"
            activeIndex={requestsTab === 'received' ? 0 : 1}
            onChangeIndex={idx =>
              setRequestsTab(idx === 0 ? 'received' : 'sent')
            }>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
              {receivedRequests.length === 0 ? (
                <CustomText
                  variant="Small"
                  color={theme.placeholderTextColor}
                  style={styles.emptyReqCopy}>
                  No incoming chat requests.
                </CustomText>
              ) : (
                receivedRequests.map(req => (
                  <View
                    key={req.id}
                    style={[
                      styles.memberRow,
                      { borderBottomColor: theme.borderSubtle00Color },
                    ]}>
                    <Avatar
                      name={getMemberName(req.sender)}
                      uri={getChatMemberAvatar(memberMap[req.sender])}
                      size={38}
                    />
                    <View style={styles.memberText}>
                      <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                        {getMemberName(req.sender)}
                      </CustomText>
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}>
                        Status: {req.status}
                      </CustomText>
                    </View>
                    {req.status === 'pending' ? (
                      <View style={styles.reqBtns}>
                        <AnimatedScalePressable
                          scaleTo={0.92}
                          onPress={() =>
                            slug &&
                            dispatch(
                              respondChatRequest({
                                slug,
                                requestId: req.id,
                                status: 'accepted',
                              }),
                            )
                          }
                          style={[
                            styles.acceptBtn,
                            { backgroundColor: theme.primaryColour },
                          ]}>
                          <CustomText
                            variant="XSmall"
                            weight="Semibold"
                            overrideColor
                            color="#FFFFFF">
                            Accept
                          </CustomText>
                        </AnimatedScalePressable>
                        <AnimatedScalePressable
                          scaleTo={0.92}
                          onPress={() =>
                            slug &&
                            dispatch(
                              respondChatRequest({
                                slug,
                                requestId: req.id,
                                status: 'rejected',
                              }),
                            )
                          }
                          style={[
                            styles.rejectBtn,
                            { borderColor: theme.borderSubtle01Color },
                          ]}>
                          <CustomText variant="XSmall" weight="Medium">
                            Decline
                          </CustomText>
                        </AnimatedScalePressable>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </ScrollView>

            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
              {sentRequests.length === 0 ? (
                <CustomText
                  variant="Small"
                  color={theme.placeholderTextColor}
                  style={styles.emptyReqCopy}>
                  No sent requests.
                </CustomText>
              ) : (
                sentRequests.map(req => (
                  <View
                    key={req.id}
                    style={[
                      styles.memberRow,
                      { borderBottomColor: theme.borderSubtle00Color },
                    ]}>
                    <Avatar
                      name={getMemberName(req.receiver)}
                      uri={getChatMemberAvatar(memberMap[req.receiver])}
                      size={38}
                    />
                    <View style={styles.memberText}>
                      <CustomText variant="Medium" weight="Medium" numberOfLines={1}>
                        {getMemberName(req.receiver)}
                      </CustomText>
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}>
                        {req.status}
                      </CustomText>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </SwipeableTabs>
        </View>

        <View
          style={[
            styles.sendNewDivider,
            { borderTopColor: theme.borderSubtle01Color },
          ]}>
          <CustomText
            fontSize={11}
            lineHeight={14}
            weight="Bold"
            color={theme.placeholderTextColor}
            style={styles.sendNewHeading}>
            SEND REQUEST TO TEAMMATE
          </CustomText>
          <ScrollView style={styles.sendNewList} showsVerticalScrollIndicator={false}>
            {otherMembers.map(m => (
              <View
                key={m.id}
                style={[
                  styles.memberRow,
                  { borderBottomColor: theme.borderSubtle00Color },
                ]}>
                <Avatar
                  name={m.name}
                  uri={m.avatar}
                  size={34}
                  fallbackBackgroundColor={theme.primary500Color}
                />
                <CustomText
                  variant="Small"
                  weight="Medium"
                  numberOfLines={1}
                  style={styles.memberNameFlex}>
                  {m.name}
                </CustomText>
                <AnimatedScalePressable
                  scaleTo={0.92}
                  onPress={async () => {
                    if (!slug) return;
                    const res = await dispatch(
                      sendChatRequest({ slug, receiverId: m.id }),
                    );
                    if (sendChatRequest.fulfilled.match(res)) {
                      dispatch(
                        showToast({
                          message: `Request sent to ${m.name}`,
                          type: ToastType.success,
                        }),
                      );
                    }
                  }}
                  style={[
                    styles.sendReqPill,
                    {
                      backgroundColor: theme.secondaryBackgroundActiveColor,
                      borderColor: theme.borderPrimaryColor,
                    },
                  ]}>
                  <UserPlus size={12} color={theme.primaryColour} />
                  <CustomText
                    variant="XSmall"
                    weight="Semibold"
                    color={theme.primaryColour}>
                    Invite
                  </CustomText>
                </AnimatedScalePressable>
              </View>
            ))}
          </ScrollView>
        </View>
      </ChatSheetModal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 12,
  },
  titleBlock: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  connectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  reqBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtersWrap: {
    paddingBottom: 8,
  },
  filtersContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterCountBadge: {
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 148,
  },
  listEmptyGrow: {
    flexGrow: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  sectionHeaderText: {
    letterSpacing: 0.6,
  },
  sectionCountPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatarWrap: {
    position: 'relative',
  },
  groupTypeBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typingAvatarBadge: {
    position: 'absolute',
    right: -3,
    bottom: -1,
    paddingHorizontal: 4,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInfo: {
    flex: 1,
    gap: 4,
  },
  chatTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chatTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chatTitle: {
    flexShrink: 1,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chatBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  typingPreviewRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  previewText: {
    flexShrink: 1,
  },
  italic: {
    fontStyle: 'italic',
  },
  unreadBadge: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 10,
  },
  emptyIconStage: {
    width: 68,
    height: 68,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyDesc: {
    maxWidth: 280,
  },
  emptyCta: {
    marginTop: 10,
    minWidth: 180,
  },
  fab: {
    position: 'absolute',
    right: 18,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetActionsList: {
    gap: 2,
  },
  sheetActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetActionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  memberList: {
    maxHeight: 360,
  },
  groupMemberList: {
    maxHeight: 240,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberText: {
    flex: 1,
    gap: 1,
  },
  memberNameFlex: {
    flex: 1,
  },
  emptyModalCopy: {
    paddingVertical: 28,
    textAlign: 'center',
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 14,
  },
  memberPickerHeader: {
    marginBottom: 8,
  },
  selectedChipsRow: {
    gap: 8,
    paddingBottom: 10,
  },
  selectedMemberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createGroupBtnWrap: {
    paddingTop: 12,
  },
  refreshIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reqTabsWrap: {
    height: 210,
  },
  emptyReqCopy: {
    paddingVertical: 24,
    textAlign: 'center',
  },
  sendNewDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    marginTop: 8,
  },
  sendNewHeading: {
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  sendNewList: {
    maxHeight: 165,
  },
  reqBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  acceptBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  rejectBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  sendReqPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
