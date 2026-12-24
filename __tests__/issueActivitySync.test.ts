import { configureStore } from '@reduxjs/toolkit';
import { apiRequest } from '../src/api/httpClient';
import issuesReducer, {
  addIssueComment,
  fetchIssueActivityAndComments,
} from '../src/store/slices/issuesSlice';
import { HttpMethod, StateEnum } from '../src/types/enums';

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn((err: any) => err?.message || 'Error'),
}));

function makeStore() {
  return configureStore({
    reducer: {
      issues: issuesReducer,
    },
  });
}

describe('issuesSlice activity & comments sync with timely-fronted', () => {
  beforeEach(() => {
    jest.mocked(apiRequest).mockReset();
  });

  it('fetches activities and comments via /history/?activity_type=... (NOT GET /comments/)', async () => {
    jest.mocked(apiRequest).mockImplementation(async ({ params }: any) => {
      if (params?.activity_type === 'issue-property') {
        return {
          data: [
            { id: 'act-1', verb: 'updated', field: 'state', new_value: 'In Progress' },
            { id: 'leak-comment', field: 'comment', comment_html: '<p>Should filter out</p>' },
          ],
        } as never;
      }
      if (params?.activity_type === 'issue-comment') {
        return {
          data: [
            { id: 'com-1', comment_html: '<p>Keep hold this tickets</p>' },
            { id: 'com-2', comment_stripped: 'test' },
          ],
        } as never;
      }
      throw new Error(`Unexpected call: ${JSON.stringify(params)}`);
    });

    const store = makeStore();
    await store.dispatch(
      fetchIssueActivityAndComments({
        slug: 'wedo',
        projectId: 'proj-1',
        issueId: 'iss-1',
      }),
    );

    expect(apiRequest).toHaveBeenCalledTimes(2);
    expect(apiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining('/issues/iss-1/history/'),
        params: { activity_type: 'issue-property' },
        method: HttpMethod.get,
      }),
    );
    expect(apiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining('/issues/iss-1/history/'),
        params: { activity_type: 'issue-comment' },
        method: HttpMethod.get,
      }),
    );

    const state = store.getState().issues;
    expect(state.commentsStatus).toBe(StateEnum.success);
    expect(state.issueActivity.map(a => a.id)).toEqual(['act-1']);
    expect(state.issueComments.map(c => c.comment_html)).toEqual([
      '<p>Keep hold this tickets</p>',
      'test',
    ]);
  });

  it('keeps comments when issue-property fails (partial Promise.allSettled resilience)', async () => {
    jest.mocked(apiRequest).mockImplementation(async ({ params }: any) => {
      if (params?.activity_type === 'issue-property') {
        throw new Error('500 Server Error');
      }
      return {
        data: [{ id: 'com-1', comment_html: '<p>Still visible</p>' }],
      } as never;
    });

    const store = makeStore();
    await store.dispatch(
      fetchIssueActivityAndComments({
        slug: 'wedo',
        projectId: 'proj-1',
        issueId: 'iss-1',
      }),
    );

    const state = store.getState().issues;
    expect(state.commentsStatus).toBe(StateEnum.success);
    expect(state.issueActivity).toEqual([]);
    expect(state.issueComments).toHaveLength(1);
    expect(state.issueComments[0].comment_html).toBe('<p>Still visible</p>');
  });

  it('appends created comment and refetches history via activity_type params', async () => {
    jest.mocked(apiRequest)
      .mockResolvedValueOnce({
        data: { id: 'com-new', comment_html: '<p>New mobile comment</p>' },
      } as never)
      .mockResolvedValueOnce({ data: [] } as never)
      .mockResolvedValueOnce({
        data: [{ id: 'com-new', comment_html: '<p>New mobile comment</p>' }],
      } as never);

    const store = makeStore();
    await store.dispatch(
      addIssueComment({
        slug: 'wedo',
        projectId: 'proj-1',
        issueId: 'iss-1',
        comment_html: '<p>New mobile comment</p>',
      }),
    );

    expect(apiRequest).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        url: expect.stringContaining('/issues/iss-1/comments/'),
        method: HttpMethod.post,
        data: { comment_html: '<p>New mobile comment</p>' },
      }),
    );
    expect(store.getState().issues.issueComments.map(c => c.id)).toEqual(['com-new']);
  });
});
