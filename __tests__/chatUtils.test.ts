import chatReducer, {
  deleteMessageOptimistic,
  fetchChatGroupDetails,
  fetchChatMessages,
  handleChatSocketEvent,
  initializeChatWorkspace,
  parseChatGroup,
  parseChatMessage,
  removeGroupById,
  sendMessageOptimistic,
  toggleReactionOptimistic,
} from '../src/store/slices/chatSlice';
import {
  buildChatMemberMap,
  extractInlineImageSrcs,
  formatGroupLogMessage,
  formatMessageDateHeader,
  getChatGroupDisplay,
  getGroupMessageReadReceipt,
  getMessagePreviewText,
  isDirectMessageGroup,
  isEmojiOnlyText,
  isImageAttachment,
  resolveChatMediaUrl,
  shouldShowDateHeader,
} from '../src/utils/chatUtils';
import { stripHtml } from '../src/utils/htmlUtils';
import type { ChatGroup, UserProfile, WorkspaceMember } from '../src/types/models';

describe('chatUtils', () => {
  const me: UserProfile = {
    id: 'u-me',
    display_name: 'Me User',
    email: 'me@example.com',
    first_name: 'Me',
    last_name: 'User',
    avatar: '/media/me.png',
    is_onboarded: true,
    user_timezone: 'UTC',
  };

  const workspaceMembers: WorkspaceMember[] = [
    {
      id: 'wm-1',
      role: 15,
      member: {
        id: 'u-peer',
        first_name: 'Niraj',
        last_name: 'Parmar',
        display_name: 'Niraj Parmar',
        email: 'niraj@example.com',
        avatar: '/media/niraj.png',
        avatar_url: 'https://cdn.example.com/niraj.png',
      },
    },
  ];

  it('resolves peer profile avatar and DM classification even when backend sets groupName on private DM', () => {
    const dmGroup = parseChatGroup({
      id: 'g-dm',
      name: 'Niraj Parmar',
      group_name: 'Niraj Parmar',
      group_avatar: null,
      is_private: true,
      members: ['u-me', 'u-peer'],
    });

    const memberMap = buildChatMemberMap({}, workspaceMembers, me);
    expect(isDirectMessageGroup(dmGroup)).toBe(true);

    const display = getChatGroupDisplay(dmGroup, 'u-me', memberMap);
    expect(display.isDm).toBe(true);
    expect(display.title).toBe('Niraj Parmar');
    expect(display.avatar).toBe('https://cdn.example.com/niraj.png');
  });

  it('keeps named multi-member channels and groups as groups', () => {
    const teamGroup: ChatGroup = parseChatGroup({
      id: 'g-team',
      name: 'Admin dev',
      group_name: 'Admin dev',
      group_avatar: '/media/group.png',
      is_private: false,
      members: ['u-me', 'u-peer', 'u-3'],
    });

    const memberMap = buildChatMemberMap({}, workspaceMembers, me);
    expect(isDirectMessageGroup(teamGroup)).toBe(false);

    const display = getChatGroupDisplay(teamGroup, 'u-me', memberMap);
    expect(display.isDm).toBe(false);
    expect(display.title).toBe('Admin dev');
    expect(display.avatar).toBe('/media/group.png');
  });

  it('treats 3+ member private groups as groups rather than DMs', () => {
    const privateChannel = parseChatGroup({
      id: 'g-priv',
      group_name: 'Secret Squad',
      is_private: true,
      members: ['u-me', 'u-peer', 'u-3'],
    });

    const memberMap = buildChatMemberMap({}, workspaceMembers, me);
    expect(isDirectMessageGroup(privateChannel)).toBe(false);
    expect(getChatGroupDisplay(privateChannel, 'u-me', memberMap).title).toBe(
      'Secret Squad',
    );
  });

  it('syncs group avatar from group_avatar_detail.asset and uses peer avatar for DMs like timely-fronted', () => {
    const groupWithDetail = parseChatGroup({
      id: 'g-detail',
      name: 'Design Team',
      is_private: false,
      group_avatar_detail: { asset: '/api/assets/v2/workspaces/w/chat/team.png' },
      members: ['u-me', 'u-peer', 'u-3'],
    });
    expect(groupWithDetail.groupAvatar).toBe(
      '/api/assets/v2/workspaces/w/chat/team.png',
    );

    const dmWithStaleGroupAvatar = parseChatGroup({
      id: 'g-dm-stale',
      name: 'Unknown Peer',
      is_private: true,
      group_avatar_detail: { asset: '/stale-group.png' },
      members: ['u-me', 'u-other'],
    });
    const memberMap = buildChatMemberMap({}, workspaceMembers, me);
    expect(
      getChatGroupDisplay(dmWithStaleGroupAvatar, 'u-me', memberMap).avatar,
    ).toBeUndefined();
  });

  it('extracts member IDs from nested member objects in chat groups', () => {
    const parsed = parseChatGroup({
      id: 'g-nested',
      is_private: true,
      members: [
        { member: { id: 'u-me' } },
        { user_id: 'u-peer' },
      ],
    });
    expect(parsed.members).toEqual(['u-me', 'u-peer']);
  });

  it('detects date dividers, image attachments, and socket typing/group lifecycle', () => {
    const todayIso = new Date().toISOString();
    expect(formatMessageDateHeader(todayIso)).toBe('Today');
    expect(shouldShowDateHeader(todayIso, null)).toBe(true);
    expect(shouldShowDateHeader(todayIso, todayIso)).toBe(false);

    expect(
      isImageAttachment({ id: 'a1', assetUrl: 'https://x.com/photo.webp' }),
    ).toBe(true);
    expect(
      isImageAttachment({
        id: 'a2',
        fileType: 'application/pdf',
        assetUrl: 'https://x.com/doc.pdf',
      }),
    ).toBe(false);

    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'group',
          group: { id: 'g1', group_name: 'Team', members: ['u1', 'u2'] },
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.groupMap.g1?.groupName).toBe('Team');

    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: { type: 'typing', group_id: 'g1', sender: 'u2' },
        currentUserId: 'u1',
      }),
    );
    expect(state.typingUsersByGroup.g1).toEqual(['u2']);

    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'm1',
          group: 'g1',
          sender: 'u2',
          content: '<p>Hi</p>',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.typingUsersByGroup.g1).toEqual([]);

    state = chatReducer(state, removeGroupById('g1'));
    expect(state.groupMap.g1).toBeUndefined();
  });

  it('parses singular attachment, inline image-component photos, edited timestamps, and deleted_at', () => {
    const assetUuid = '11111111-2222-3333-4444-555555555555';
    const msg = parseChatMessage({
      id: 'm-photo',
      group: 'g1',
      sender: 'u-peer',
      content: `<p></p><image-component src="${assetUuid}" />`,
      attachment: [
        {
          id: 'att-1',
          asset_url: '/media/doc.pdf',
          attributes: { name: 'report.pdf', type: 'application/pdf', size: 2048 },
        },
      ],
      created_at: '2026-12-28T10:00:00.000Z',
      updated_at: '2026-12-28T10:05:00.000Z',
    });

    expect(extractInlineImageSrcs(msg.content)).toEqual([assetUuid]);
    expect(msg.attachments).toHaveLength(2);
    expect(msg.attachments[0].fileName).toBe('report.pdf');
    expect(msg.attachments[1].asset).toBe(assetUuid);
    expect(resolveChatMediaUrl(assetUuid, 'wedo')).toContain(
      `/api/assets/v2/workspaces/wedo/${assetUuid}/`,
    );
    expect(msg.isEdited).toBe(true);
    expect(msg.isDeleted).toBe(false);

    const deletedMsg = parseChatMessage({
      id: 'm-del',
      group: 'g1',
      sender: 'u-peer',
      content: '<p>gone</p>',
      deleted_at: '2026-12-28T10:06:00.000Z',
    });
    expect(deletedMsg.isDeleted).toBe(true);

    expect(isEmojiOnlyText('👍🔥')).toBe(true);
    expect(isEmojiOnlyText('Hello 👍')).toBe(false);
  });

  it('handles live new_log and read_status socket events matching timely-fronted', () => {
    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'group',
          group: { id: 'g1', group_name: 'Team', members: ['u1', 'u2'] },
        },
        currentUserId: 'u1',
      }),
    );

    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'group',
          intent: 'new_log',
          id: 'log-1',
          group: 'g1',
          removed_by: 'u1',
          user: 'u2',
          action: 'added',
          created_at: '2026-12-28T10:00:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.logsByGroup.g1).toHaveLength(1);
    expect(
      formatGroupLogMessage(state.logsByGroup.g1[0], id =>
        id === 'u1' ? 'Alice' : 'Bob',
      ),
    ).toBe('Alice added Bob to the chat.');

    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          intent: 'read_status',
          group: 'g1',
          user: 'u2',
          last_read_message: 'm-99',
          updated_at: '2026-12-28T10:10:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.groupMap.g1.readStatus?.[0]?.user).toBe('u2');
    expect(state.groupMap.g1.readStatus?.[0]?.lastReadMessage).toBe('m-99');
  });

  it('computes group message read receipts accurately matching timely-fronted', () => {
    const group: ChatGroup = {
      id: 'g-team',
      name: 'Engineering',
      groupName: 'Engineering',
      isPrivate: false,
      members: ['u-me', 'u-alice', 'u-bob', 'u-carol'],
      isPinned: false,
      isMuted: false,
      isIntegration: false,
      readStatus: [
        // Read after message time
        {
          user: 'u-alice',
          lastReadMessage: 'm-latest',
          updatedAt: '2026-12-28T10:15:00.000Z',
        },
        // Points directly to target message (minor clock skew guard)
        {
          user: 'u-bob',
          lastReadMessage: 'm-target',
          updatedAt: '2026-12-28T10:09:58.000Z',
        },
        // No lastReadMessage -> ignored
        {
          user: 'u-carol',
          lastReadMessage: null,
          updatedAt: '2026-12-28T10:20:00.000Z',
        },
      ],
    };

    const receipt = getGroupMessageReadReceipt(
      group,
      { id: 'm-target', createdAt: '2026-12-28T10:10:00.000Z' },
      'u-me',
      {
        'u-alice': { id: 'u-alice', display_name: 'Alice', email: 'a@x.com' },
        'u-bob': { id: 'u-bob', display_name: 'Bob', email: 'b@x.com' },
        'u-carol': { id: 'u-carol', display_name: 'Carol', email: 'c@x.com' },
      },
    );

    expect(receipt.totalRecipients).toBe(3);
    expect(receipt.readBy.map(r => r.userId)).toEqual(['u-alice', 'u-bob']);
    expect(receipt.remaining.map(r => r.userId)).toEqual(['u-carol']);

    // Also verifies fetchChatGroupDetails.fulfilled refreshes readStatus cleanly
    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(state, {
      type: fetchChatGroupDetails.fulfilled.type,
      payload: {
        group,
        membersById: { 'u-alice': { id: 'u-alice', display_name: 'Alice' } },
      },
    });
    expect(state.groupMap['g-team'].readStatus).toHaveLength(3);
    expect(state.membersById['u-alice'].display_name).toBe('Alice');
  });

  it('decodes HTML entities in stripHtml and getMessagePreviewText (BUG-05)', () => {
    const html = '<p>&lt;b&gt;bold&lt;/b&gt; &amp; &quot;quotes&quot; &#39;test&#39; &#x27;hex&#x27;</p>';
    expect(stripHtml(html)).toBe('<b>bold</b> & "quotes" \'test\' \'hex\'');
    expect(getMessagePreviewText(html, [], false)).toBe(
      '<b>bold</b> & "quotes" \'test\' \'hex\'',
    );
  });

  it('reads group payload from event.result without clobbering existing readStatus (BUG-03)', () => {
    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'group',
          intent: 'latest_info',
          result: {
            id: 'g-res',
            group_name: 'Updated Team',
            members: ['u1', 'u2'],
            read_status: [
              {
                user: 'u2',
                last_read_message: 'm-1',
                updated_at: '2026-12-30T10:00:00.000Z',
              },
            ],
          },
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.groupMap['g-res']?.groupName).toBe('Updated Team');
    expect(state.groupMap['g-res']?.readStatus).toHaveLength(1);

    // Partial update without read_status should preserve existing readStatus
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'group',
          intent: 'add_member',
          result: {
            id: 'g-res',
            group_name: 'Updated Team',
            members: ['u1', 'u2', 'u3'],
          },
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.groupMap['g-res']?.members).toEqual(['u1', 'u2', 'u3']);
    expect(state.groupMap['g-res']?.readStatus).toHaveLength(1);
  });

  it('enforces single reaction per user per message matching backend (BUG-04)', () => {
    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'm1',
          group: 'g1',
          sender: 'u2',
          content: '<p>Hi</p>',
          created_at: '2026-12-30T10:00:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    state = chatReducer(
      state,
      toggleReactionOptimistic({
        groupId: 'g1',
        message: state.messagesByGroup.g1[0],
        rawEmoji: '❤️',
        currentUserId: 'u1',
      }),
    );
    expect(state.messagesByGroup.g1[0].reactions).toHaveLength(1);

    // Switching reaction replaces previous reaction from same user
    state = chatReducer(
      state,
      toggleReactionOptimistic({
        groupId: 'g1',
        message: state.messagesByGroup.g1[0],
        rawEmoji: '👍',
        currentUserId: 'u1',
      }),
    );
    expect(state.messagesByGroup.g1[0].reactions).toHaveLength(1);
    expect(state.messagesByGroup.g1[0].reactions[0].emoji).toBe('128077');

    // Server echo also replaces cleanly
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'reaction',
          intent: 'create',
          id: 'r-srv',
          group: 'g1',
          message: 'm1',
          user: 'u1',
          emoji: '128293',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.messagesByGroup.g1[0].reactions).toHaveLength(1);
    expect(state.messagesByGroup.g1[0].reactions[0].emoji).toBe('128293');

    // Delete event without emoji or id still removes the user's reaction (matches timely-fronted)
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'reaction',
          intent: 'delete',
          group_id: 'g1',
          message_id: 'm1',
          user: 'u1',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.messagesByGroup.g1[0].reactions).toHaveLength(0);
  });

  it('keeps lastMessages accurate on older edit and last delete (BUG-09)', () => {
    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'm-old',
          group: 'g1',
          sender: 'u1',
          content: '<p>Old</p>',
          created_at: '2026-12-30T10:00:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'm-new',
          group: 'g1',
          sender: 'u1',
          content: '<p>New</p>',
          created_at: '2026-12-30T11:00:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.lastMessages.g1.lastMessage?.id).toBe('m-new');

    // Editing older message must NOT overwrite lastMessage
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          intent: 'update',
          id: 'm-old',
          group: 'g1',
          sender: 'u1',
          content: '<p>Old edited</p>',
          created_at: '2026-12-30T10:00:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    expect(state.lastMessages.g1.lastMessage?.id).toBe('m-new');

    // Deleting current last message updates lastMessage preview
    state = chatReducer(
      state,
      deleteMessageOptimistic({
        groupId: 'g1',
        message: state.messagesByGroup.g1[1],
        currentUserId: 'u1',
      }),
    );
    expect(state.lastMessages.g1.lastMessage?.isDeleted).toBe(true);
    expect(state.lastMessages.g1.lastMessage?.content).toBe('');
  });

  it('resets unreadCounts to 0 on initializeChatWorkspace and preserves optimistic msgs on fetch (BUG-10, BUG-11)', () => {
    let state = chatReducer(undefined, { type: '@@INIT' });
    state = chatReducer(state, {
      type: initializeChatWorkspace.fulfilled.type,
      payload: {
        slug: 'ws1',
        groups: [],
        lastMessages: [{ groupId: 'g1', isLastActive: false, lastMessage: null, unreadCount: 3 }],
        receivedRequests: [],
        sentRequests: [],
        membersById: {},
      },
    });
    expect(state.unreadCounts.g1).toBe(3);

    // Refresh where g1 was read on web (unreadCount: 0)
    state = chatReducer(state, {
      type: initializeChatWorkspace.fulfilled.type,
      payload: {
        slug: 'ws1',
        groups: [],
        lastMessages: [{ groupId: 'g1', isLastActive: false, lastMessage: null, unreadCount: 0 }],
        receivedRequests: [],
        sentRequests: [],
        membersById: {},
      },
    });
    expect(state.unreadCounts.g1).toBe(0);

    // Preserve optimistic message during non-pagination fetchChatMessages
    state = chatReducer(
      state,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'm-srv',
          group: 'g1',
          sender: 'u2',
          content: '<p>Server msg</p>',
          created_at: '2026-12-30T10:00:00.000Z',
        },
        currentUserId: 'u1',
      }),
    );
    state = chatReducer(
      state,
      sendMessageOptimistic({
        groupId: 'g1',
        text: 'Optimistic',
        currentUserId: 'u1',
      }),
    );
    const optId = state.messagesByGroup.g1.find(m => m.isOptimistic)?.id;
    expect(optId).toBeTruthy();
    state = chatReducer(state, {
      type: fetchChatMessages.fulfilled.type,
      payload: {
        groupId: 'g1',
        messages: [
          parseChatMessage({
            id: 'm-srv',
            group: 'g1',
            sender: 'u2',
            content: '<p>Server msg</p>',
            created_at: '2026-12-30T10:00:00.000Z',
          }),
        ],
        nextCursor: null,
        hasMore: false,
        appendOlder: false,
      },
      meta: { arg: { slug: 'ws1', groupId: 'g1' } },
    });
    expect(state.messagesByGroup.g1.map(m => m.id)).toEqual(['m-srv', optId]);
  });
});
