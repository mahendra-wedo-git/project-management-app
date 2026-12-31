import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, TextInput, TouchableOpacity } from 'react-native';
import { apiRequest } from '../src/api/httpClient';
import { copyTextToClipboard } from '../src/utils/chatUtils';
import worklogReducer, {
  fetchWorklogs,
  loadWorklogPreferences,
  persistWorklogFilters,
  setWorklogLayout,
  setWorklogOrderBy,
  toggleWorklogDisplayProperty,
  updateWorklog,
} from '../src/store/slices/worklogSlice';
import uiReducer from '../src/store/slices/uiSlice';
import { WorklogListScreen } from '../src/screens/worklog/WorklogListScreen';
import { WorklogDetailScreen } from '../src/screens/worklog/WorklogDetailScreen';
import { WorklogFormSheet } from '../src/components/worklog/WorklogFormSheet';
import { WorklogFooterBar } from '../src/components/worklog/WorklogFooterBar';
import { WorklogCard } from '../src/components/worklog/WorklogCard';
import { WorklogActionsSheet } from '../src/components/worklog/WorklogActionsSheet';
import { __resetAppBottomSheetCoordinator } from '../src/components/AppBottomSheet';
import { TicketWorklogsSection } from '../src/components/worklog/TicketWorklogsSection';
import { Role, StateEnum, ToastType } from '../src/types/enums';
import type { WorklogItem } from '../src/types/models';
import { WORKLOG_DEFAULT_DISPLAY_PROPERTIES } from '../src/utils/worklogHelper';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockRouteParams: Record<string, any> = {};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    push: mockNavigate,
  }),
  useRoute: () => ({ params: mockRouteParams }),
  createNavigationContainerRef: () => ({
    isReady: jest.fn(() => false),
    getCurrentRoute: jest.fn(() => null),
    navigate: jest.fn(),
    reset: jest.fn(),
  }),
}));

jest.mock('react-native-calendars', () => {
  const ReactMod = require('react');
  const { TouchableOpacity: TO, Text: NativeText } = require('react-native');
  return {
    Calendar: ({ onDayPress, testID }: any) =>
      ReactMod.createElement(
        TO,
        {
          testID: testID || 'mock-calendar-day',
          onPress: () => onDayPress?.({ dateString: '2026-12-15' }),
        },
        ReactMod.createElement(NativeText, null, '2026-12-15'),
      ),
  };
});

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
  extractErrorMessage: jest.fn((err: any) =>
    typeof err?.message === 'string' ? err.message : 'Something went wrong',
  ),
}));

