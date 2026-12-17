import chatReducer, {
  handleChatSocketEvent,
  sendMessageOptimistic,
  setActiveGroupId,
} from '../src/store/slices/chatSlice';
import issuesReducer, { setViewConfig } from '../src/store/slices/issuesSlice';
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
});
