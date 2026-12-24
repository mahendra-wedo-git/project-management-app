import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { TextInput, TouchableOpacity } from 'react-native';
import { apiRequest } from '../src/api/httpClient';
import worklogReducer from '../src/store/slices/worklogSlice';
import uiReducer from '../src/store/slices/uiSlice';
import { IssueActivityWorklogTabs } from '../src/components/worklog/IssueActivityWorklogTabs';

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn(() => 'Error'),
}));

jest.mock('react-native-calendars', () => ({
  Calendar: () => null,
}));

const LIGHT_THEME = {
  primaryColour: '#3F76FF',
  primaryTextColor: '#171717',
  secondaryTextColor: '#525252',
  tertiaryTextColor: '#737373',
  placeholderTextColor: '#A3A3A3',
  primaryBackgroundDefaultColor: '#FFFFFF',
  secondaryBackgroundDefaultColor: '#F5F5F5',
  primaryBackgroundSelectedColour: '#EEF2FF',
  borderSubtle01Color: '#E5E5E5',
  borderStrong01Color: '#D4D4D4',
  textErrorColor: '#DC2626',
};

function makeStore() {
  return configureStore({
    reducer: {
      worklog: worklogReducer,
      ui: uiReducer,
      theme: () => ({ theme: LIGHT_THEME, colors: LIGHT_THEME }),
      profile: () => ({ userProfile: { id: 'user-me' } }),
      workspace: () => ({
        selectedWorkspace: { id: 'ws-1', slug: 'acme' },
        workspaceMembers: [],
      }),
      projects: () => ({ projects: [] }),
      issues: () => ({ searchIssuesResults: [] }),
    },
    middleware: gDM => gDM({ serializableCheck: false }),
  });
}

function getAllText(tree: ReactTestRenderer.ReactTestRenderer): string {
  const out: string[] = [];
  const walk = (n: any) => {
    if (!n) return;
    if (typeof n === 'string' || typeof n === 'number') {
      out.push(String(n));
      return;
    }
    if (Array.isArray(n.children)) n.children.forEach(walk);
  };
  walk(tree.toJSON());
  return out.join(' | ');
}

function getTextFromNode(n: any): string {
  if (!n) return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n.children)) return n.children.map(getTextFromNode).join(' ');
  return '';
}

const SAMPLE_ACTIVITIES = [
  {
    id: 'a-1',
    verb: 'created',
    field: '',
    created_at: '2026-10-01T10:00:00Z',
    actor_detail: { display_name: 'keval.wedowebapps' },
  },
  {
    id: 'a-2',
    verb: 'added',
    field: 'state',
    new_value: 'Re-open',
    created_at: '2026-10-05T10:00:00Z',
    actor_detail: { display_name: 'mananpatel' },
  },
];

const SAMPLE_COMMENTS = [
  {
    id: 'c-1',
    comment_html: '<p>Verified the fix on staging</p>',
    created_at: '2026-10-06T10:00:00Z',
    actor_detail: { display_name: 'Alex QA' },
  },
];

const SAMPLE_WORKLOGS = [
  {
    id: 'wl-1',
    hours: 0,
    minutes: 2,
    worklog_type: 'other',
    date: '2026-12-02',
    description: '<p>Ticket Tracker</p>',
    created_by: 'user-me',
    created_at: '2026-12-02T10:00:00Z',
    user: { id: 'user-me', first_name: 'mahi', last_name: 'Parmar' },
  },
  {
    id: 'wl-2',
    hours: 0,
    minutes: 10,
    worklog_type: 'development',
    date: '2026-11-23',
    description: '<p>Implemented tabbed timeline</p>',
    created_by: 'user-other',
    created_at: '2026-11-23T10:00:00Z',
    user: { id: 'user-other', first_name: 'Sam', last_name: 'Dev' },
  },
];