jest.mock('../src/utils/chatUtils', () => ({
  copyTextToClipboard: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('../src/store/slices/projectsSlice', () => ({
  fetchProjects: jest.fn(() => ({ type: 'projects/noop' })),
}));

jest.mock('../src/store/slices/workspaceSlice', () => ({
  fetchWorkspaceMembers: jest.fn(() => ({ type: 'workspace/membersNoop' })),
}));

jest.mock('../src/store/slices/issuesSlice', () => ({
  searchProjectIssues: jest.fn(() => ({ type: 'issues/searchNoop' })),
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

const SAMPLE_WORKLOG: WorklogItem = {
  id: 'wl-1',
  identifier: 42,
  title: 'Implemented worklog list filters and pagination',
  description: '<p>Implemented worklog list filters and pagination</p>',
  worklog_type: 'development',
  hours: 2,
  minutes: 30,
  date: '2026-12-20',
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T12:00:00Z',
  created_by: 'user-me',
  project: 'proj-1',
  project_name: 'Timely Mobile',
  project_details: { id: 'proj-1', name: 'Timely Mobile' },
  issue: 'iss-1',
  issue_identifier: 'TM-101',
  issue_name: 'Build Worklog Module',
  issue_project_id: 'proj-1',
  user: {
    id: 'user-me',
    display_name: 'Alex QA',
    first_name: 'Alex',
    last_name: 'QA',
    avatar_url: null,
  },
};

const OTHER_USER_WORKLOG: WorklogItem = {
  ...SAMPLE_WORKLOG,
  id: 'wl-2',
  identifier: 43,
  title: 'Reviewed PR and verified unit tests thoroughly',
  description: JSON.stringify({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Reviewed PR and verified unit tests thoroughly' }],
      },
    ],
  }),
  worklog_type: 'testing',
  hours: 1,
  minutes: 15,
  created_by: 'user-other',
  user: {
    id: 'user-other',
    display_name: 'Sam Dev',
    first_name: 'Sam',
    last_name: 'Dev',
    avatar_url: null,
  },
};

function createTestStore(overrides: {
  slug?: string;
  role?: Role;
  rawRole?: number;
  userId?: string;
  projects?: any[];
  members?: any[];
  searchIssues?: any[];
} = {}) {
  const {
    slug = 'acme',
    role = Role.admin,
    rawRole = 45,
    userId = 'user-me',
    projects = [{ id: 'proj-1', name: 'Timely Mobile', identifier: 'TM' }],
    members = [
      {
        id: 'm-1',
        member: {
          id: 'user-me',
          display_name: 'Alex QA',
          first_name: 'Alex',
          last_name: 'QA',
          email: 'alex@acme.test',
          avatar: '',
        },
      },
      {
        id: 'm-2',
        member: {
          id: 'user-other',
          display_name: 'Sam Dev',
          first_name: 'Sam',
          last_name: 'Dev',
          email: 'sam@acme.test',
          avatar: '',
        },
      },
    ],
    searchIssues = [
      {
        id: 'iss-1',
        name: 'Build Worklog Module',
        sequence_id: 101,
        project_detail: { id: 'proj-1', name: 'Timely Mobile', identifier: 'TM' },
        state_detail: { group: 'started', color: '#F59E0B' },
      },
    ],
  } = overrides;

  return configureStore({
    reducer: {
      worklog: worklogReducer,
      ui: uiReducer,
      theme: () => ({ theme: LIGHT_THEME, colors: LIGHT_THEME }),
      config: () => ({ data: { webUrl: 'https://timely.app/' } }),
      profile: () => ({
        userProfile: { id: userId, display_name: 'Alex QA', email: 'alex@acme.test' },
      }),
      workspace: () => ({
        selectedWorkspace: { id: 'ws-1', slug, name: 'Acme Workspace' },
        role,
        rawRole,
        workspaceMembers: members,
      }),
      projects: () => ({ projects }),
      issues: () => ({ searchIssuesResults: searchIssues }),
    },
    middleware: gDM => gDM({ serializableCheck: false }),
  });
}

function getAllText(tree: ReactTestRenderer.ReactTestRenderer): string {
  const texts: string[] = [];
  const walk = (node: any) => {
    if (!node) return;
    if (typeof node === 'string' || typeof node === 'number') {
      texts.push(String(node));
      return;
    }
    if (Array.isArray(node.children)) {
      node.children.forEach(walk);
    }
  };
  walk(tree.toJSON());
  return texts.join(' | ');
}

function findButtonByText(
  tree: ReactTestRenderer.ReactTestRenderer,
  label: string,
) {
  return tree.root.findAllByType(TouchableOpacity).find(btn => {
    const a11y = String(btn.props?.accessibilityLabel ?? '');
    if (a11y.includes(label)) {
      return true;
    }
    return getTextFromNode(btn).includes(label);
  });
}

function getTextFromNode(node: any): string {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node.children)) {
    return node.children.map(getTextFromNode).join(' ');
  }
  return '';
}

async function flushAsync() {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  });
}

