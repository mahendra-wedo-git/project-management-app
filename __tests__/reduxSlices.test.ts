import chatReducer, {
  handleChatSocketEvent,
  sendMessageOptimistic,
  setActiveGroupId,
  setReplyingTo,
} from '../src/store/slices/chatSlice';
import issuesReducer, {
  fetchIssueDetail,
  setViewConfig,
  updateIssue,
} from '../src/store/slices/issuesSlice';
import profileReducer, {
  fetchMemberProfile,
  updateProfile,
} from '../src/store/slices/profileSlice';
import { profileDetailSchema } from '../src/validation/schemas';
import { GroupBY, ProjectView } from '../src/types/enums';

describe('Redux slices', () => {
  it('handles chat optimistic send and socket arrival deduplication', () => {
    const initial = chatReducer(undefined, { type: '@@INIT' });
    const afterSend = chatReducer(
      initial,
      sendMessageOptimistic({
        groupId: 'g1',
        text: 'Hello Timely!',
        currentUserId: 'u1',
      }),
    );

    const msgs = afterSend.messagesByGroup.g1 || [];
    expect(msgs).toHaveLength(1);
    const clientMsgId = msgs[0].clientMessageId;
    expect(msgs[0].isOptimistic).toBe(true);

    const afterSocket = chatReducer(
      afterSend,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'server-m1',
          group: 'g1',
          sender: 'u1',
          content: '<p>Hello Timely!</p>',
          clientMessageId: clientMsgId,
          created_at: new Date().toISOString(),
        },
        currentUserId: 'u1',
      }),
    );

    expect(afterSocket.messagesByGroup.g1).toHaveLength(1);
    expect(afterSocket.messagesByGroup.g1[0].id).toBe('server-m1');
    expect(afterSocket.messagesByGroup.g1[0].isOptimistic).toBe(false);

    const afterActivate = chatReducer(afterSocket, setActiveGroupId('g1'));
    expect(afterActivate.activeGroupId).toBe('g1');
    expect(afterActivate.unreadCounts.g1).toBe(0);
  });

  it('updates issue view layout and groupBy config', () => {
    const initial = issuesReducer(undefined, { type: '@@INIT' });
    const next = issuesReducer(
      initial,
      setViewConfig({ projectView: ProjectView.list, groupBY: GroupBY.priority }),
    );
    expect(next.viewConfig.projectView).toBe(ProjectView.list);
    expect(next.viewConfig.groupBY).toBe(GroupBY.priority);
  });

  it('preserves unrelated issue detail fields when updateIssue patches one field', () => {
    const fullIssue: any = {
      id: 'issue-1',
      name: 'Original Title',
      sequence_id: 12,
      description_html: '<p>Keep description</p>',
      priority: 'low',
      state: 'state-1',
      assignees: ['u1'],
      labels: ['l1'],
      start_date: '2026-12-01',
      target_date: '2026-12-10',
      cycle_id: 'cyc-1',
      module_ids: ['mod-1'],
      estimate_point: 'ep-1',
      ticket_type_id: 'tt-1',
      parent_id: 'parent-1',
      project: 'proj-1',
    };

    const hydrated = issuesReducer(
      undefined,
      fetchIssueDetail.fulfilled(fullIssue, 'req-1', {
        slug: 'ws',
        projectId: 'proj-1',
        issueId: 'issue-1',
      }),
    );

    // Simulated partial payload returning empty arrays for omitted relations
    const partialResponse: any = {
      id: 'issue-1',
      name: 'Original Title',
      sequence_id: 12,
      priority: 'urgent',
      state: 'state-1',
      assignees: [],
      labels: [],
      module_ids: [],
      cycle_id: null,
      parent_id: null,
      project: 'proj-1',
    };

    const updated = issuesReducer(
      hydrated,
      updateIssue.fulfilled(partialResponse, 'req-2', {
        slug: 'ws',
        projectId: 'proj-1',
        issueId: 'issue-1',
        data: { priority: 'urgent' },
      }),
    );

    expect(updated.issueDetail?.priority).toBe('urgent');
    expect(updated.issueDetail?.description_html).toBe('<p>Keep description</p>');
    expect(updated.issueDetail?.assignees).toEqual(['u1']);
    expect(updated.issueDetail?.labels).toEqual(['l1']);
    expect(updated.issueDetail?.cycle_id).toBe('cyc-1');
    expect(updated.issueDetail?.module_ids).toEqual(['mod-1']);
    expect(updated.issueDetail?.estimate_point).toBe('ep-1');
    expect(updated.issueDetail?.ticket_type_id).toBe('tt-1');
    expect(updated.issueDetail?.parent_id).toBe('parent-1');
    expect(updated.issueDetail?.start_date).toBe('2026-12-01');
    expect(updated.issueDetail?.target_date).toBe('2026-12-10');
  });

  it('retains quoted reply metadata across optimistic send and socket ack', () => {
    const baseState = chatReducer(undefined, { type: '@@INIT' });
    const withIncoming = chatReducer(
      baseState,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'orig-1',
          group: 'g1',
          sender: 'u2',
          content: '<p>Original question</p>',
          created_at: new Date().toISOString(),
        },
        currentUserId: 'u1',
      }),
    );

    const origMsg = withIncoming.messagesByGroup.g1[0];
    const withReplying = chatReducer(withIncoming, setReplyingTo(origMsg));
    expect(withReplying.replyingTo?.id).toBe('orig-1');

    const afterReplySend = chatReducer(
      withReplying,
      sendMessageOptimistic({
        groupId: 'g1',
        text: 'Direct answer',
        currentUserId: 'u1',
        replyToId: origMsg.id,
      }),
    );

    expect(afterReplySend.replyingTo).toBeNull();
    const tempReply = afterReplySend.messagesByGroup.g1[1];
    expect(tempReply.replyTo?.id).toBe('orig-1');

    const afterAck = chatReducer(
      afterReplySend,
      handleChatSocketEvent({
        event: {
          type: 'message',
          id: 'server-r1',
          group: 'g1',
          sender: 'u1',
          content: '<p>Direct answer</p>',
          reply_to: 'orig-1',
          clientMessageId: tempReply.clientMessageId,
          created_at: new Date().toISOString(),
        },
        currentUserId: 'u1',
      }),
    );

    expect(afterAck.messagesByGroup.g1).toHaveLength(2);
    expect(afterAck.messagesByGroup.g1[1].replyTo?.content).toBe(
      '<p>Original question</p>',
    );
  });

  it('syncs memberProfile user_data when updateProfile updates the current user', () => {
    const initial = profileReducer(undefined, { type: '@@INIT' });
    const withMember = profileReducer(
      initial,
      fetchMemberProfile.fulfilled(
        {
          user_data: {
            id: 'u1',
            first_name: 'Old',
            last_name: 'Name',
            display_name: 'OldName',
            email: 'admin@example.com',
            avatar: '',
            cover_image: '',
          },
          project_data: [],
        },
        'req-m1',
        { slug: 'ws', userId: 'u1' },
      ),
    );

    const updated = profileReducer(
      withMember,
      updateProfile.fulfilled(
        {
          id: 'u1',
          first_name: 'Admin',
          last_name: 'dev',
          display_name: 'Admin dev',
          email: 'admin@example.com',
          avatar: 'https://cdn.example.com/avatar.png',
          avatar_url: 'https://cdn.example.com/avatar.png',
          cover_image: 'https://cdn.example.com/cover.png',
          cover_image_url: 'https://cdn.example.com/cover.png',
          is_onboarded: true,
          user_timezone: 'Asia/Kolkata',
        },
        'req-u1',
        { display_name: 'Admin dev' },
      ),
    );

    expect(updated.memberProfile?.user_data?.display_name).toBe('Admin dev');
    expect(updated.memberProfile?.user_data?.avatar_url).toBe(
      'https://cdn.example.com/avatar.png',
    );
    expect(updated.memberProfile?.user_data?.cover_image_url).toBe(
      'https://cdn.example.com/cover.png',
    );
  });

  it('validates profileDetailSchema matching web rules (lastName optional, displayName max 20 non-space chars)', async () => {
    await expect(
      profileDetailSchema.validate({
        firstName: 'Admin',
        lastName: '',
        displayName: 'Admin dev',
        email: 'timely@yopmail.com',
        userTimezone: 'Asia/Kolkata',
      }),
    ).resolves.toBeDefined();

    await expect(
      profileDetailSchema.validate({
        firstName: 'Admin',
        lastName: '',
        displayName: 'Admin  dev',
        email: 'timely@yopmail.com',
        userTimezone: 'Asia/Kolkata',
      }),
    ).rejects.toThrow("Display name can't have two consecutive spaces.");
  });
});