describe('IssueActivityWorklogTabs', () => {
  beforeEach(() => {
    jest.mocked(apiRequest).mockReset();
    jest.mocked(apiRequest).mockResolvedValue({
      data: { results: SAMPLE_WORKLOGS },
    } as never);
  });

  it('renders Activity tab by default, supports comment submit, sort, and filter', async () => {
    const store = makeStore();
    const onSubmitComment = jest.fn(() => Promise.resolve());

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <IssueActivityWorklogTabs
            projectId="proj-1"
            issueId="iss-1"
            activity={SAMPLE_ACTIVITIES}
            comments={SAMPLE_COMMENTS}
            onSubmitComment={onSubmitComment}
          />
        </Provider>,
      );
    });
    await act(async () => {
      await new Promise<void>(r => setTimeout(() => r(), 0));
    });

    const initialText = getAllText(tree);
    expect(initialText).toContain('Activity');
    expect(initialText).toContain('Worklog');
    expect(initialText).toContain('Log work');
    expect(initialText).toContain('keval.wedowebapps created the work item.');
    expect(initialText).toContain('Verified the fix on staging');

    // Toggle sort ascending -> descending
    const sortBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Sort activity')!;
    await act(async () => sortBtn.props.onPress());
    const sortedText = getAllText(tree);
    expect(sortedText.indexOf('Verified the fix on staging')).toBeLessThan(
      sortedText.indexOf('keval.wedowebapps created the work item.'),
    );

    // Filter to Updates only
    const filterBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Filter activity')!;
    await act(async () => filterBtn.props.onPress());
    const updatesOnly = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => getTextFromNode(b).includes('Updates only'))!;
    await act(async () => updatesOnly.props.onPress());
    expect(getAllText(tree)).not.toContain('Verified the fix on staging');
    expect(getAllText(tree)).toContain('keval.wedowebapps created the work item.');

    // Submit comment
    const commentInput = tree.root
      .findAllByType(TextInput)
      .find(i => i.props.placeholder === 'Add comment...')!;
    await act(async () => commentInput.props.onChangeText('Looks great'));
    const sendBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Send comment')!;
    await act(async () => {
      await sendBtn.props.onPress();
    });
    expect(onSubmitComment).toHaveBeenCalledWith('Looks great');

    await act(async () => tree.unmount());
  });

  it('switches to Worklog tab, enforces creator-only actions, and opens Log work sheet', async () => {
    const store = makeStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <IssueActivityWorklogTabs
            projectId="proj-1"
            issueId="iss-1"
            activity={SAMPLE_ACTIVITIES}
            comments={SAMPLE_COMMENTS}
            onSubmitComment={jest.fn()}
          />
        </Provider>,
      );
    });
    await act(async () => {
      await new Promise<void>(r => setTimeout(() => r(), 0));
    });

    const worklogTab = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityRole === 'tab' && getTextFromNode(b).includes('Worklog'))!;
    await act(async () => worklogTab.props.onPress());

    const wlText = getAllText(tree);
    expect(wlText).toContain('mahi Parmar');
    expect(wlText).toContain('2m');
    expect(wlText).toContain('2026-12-02');
    expect(wlText).toContain('Ticket Tracker');
    expect(wlText).toContain('Sam Dev');
    expect(wlText).toContain('10m');

    // Only creator's worklog gets the ... action button (1 out of 2 items)
    const actionBtns = tree.root
      .findAllByType(TouchableOpacity)
      .filter(b => b.props.accessibilityLabel === 'Worklog item actions');
    expect(actionBtns).toHaveLength(1);

    // Tap + Log work -> opens ticket-scoped Create Worklog sheet
    const logWorkBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Log work')!;
    await act(async () => logWorkBtn.props.onPress());
    const formText = getAllText(tree);
    expect(formText).toContain('Create Worklog');
    expect(formText).toContain('Cancel');
    expect(formText).not.toContain('Properties');

    await act(async () => tree.unmount());
  });
});