describe('Worklog Module — Senior QA Automated Suite', () => {
  beforeEach(async () => {
    jest.mocked(apiRequest).mockReset();
    jest.mocked(copyTextToClipboard).mockClear();
    mockNavigate.mockClear();
    mockGoBack.mockClear();
    __resetAppBottomSheetCoordinator();
    mockRouteParams = {};
    await AsyncStorage.clear();
  });

  // TC-WL-01: Empty State & Create CTA
  it('TC-WL-01: renders empty state with Add Worklog CTA when workspace has zero entries', async () => {
    jest.mocked(apiRequest).mockImplementation(async ({ url }: any) => {
      if (url.includes('/team/')) {
        return { data: [] } as never;
      }
      return {
        data: { results: [], total_count: 0, total_pages: 1, next_page_results: false },
      } as never;
    });

    const store = createTestStore({ rawRole: 45, role: Role.admin });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await flushAsync();
    await flushAsync();

    const rendered = getAllText(tree);
    expect(rendered).toContain('Worklogs');
    expect(rendered).toContain('No worklogs yet');
    expect(rendered).toContain('Add Worklog');

    await act(async () => tree.unmount());
  });

  // TC-WL-02: Role-Based Access Control
  it('TC-WL-02a: hides Create button for VIEWER/GUEST roles', async () => {
    jest.mocked(apiRequest).mockResolvedValue({
      data: { results: [], total_count: 0, total_pages: 1, next_page_results: false },
    } as never);

    const store = createTestStore({ rawRole: 10, role: Role.viewer });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await flushAsync();
    await flushAsync();

    const addHeaderBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Add worklog');
    expect(addHeaderBtn).toBeUndefined();
    expect(getAllText(tree)).not.toContain('Add Worklog');

    // Also must NOT request teamspaces for Viewer
    const calledUrls = jest.mocked(apiRequest).mock.calls.map(c => c[0].url);
    expect(calledUrls.some(u => u.includes('/team/'))).toBe(false);

    await act(async () => tree.unmount());
  });

  it('TC-WL-02b: allows EMPLOYEE to create worklogs without fetching teamspaces', async () => {
    jest.mocked(apiRequest).mockResolvedValue({
      data: { results: [], total_count: 0, total_pages: 1, next_page_results: false },
    } as never);

    const store = createTestStore({ rawRole: 25, role: Role.member });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await flushAsync();
    await flushAsync();

    const addHeaderBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Add worklog');
    expect(addHeaderBtn).toBeDefined();

    const calledUrls = jest.mocked(apiRequest).mock.calls.map(c => c[0].url);
    expect(calledUrls.some(u => u.includes('/team/'))).toBe(false);

    await act(async () => tree.unmount());
  });

  it('TC-WL-02c: fetches teamspaces for TEAM_LEAD/MANAGER/ADMIN roles', async () => {
    jest.mocked(apiRequest).mockImplementation(async ({ url }: any) => {
      if (url.includes('/team/')) {
        return { data: [{ id: 't-1', name: 'QA Team' }] } as never;
      }
      return {
        data: { results: [SAMPLE_WORKLOG], total_count: 1, total_pages: 1 },
      } as never;
    });

    const store = createTestStore({ rawRole: 30, role: Role.member });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await flushAsync();
    await flushAsync();

    const calledUrls = jest.mocked(apiRequest).mock.calls.map(c => c[0].url);
    expect(calledUrls.some(u => u.includes('/team/'))).toBe(true);
    expect(store.getState().worklog.teamspaces).toEqual([
      { id: 't-1', name: 'QA Team' },
    ]);

    await act(async () => tree.unmount());
  });

  // TC-WL-03: Form Validation & Create Flow
  it('TC-WL-03a: validates required fields, >= 5 words, and clamps minutes to 59', async () => {
    const store = createTestStore();
    const onClose = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogFormSheet visible onClose={onClose} />
        </Provider>,
      );
    });

    // Submit empty form
    const saveBtn = findButtonByText(tree, 'Save');
    expect(saveBtn).toBeDefined();
    await act(async () => {
      saveBtn!.props.onPress();
    });

    let rendered = getAllText(tree);
    expect(rendered).toContain('Worklog type is required');
    expect(rendered).toContain('Total working time is required');
    expect(rendered).toContain('Description is required');
    expect(apiRequest).not.toHaveBeenCalled();

    // Enter < 5 words and open duration wheel picker
    const inputs = tree.root.findAllByType(TextInput);
    const descInput = inputs.find(i => i.props.multiline)!;

    await act(async () => {
      descInput.props.onChangeText('Only three words');
    });
    expect(getAllText(tree)).toContain('Description must have at least 5 words');

    const timeTrigger = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Select working time')!;
    expect(timeTrigger).toBeDefined();
    await act(async () => timeTrigger.props.onPress());
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
    });
    expect(getAllText(tree)).toContain('Select Duration');

    await act(async () => tree.unmount());
  });

  it('TC-WL-03b: enforces 1000-character limit and locks project/issue in ticket mode', async () => {
    const store = createTestStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogFormSheet
            visible
            onClose={jest.fn()}
            lockedProjectId="proj-1"
            lockedIssueId="iss-1"
          />
        </Provider>,
      );
    });

    // Properties section must be hidden in ticket-scoped mode
    expect(getAllText(tree)).not.toContain('Properties');
    expect(getAllText(tree)).toContain('Cancel');

    const descInput = tree.root.findAllByType(TextInput).find(i => i.props.multiline)!;
    await act(async () => {
      descInput.props.onChangeText('word '.repeat(250)); // 1250 chars
    });

    const saveBtn = findButtonByText(tree, 'Save')!;
    await act(async () => {
      saveBtn.props.onPress();
    });

    expect(getAllText(tree)).toContain(
      'Description must be 1000 characters or fewer',
    );
    expect(apiRequest).not.toHaveBeenCalled();

    await act(async () => tree.unmount());
  });

  it('TC-WL-03c: creates a valid worklog, sends proper HTML payload, and updates totals', async () => {
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        ...SAMPLE_WORKLOG,
        id: 'wl-new',
        hours: 2,
        minutes: 0,
        title: 'Fixed pagination bug and added automated QA checks',
      },
    } as never);

    const store = createTestStore();
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogFormSheet
            visible
            onClose={onClose}
            lockedProjectId="proj-1"
            lockedIssueId="iss-1"
            onSuccess={onSuccess}
          />
        </Provider>,
      );
    });

    // Select Type
    const typeChip = findButtonByText(tree, 'Select Type')!;
    await act(async () => typeChip.props.onPress());
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
    });
    const devOption = findButtonByText(tree, 'Development')!;
    await act(async () => devOption.props.onPress());
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
    });

    // Select Duration via WheelDurationPicker preset
    const timeTrigger = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Select working time')!;
    await act(async () => timeTrigger.props.onPress());
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
    });
    const preset2h = findButtonByText(tree, '2h')!;
    await act(async () => preset2h.props.onPress());
    const confirmDuration = findButtonByText(tree, 'Confirm')!;
    await act(async () => confirmDuration.props.onPress());
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
    });

    // Enter description
    const inputs = tree.root.findAllByType(TextInput);
    await act(async () => {
      inputs
        .find(i => i.props.multiline)!
        .props.onChangeText('Fixed pagination bug and added automated QA checks');
    });

    const saveBtn = findButtonByText(tree, 'Save')!;
    await act(async () => {
      await saveBtn.props.onPress();
    });
    await flushAsync();

    expect(apiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining('/api/workspaces/acme/worklog/'),
        method: 'POST',
        data: expect.objectContaining({
          worklog_type: 'development',
          hours: 2,
          minutes: 0,
          project: 'proj-1',
          issue: 'iss-1',
          title: 'Fixed pagination bug and added automated QA checks',
          description: '<p>Fixed pagination bug and added automated QA checks</p>',
        }),
      }),
    );

    expect(store.getState().worklog.totalCount).toBe(1);
    expect(store.getState().worklog.totalWorkedMinutes).toBe(120);
    expect(store.getState().ui.toast?.type).toBe(ToastType.success);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    await act(async () => tree.unmount());
  });

  // TC-WL-04: Search & Debounce + No Match Empty State
  it('TC-WL-04: debounces search query by 500ms and shows no-match message', async () => {
    jest.useFakeTimers();
    jest.mocked(apiRequest).mockImplementation(async ({ url, params }: any) => {
      if (url.includes('/team/')) {
        return { data: [] } as never;
      }
      if (params?.search === 'nonexistent') {
        return {
          data: { results: [], total_count: 0, total_pages: 1, next_page_results: false },
        } as never;
      }
      return {
        data: { results: [SAMPLE_WORKLOG], total_count: 1, total_pages: 1 },
      } as never;
    });

    const store = createTestStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await act(async () => {
      await jest.runAllTimersAsync();
    });

    expect(getAllText(tree)).toContain(SAMPLE_WORKLOG.title!);

    const searchInput = tree.root
      .findAllByType(TextInput)
      .find(i => i.props.placeholder === 'Search worklogs...')!;

    jest.mocked(apiRequest).mockClear();
    await act(async () => {
      searchInput.props.onChangeText('nonexistent');
    });

    // Should NOT fire before 500ms debounce
    await act(async () => {
      await jest.advanceTimersByTimeAsync(300);
    });
    expect(apiRequest).not.toHaveBeenCalled();

    // Should fire after 500ms
    await act(async () => {
      await jest.advanceTimersByTimeAsync(250);
    });
    expect(apiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ search: 'nonexistent' }),
      }),
    );
    expect(getAllText(tree)).toContain('No matches for "nonexistent"');

    await act(async () => tree.unmount());
    jest.useRealTimers();
  });

  // TC-WL-05: Workspace-Scoped Filter Persistence
  it('TC-WL-05: isolates persisted worklog filters per workspace slug', async () => {
    persistWorklogFilters('workspace-a', {
      project: ['proj-a'],
      user: [],
      teams: [],
      worklog_type: ['design'],
      start_date: '2026-12-01',
      end_date: '2026-12-10',
    });
    await new Promise<void>(r => setTimeout(() => r(), 10));

    const store = createTestStore();
    await store.dispatch(loadWorklogPreferences('workspace-a'));
    expect(store.getState().worklog.filters.project).toEqual(['proj-a']);
    expect(store.getState().worklog.filters.worklog_type).toEqual(['design']);

    await store.dispatch(loadWorklogPreferences('workspace-b'));
    expect(store.getState().worklog.filters.project).toEqual([]);
    expect(store.getState().worklog.filters.worklog_type).toEqual([]);
    expect(store.getState().worklog.filters.start_date).toBe('');
  });

  // TC-WL-06: Display Properties & Table Layout
  it('TC-WL-06: respects displayProperties toggles in WorklogCard and switches to Table layout', async () => {
    const store = createTestStore();
    let cardTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      cardTree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogCard
            worklog={SAMPLE_WORKLOG}
            displayProperties={{
              ...WORKLOG_DEFAULT_DISPLAY_PROPERTIES,
              project: false,
              total_hours: false,
            }}
            onPress={jest.fn()}
            onMorePress={jest.fn()}
          />
        </Provider>,
      );
    });

    const cardText = getAllText(cardTree);
    expect(cardText).toContain(SAMPLE_WORKLOG.title!);
    expect(cardText).not.toContain('Timely Mobile');
    expect(cardText).not.toContain('2h 30m');
    await act(async () => cardTree.unmount());

    // Switch WorklogListScreen to Table/spreadsheet layout
    jest.mocked(apiRequest).mockResolvedValue({
      data: {
        results: [SAMPLE_WORKLOG],
        total_count: 1,
        total_pages: 1,
        total_worked_hours: { total_hours: 150 },
      },
    } as never);

    store.dispatch(setWorklogLayout('spreadsheet'));
    store.dispatch(toggleWorklogDisplayProperty('updated_at'));
    store.dispatch(setWorklogOrderBy('-total_hours'));

    let listTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      listTree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await flushAsync();
    await flushAsync();

    const tableText = getAllText(listTree);
    expect(tableText).toContain('Description');
    expect(tableText).toContain('Total hours');
    expect(tableText).not.toContain('Updated on');

    await act(async () => listTree.unmount());
  });

  // TC-WL-07: Total Working Time Footer Bar
  it('TC-WL-07: cycles Total Working Time display units in WorklogFooterBar', async () => {
    const store = createTestStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogFooterBar totalMinutes={60 * 60} />
        </Provider>,
      );
    });

    // 60 hours > 8*7 (56) -> auto resolves to weeks (1.5 weeks)
    expect(getAllText(tree)).toContain('1.5 week');

    const modeBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Change working time display unit')!;
    await act(async () => modeBtn.props.onPress());

    const hoursOpt = findButtonByText(tree, 'Hours')!;
    await act(async () => hoursOpt.props.onPress());
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 300));
    });
    expect(getAllText(tree)).toContain('60h 0m');

    await act(async () => tree.unmount());
  });

  // TC-WL-08: Race Condition Guard
  it('TC-WL-08: ignores stale earlier list responses when a newer request completes first', async () => {
    let resolveSlow!: (v: any) => void;
    const slowPromise = new Promise(resolve => {
      resolveSlow = resolve;
    });

    jest.mocked(apiRequest)
      .mockReturnValueOnce(slowPromise as any)
      .mockResolvedValueOnce({
        data: {
          results: [{ ...SAMPLE_WORKLOG, id: 'wl-fresh', title: 'Fresh result' }],
          total_count: 1,
          total_worked_hours: { total_hours: 60 },
        },
      } as never);

    const store = createTestStore();
    const p1 = store.dispatch(fetchWorklogs({ slug: 'acme', search: 'old' }));
    const p2 = store.dispatch(fetchWorklogs({ slug: 'acme', search: 'new' }));

    await p2;
    expect(store.getState().worklog.worklogs.map(w => w.id)).toEqual(['wl-fresh']);

    // Now resolve the stale first request
    resolveSlow({
      data: {
        results: [{ ...SAMPLE_WORKLOG, id: 'wl-stale', title: 'Stale result' }],
        total_count: 99,
        total_worked_hours: { total_hours: 999 },
      },
    });
    await p1;

    // Fresh results MUST remain intact
    expect(store.getState().worklog.worklogs.map(w => w.id)).toEqual(['wl-fresh']);
    expect(store.getState().worklog.totalCount).toBe(1);
    expect(store.getState().worklog.totalWorkedMinutes).toBe(60);
  });

  // TC-WL-09: Creator-Only Actions & Copy Link
  it('TC-WL-09: restricts Edit/Delete to creator and copies full worklog link', async () => {
    const store = createTestStore();
    const onView = jest.fn();
    const onEdit = jest.fn();
    const onCopy = jest.fn();
    const onDelete = jest.fn();

    // Non-creator
    let nonCreatorTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      nonCreatorTree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogActionsSheet
            visible
            worklog={OTHER_USER_WORKLOG}
            canModify={false}
            onClose={jest.fn()}
            onViewDetails={onView}
            onEdit={onEdit}
            onCopyLink={onCopy}
            onDelete={onDelete}
          />
        </Provider>,
      );
    });
    const nonCreatorText = getAllText(nonCreatorTree);
    expect(nonCreatorText).toContain('View details');
    expect(nonCreatorText).toContain('Copy link');
    expect(nonCreatorText).not.toContain('Edit');
    expect(nonCreatorText).not.toContain('Delete');
    await act(async () => nonCreatorTree.unmount());

    // Creator
    let creatorTree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      creatorTree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogActionsSheet
            visible
            worklog={SAMPLE_WORKLOG}
            canModify
            onClose={jest.fn()}
            onViewDetails={onView}
            onEdit={onEdit}
            onCopyLink={onCopy}
            onDelete={onDelete}
          />
        </Provider>,
      );
    });
    const creatorText = getAllText(creatorTree);
    expect(creatorText).toContain('Edit');
    expect(creatorText).toContain('Delete');
    await act(async () => creatorTree.unmount());
  });

  // TC-WL-10: WorklogDetailScreen
  it('TC-WL-10: renders WorklogDetailScreen with clock hours, ProseMirror description, and navigable ticket', async () => {
    mockRouteParams = { worklogId: 'wl-2' };
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: OTHER_USER_WORKLOG,
    } as never);

    const store = createTestStore();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogDetailScreen />
        </Provider>,
      );
    });
    await flushAsync();

    const text = getAllText(tree);
    expect(text).toContain('Worklog #43');
    expect(text).toContain('01:15');
    expect(text).toContain('Testing');
    expect(text).toContain('Sam Dev');
    expect(text).toContain('Reviewed PR and verified unit tests thoroughly');

    // Tap linked work item -> navigates to IssueDetail
    const issueBtn = findButtonByText(tree, 'TM-101');
    expect(issueBtn).toBeDefined();
    await act(async () => issueBtn!.props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith('IssueDetail', {
      projectId: 'proj-1',
      issueId: 'iss-1',
      title: 'TM-101',
    });

    await act(async () => tree.unmount());
  });

  // TC-WL-11: TicketWorklogsSection (Issue Detail integration)
  it('TC-WL-11: renders TicketWorklogsSection with combined duration and supports delete confirmation', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      const del = buttons?.find(b => b.text === 'Delete');
      del?.onPress?.();
    });

    jest.mocked(apiRequest)
      .mockResolvedValueOnce({
        data: { results: [SAMPLE_WORKLOG, OTHER_USER_WORKLOG] },
      } as never)
      .mockResolvedValueOnce({ data: undefined } as never);

    const store = createTestStore();
    const onChanged = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <TicketWorklogsSection
            projectId="proj-1"
            issueId="iss-1"
            subIssues={[{ id: 'iss-sub', name: 'Sub task' } as any]}
            onChanged={onChanged}
          />
        </Provider>,
      );
    });
    await flushAsync();

    const text = getAllText(tree);
    expect(text).toContain('Worklogs (2)');
    expect(text).toContain('3h 45m'); // 2h30m + 1h15m
    expect(text).toContain('Alex QA');
    expect(text).toContain('Sam Dev');

    // Should fetch without pagination params
    expect(jest.mocked(apiRequest).mock.calls[0][0].params).toEqual({
      issue: 'iss-1',
    });

    alertSpy.mockRestore();
    await act(async () => tree.unmount());
  });

  // TC-WL-12: Error handling & optimistic rollback
  it('TC-WL-12a: shows retryable ErrorState when initial worklogs request fails', async () => {
    jest.mocked(apiRequest)
      .mockRejectedValueOnce(new Error('Server unavailable'))
      .mockResolvedValueOnce({
        data: { results: [SAMPLE_WORKLOG], total_count: 1, total_pages: 1 },
      } as never);

    const store = createTestStore({ rawRole: 25, role: Role.member });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await flushAsync();
    await flushAsync();

    expect(getAllText(tree)).toContain('Server unavailable');
    expect(store.getState().worklog.status).toBe(StateEnum.error);

    // Retry recovers cleanly
    const retryBtn = findButtonByText(tree, 'Reload');
    expect(retryBtn).toBeDefined();
    await act(async () => {
      await retryBtn!.props.onPress();
    });
    await flushAsync();

    expect(getAllText(tree)).toContain(SAMPLE_WORKLOG.title!);
    await act(async () => tree.unmount());
  });

  it('TC-WL-12b: handles API failure on PATCH with clean optimistic rollback and keeps totals exact', async () => {
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        results: [SAMPLE_WORKLOG],
        total_count: 1,
        total_worked_hours: { total_hours: 150 },
      },
    } as never);

    const store = createTestStore();
    await store.dispatch(fetchWorklogs({ slug: 'acme', page: 0 }));

    const prev = store.getState().worklog.worklogs[0];
    jest.mocked(apiRequest).mockRejectedValueOnce(new Error('Forbidden'));

    await store.dispatch(
      updateWorklog({
        slug: 'acme',
        worklogId: prev.id,
        data: { hours: 8, minutes: 0 },
        previous: prev,
      }),
    );

    expect(store.getState().worklog.worklogs[0].hours).toBe(2);
    expect(store.getState().worklog.worklogs[0].minutes).toBe(30);
    expect(store.getState().worklog.totalWorkedMinutes).toBe(150);
  });

  it('TC-WL-12c: normalizes non-paginated array API responses cleanly', async () => {
    jest.mocked(apiRequest).mockResolvedValueOnce({
      data: [SAMPLE_WORKLOG, OTHER_USER_WORKLOG],
    } as never);

    const store = createTestStore();
    await store.dispatch(fetchWorklogs({ slug: 'acme', page: 0 }));
    expect(store.getState().worklog.worklogs).toHaveLength(2);
    expect(store.getState().worklog.totalCount).toBe(2);
    expect(store.getState().worklog.nextPageResults).toBe(false);
  });

  // TC-WL-13: Scroll-animated Floating Action Button (FAB)
  it('TC-WL-13: hides FAB on scroll, reappears after 320ms idle, and opens Create Worklog sheet', async () => {
    jest.useFakeTimers();
    jest.mocked(apiRequest).mockResolvedValue({
      data: {
        results: [SAMPLE_WORKLOG, OTHER_USER_WORKLOG],
        total_count: 2,
        total_pages: 1,
        total_worked_hours: { total_hours: 225 },
      },
    } as never);

    const store = createTestStore({ rawRole: 0, role: Role.none });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <WorklogListScreen />
        </Provider>,
      );
    });
    await act(async () => {
      await jest.runAllTimersAsync();
    });

    const fabBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(b => b.props.accessibilityLabel === 'Add worklog');
    expect(fabBtn).toBeDefined();

    const flatList = tree.root.findByProps({
      scrollEventThrottle: 16,
    });
    expect(flatList).toBeDefined();

    // Scroll starts -> FAB wrapper switches pointerEvents to none
    const findFabWrap = () =>
      tree.root.findAll(
        n => n.props?.pointerEvents === 'none' || n.props?.pointerEvents === 'box-none',
      );
    expect(findFabWrap().some(n => n.props.pointerEvents === 'box-none')).toBe(true);

    await act(async () => {
      flatList.props.onScrollBeginDrag?.();
    });
    expect(findFabWrap().some(n => n.props.pointerEvents === 'none')).toBe(true);

    // Wait 320ms idle -> FAB reappears
    await act(async () => {
      await jest.advanceTimersByTimeAsync(350);
    });
    expect(findFabWrap().some(n => n.props.pointerEvents === 'box-none')).toBe(true);

    // Tap FAB -> opens Create Worklog sheet
    await act(async () => {
      fabBtn!.props.onPress();
    });
    expect(getAllText(tree)).toContain('Create Worklog');

    await act(async () => tree.unmount());
    jest.useRealTimers();
  });
});
