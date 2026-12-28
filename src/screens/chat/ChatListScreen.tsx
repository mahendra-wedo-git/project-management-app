import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BellOff,
  Check,
  Inbox,
  MessageSquarePlus,
  Pin,
  RefreshCw,
  Search,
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
import { StateEnum, ToastType } from '../../types/enums';
import type { ChatGroup } from '../../types/models';
import {
  buildChatMemberMap,
  getChatGroupDisplay,
  getChatMemberAvatar,
  getChatMemberName,
  isDirectMessageGroup,
} from '../../utils/chatUtils';
import { stripHtml } from '../../utils/htmlUtils';
import { formatTime } from '../../utils/timeManager';
import { createChatGroupSchema } from '../../validation/schemas';
import { Avatar } from '../../components/Avatar';
import { CustomButton } from '../../components/CustomButton';
import { CustomText } from '../../components/CustomText';
import { SwipeableTabs } from '../../components/SwipeableTabs';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';
import { ChatListSkeleton } from '../../components/ShimmerLoader';

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface GroupForm {
  name: string;
}

export const ChatListScreen: React.FC = () => {
  const theme = useTheme();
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

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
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

  const categorized = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const all = Object.values(groupMap).sort((a, b) => {
      const aTime =
        lastMessages[a.id]?.lastMessage?.createdAt || a.updatedAt || a.createdAt || '';
      const bTime =
        lastMessages[b.id]?.lastMessage?.createdAt || b.updatedAt || b.createdAt || '';
      return bTime.localeCompare(aTime);
    });

    const filtered = q
      ? all.filter(g => getGroupDisplay(g).title.toLowerCase().includes(q))
      : all;

    return {
      pinned: filtered.filter(g => g.isPinned),
      direct: filtered.filter(
        g => !g.isPinned && !g.isIntegration && isDirectMessageGroup(g),
      ),
      groups: filtered.filter(
        g => !g.isPinned && !isDirectMessageGroup(g),
      ),
    };
  }, [groupMap, lastMessages, searchQuery, getGroupDisplay]);

  const otherMembers = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string; email: string; avatar?: string }> = [];
    workspaceMembers.forEach(item => {
      const m = item.member;
      if (!m?.id || m.id === currentUserId || seen.has(m.id)) return;
      seen.add(m.id);
      list.push({
        id: m.id,
        name:
          m.display_name ||
          `${m.first_name || ''} ${m.last_name || ''}`.trim() ||
          m.email ||
          'Member',
        email: m.email || '',
        avatar: m.avatar_url || m.avatar,
      });
    });
    const q = memberFilter.trim().toLowerCase();
    return q
      ? list.filter(
        m => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
      )
      : list;
  }, [workspaceMembers, currentUserId, memberFilter]);

  const pendingRequests = receivedRequests.filter(r => r.status === 'pending');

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
      dispatch(showToast({ message: 'Select at least one member', type: ToastType.warning }));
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

  const renderRow = (group: ChatGroup) => {
    const { title, avatar, isDm } = getGroupDisplay(group);
    const last = lastMessages[group.id]?.lastMessage;
    const unread = unreadCounts[group.id] || 0;
    const typingUsers = (typingUsersByGroup[group.id] || []).filter(
      id => id !== currentUserId,
    );
    const typingText =
      typingUsers.length === 1
        ? `${getMemberName(typingUsers[0])} is typing...`
        : typingUsers.length > 1
        ? `${typingUsers.length} people are typing...`
        : null;
    const messagePreview = last
      ? last.isDeleted
        ? 'Message deleted'
        : stripHtml(last.content) ||
          (last.attachments.length > 0 ? 'Sent an attachment' : '')
      : 'No messages yet';
    const sentByCurrentUser = Boolean(
      currentUserId && last?.sender === currentUserId,
    );
    const preview = typingText
      ? typingText
      : `${sentByCurrentUser ? 'You: ' : ''}${messagePreview}`;

    return (
      <TouchableOpacity
        key={group.id}
        activeOpacity={0.75}
        onPress={() => {
          setActiveGroupId(group.id);
          navigation.navigate('ChatDetail', { groupId: group.id });
        }}
        onLongPress={() => setActionGroup(group)}
        style={[
          styles.chatRow,
          { borderBottomColor: theme.borderSubtle01Color },
          activeGroupId === group.id && {
            backgroundColor: theme.primaryBackgroundSelectedColour,
          },
        ]}>
        <Avatar
          name={title}
          uri={avatar}
          size={38}
          rounded
          fallbackBackgroundColor={theme.primary500Color}
          fallbackIcon={!isDm ? <Users size={17} color="#FFFFFF" /> : undefined}
        />
        <View style={styles.chatInfo}>
          <View style={styles.chatTop}>
            <CustomText variant="Medium" weight="Medium" numberOfLines={1} style={styles.chatTitle}>
              {title}
            </CustomText>
            <View style={styles.badges}>
              {group.isMuted ? <BellOff size={13} color={theme.placeholderTextColor} /> : null}
              {last?.createdAt ? (
                <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                  {formatTime(last.createdAt)}
                </CustomText>
              ) : null}
            </View>
          </View>

          <View style={styles.chatBottom}>
            <CustomText
              variant="Small"
              color={typingText ? theme.primaryColour : theme.secondaryTextColor}
              numberOfLines={1}
              style={styles.preview}>
              {preview}
            </CustomText>
            {unread > 0 ? (
              <View style={[styles.unreadBadge, { backgroundColor: theme.primaryColour }]}>
                <CustomText variant="XSmall" weight="Bold" color="#FFFFFF">
                  {unread > 99 ? '99+' : unread}
                </CustomText>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSection = (label: string, items: ChatGroup[]) => {
    if (items.length === 0) return null;
    return (
      <View style={styles.section}>
        <CustomText
          variant="Small"
          weight="Semibold"
          color={theme.secondaryTextColor}
          style={styles.sectionHeader}>
          {label}
        </CustomText>
        {items.map(renderRow)}
      </View>
    );
  };

  const hasAny =
    categorized.pinned.length > 0 ||
    categorized.direct.length > 0 ||
    categorized.groups.length > 0;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
      <View style={[styles.header, { borderBottomColor: theme.borderSubtle01Color }]}>
        {showSearch ? (
          <View style={styles.searchWrap}>
            <Search size={18} color={theme.placeholderTextColor} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search chats or people..."
              placeholderTextColor={theme.placeholderTextColor}
              autoFocus
              style={[styles.searchInput, { color: theme.primaryTextColor }]}
            />
            <TouchableOpacity
              onPress={() => {
                setShowSearch(false);
                setSearchQuery('');
              }}>
              <X size={20} color={theme.primaryTextColor} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.titleRow}>
              <CustomText variant="H4" weight="Bold">
                Chats
              </CustomText>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isSocketConnected ? '#10B981' : '#F59E0B' },
                ]}
              />
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={() => setShowSearch(true)} style={styles.iconBtn}>
                <Search size={20} color={theme.primaryTextColor} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setRequestsModal(true)} style={styles.iconBtn}>
                <Inbox size={20} color={theme.primaryTextColor} />
                {pendingRequests.length > 0 ? (
                  <View style={styles.reqBadge}>
                    <CustomText variant="XSmall" weight="Bold" color="#FFFFFF">
                      {pendingRequests.length}
                    </CustomText>
                  </View>
                ) : null}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setMemberFilter('');
                  setNewGroupModal(true);
                }}
                style={styles.iconBtn}>
                <Users size={20} color={theme.primaryTextColor} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setMemberFilter('');
                  setNewDmModal(true);
                }}
                style={styles.iconBtn}>
                <MessageSquarePlus size={20} color={theme.primaryColour} />
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {groupsState === StateEnum.loading && !hasAny ? (
        <ChatListSkeleton />
      ) : (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={groupsState === StateEnum.loading}
              onRefresh={handleRefresh}
            />
          }
          contentContainerStyle={styles.scrollContent}>
          {!hasAny ? (
            <View style={styles.emptyWrap}>
              <EmptyState
                title="No conversations yet"
                description="Start a direct message or create a group channel with your teammates."
                actionLabel="Start New Chat"
                onActionPress={() => setNewDmModal(true)}
              />
            </View>
          ) : (
            <>
              {renderSection('Pinned', categorized.pinned)}
              {renderSection('Groups', categorized.groups)}
              {renderSection('Recent', categorized.direct)}
            </>
          )}
        </ScrollView>
      )}

      {/* Long-press Group Action Modal */}
      <Modal
        visible={actionGroup !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActionGroup(null)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setActionGroup(null)}
          style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            {actionGroup ? (
              <>
                <CustomText variant="H6" weight="Semibold">
                  {getGroupDisplay(actionGroup).title}
                </CustomText>
                <TouchableOpacity
                  onPress={() => {
                    if (slug) dispatch(togglePinChatGroup({ slug, group: actionGroup }));
                    setActionGroup(null);
                  }}
                  style={[styles.actionRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Pin size={18} color={theme.primaryTextColor} />
                  <CustomText variant="Medium">
                    {actionGroup.isPinned ? 'Unpin Chat' : 'Pin Chat'}
                  </CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    if (slug) dispatch(toggleMuteChatGroup({ slug, group: actionGroup }));
                    setActionGroup(null);
                  }}
                  style={[styles.actionRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <BellOff size={18} color={theme.primaryTextColor} />
                  <CustomText variant="Medium">
                    {actionGroup.isMuted ? 'Unmute Notifications' : 'Mute Notifications'}
                  </CustomText>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    const gid = actionGroup.id;
                    setActionGroup(null);
                    navigation.navigate('ChatInfo', { groupId: gid });
                  }}
                  style={styles.actionRow}>
                  <Users size={18} color={theme.primaryTextColor} />
                  <CustomText variant="Medium">Chat Info</CustomText>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* New Direct Message Modal */}
      <Modal
        visible={newDmModal}
        transparent
        animationType="slide"
        onRequestClose={() => setNewDmModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            <View style={styles.sheetHeader}>
              <CustomText variant="H6" weight="Semibold">
                New Direct Message
              </CustomText>
              <TouchableOpacity onPress={() => setNewDmModal(false)}>
                <X size={20} color={theme.primaryTextColor} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={memberFilter}
              onChangeText={setMemberFilter}
              placeholder="Search teammates..."
              placeholderTextColor={theme.placeholderTextColor}
              style={[
                styles.modalSearch,
                {
                  color: theme.primaryTextColor,
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}
            />
            <ScrollView style={styles.memberList}>
              {otherMembers.map(m => (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => handleStartDm(m.id)}
                  style={[styles.memberRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Avatar
                    name={m.name}
                    uri={m.avatar}
                    size={36}
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <View style={styles.memberText}>
                    <CustomText variant="Medium" weight="Medium">
                      {m.name}
                    </CustomText>
                    <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                      {m.email}
                    </CustomText>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* New Group Chat Modal */}
      <Modal
        visible={newGroupModal}
        transparent
        animationType="slide"
        onRequestClose={() => setNewGroupModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            <View style={styles.sheetHeader}>
              <CustomText variant="H6" weight="Semibold">
                Create Group Chat
              </CustomText>
              <TouchableOpacity onPress={() => setNewGroupModal(false)}>
                <X size={20} color={theme.primaryTextColor} />
              </TouchableOpacity>
            </View>
            <FormInput
              control={control}
              name="name"
              label="Group Name"
              required
              placeholder="e.g., Mobile Engineering"
            />
            <View style={styles.switchRow}>
              <CustomText variant="Medium">Private Group</CustomText>
              <Switch
                value={isPrivateGroup}
                onValueChange={setIsPrivateGroup}
                trackColor={{ false: theme.borderSubtle01Color, true: theme.primaryColour }}
              />
            </View>
            <CustomText variant="Small" color={theme.secondaryTextColor}>
              Select Members ({selectedGroupMembers.length})
            </CustomText>
            <ScrollView style={styles.memberList}>
              {otherMembers.map(m => {
                const selected = selectedGroupMembers.includes(m.id);
                return (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() =>
                      setSelectedGroupMembers(prev =>
                        selected ? prev.filter(id => id !== m.id) : [...prev, m.id],
                      )
                    }
                    style={[styles.memberRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                    <Avatar
                      name={m.name}
                      uri={m.avatar}
                      size={32}
                      fallbackBackgroundColor={theme.primary500Color}
                    />
                    <CustomText variant="Medium" style={styles.memberNameFlex}>
                      {m.name}
                    </CustomText>
                    {selected ? <Check size={18} color={theme.primaryColour} /> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <CustomButton
              text="Create Group"
              loading={isSubmitting}
              onPress={handleSubmit(onCreateGroup)}
            />
          </View>
        </View>
      </Modal>

      {/* Chat Requests Modal */}
      <Modal
        visible={requestsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setRequestsModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
            <View style={styles.sheetHeader}>
              <CustomText variant="H6" weight="Semibold">
                Chat Requests
              </CustomText>
              <View style={styles.headerActions}>
                <TouchableOpacity onPress={handleRefresh} style={styles.iconBtn}>
                  <RefreshCw size={18} color={theme.secondaryTextColor} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setRequestsModal(false)}>
                  <X size={20} color={theme.primaryTextColor} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.reqTabsWrap}>
              <SwipeableTabs
                tabs={[
                  { key: 'received', label: `Received (${receivedRequests.length})` },
                  { key: 'sent', label: `Sent (${sentRequests.length})` },
                ]}
                activeIndex={requestsTab === 'received' ? 0 : 1}
                onChangeIndex={idx =>
                  setRequestsTab(idx === 0 ? 'received' : 'sent')
                }>
                <ScrollView nestedScrollEnabled style={styles.reqTabScroll}>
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
                          { borderBottomColor: theme.borderSubtle01Color },
                        ]}>
                        <Avatar
                          name={getMemberName(req.sender)}
                          uri={getChatMemberAvatar(memberMap[req.sender])}
                          size={34}
                        />
                        <View style={styles.memberText}>
                          <CustomText variant="Medium" weight="Medium">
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
                            <TouchableOpacity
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
                              <CustomText variant="XSmall" color="#FFFFFF">
                                Accept
                              </CustomText>
                            </TouchableOpacity>
                            <TouchableOpacity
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
                              <CustomText variant="XSmall">Reject</CustomText>
                            </TouchableOpacity>
                          </View>
                        ) : null}
                      </View>
                    ))
                  )}
                </ScrollView>

                <ScrollView nestedScrollEnabled style={styles.reqTabScroll}>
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
                          { borderBottomColor: theme.borderSubtle01Color },
                        ]}>
                        <Avatar
                          name={getMemberName(req.receiver)}
                          uri={getChatMemberAvatar(memberMap[req.receiver])}
                          size={34}
                        />
                        <View style={styles.memberText}>
                          <CustomText variant="Medium" weight="Medium">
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

            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={theme.placeholderTextColor}
              style={styles.sendNewHeading}>
              SEND REQUEST TO TEAMMATE
            </CustomText>
            <ScrollView style={styles.sendNewList}>
              {otherMembers.map(m => (
                <TouchableOpacity
                  key={m.id}
                  onPress={async () => {
                    if (!slug) return;
                    const res = await dispatch(sendChatRequest({ slug, receiverId: m.id }));
                    if (sendChatRequest.fulfilled.match(res)) {
                      dispatch(
                        showToast({ message: `Request sent to ${m.name}`, type: ToastType.success }),
                      );
                    }
                  }}
                  style={[styles.memberRow, { borderBottomColor: theme.borderSubtle01Color }]}>
                  <Avatar
                    name={m.name}
                    uri={m.avatar}
                    size={30}
                    fallbackBackgroundColor={theme.primary500Color}
                  />
                  <CustomText variant="Small" style={styles.memberNameFlex}>
                    {m.name}
                  </CustomText>
                  <CustomText variant="XSmall" color={theme.primaryColour}>
                    Request
                  </CustomText>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 56,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: { padding: 4, position: 'relative' },
  reqBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 4,
    minWidth: 16,
    alignItems: 'center',
  },
  searchWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 4 },
  scrollContent: { flexGrow: 1, paddingBottom: 112 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  section: { marginTop: 12 },
  sectionHeader: { paddingHorizontal: 16, paddingBottom: 8 },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 8,
    marginBottom: 2,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chatInfo: { flex: 1, gap: 3 },
  chatTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chatTitle: { flex: 1 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chatBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  preview: { flex: 1 },
  unreadBadge: {
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
    maxHeight: '82%',
  },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalSearch: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  memberList: { maxHeight: 340 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberText: { flex: 1, gap: 2 },
  memberNameFlex: { flex: 1 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reqTabsWrap: { height: 220 },
  reqTabScroll: { flex: 1 },
  emptyReqCopy: { paddingVertical: 14 },
  sendNewList: { maxHeight: 160 },
  reqBtns: { flexDirection: 'row', gap: 6 },
  acceptBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  rejectBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
  sendNewHeading: { marginTop: 4, marginBottom: 4 },
});
