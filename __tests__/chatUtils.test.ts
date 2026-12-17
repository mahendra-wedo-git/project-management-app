import chatReducer, {
  handleChatSocketEvent,
  parseChatGroup,
  removeGroupById,
} from '../src/store/slices/chatSlice';
import {
  buildChatMemberMap,
  formatMessageDateHeader,
  getChatGroupDisplay,
  isDirectMessageGroup,
  isImageAttachment,
  shouldShowDateHeader,
} from '../src/utils/chatUtils';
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
});
