import { configureStore } from '@reduxjs/toolkit';
import { apiRequest } from '../src/api/httpClient';
import workspaceReducer, {
  fetchWorkspaces,
} from '../src/store/slices/workspaceSlice';

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn(),
}));

describe('workspaceSlice', () => {
  it('prefers logo_url and falls back to legacy logo values', async () => {
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        results: [
          {
            id: 'workspace-1',
            name: 'Workspace One',
            slug: 'workspace-one',
            logo: '',
            logo_url: '/assets/workspace-one.png',
          },
          {
            id: 'workspace-2',
            name: 'Workspace Two',
            slug: 'workspace-two',
            logo: '/assets/workspace-two.png',
          },
        ],
      },
    } as never);

    const store = configureStore({
      reducer: { workspace: workspaceReducer },
    });
    const action = await store.dispatch(
      fetchWorkspaces({ webUrl: 'https://example.test/' }),
    );

    expect(fetchWorkspaces.fulfilled.match(action)).toBe(true);
    if (fetchWorkspaces.fulfilled.match(action)) {
      expect(
        action.payload.workspaces.map(workspace => workspace.logo),
      ).toEqual(['/assets/workspace-one.png', '/assets/workspace-two.png']);
    }
  });
});
