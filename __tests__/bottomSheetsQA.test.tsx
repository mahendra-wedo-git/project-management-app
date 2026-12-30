import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { Modal, Text, TouchableOpacity } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import themeReducer from '../src/store/slices/themeSlice';
import projectsReducer from '../src/store/slices/projectsSlice';
import workspaceReducer from '../src/store/slices/workspaceSlice';
import profileReducer from '../src/store/slices/profileSlice';
import worklogReducer from '../src/store/slices/worklogSlice';
import uiReducer from '../src/store/slices/uiSlice';
import { AppBottomSheet } from '../src/components/AppBottomSheet';
import {
  SheetFooterActions,
  SheetSearchInput,
  SheetSectionLabel,
} from '../src/components/BottomSheetPrimitives';
import { ChatSheetModal } from '../src/components/chat/ChatSheetModal';
import { FilterSheet } from '../src/sheets/FilterSheet';
import { DisplaySheet } from '../src/sheets/DisplaySheet';
import { LayoutSheet } from '../src/sheets/LayoutSheet';
import { ViewsAndLayoutSheet } from '../src/sheets/ViewsAndLayoutSheet';
import { WorkspaceSwitcherSheet } from '../src/sheets/WorkspaceSwitcherSheet';
import { WorklogFilterSheet } from '../src/components/worklog/WorklogFilterSheet';
import { WorklogDisplaySheet } from '../src/components/worklog/WorklogDisplaySheet';
import { WorklogActionsSheet } from '../src/components/worklog/WorklogActionsSheet';
import {
  ChangeEmailModal,
  DeactivateAccountModal,
  PhotoActionSheet,
} from '../src/components/profile/ProfileModals';
import {
  emptyFilters,
  defaultDisplayProperties,
} from '../src/store/slices/issuesSlice';
import { GroupBY, IssueType, OrderBY, ProjectView } from '../src/types/enums';
import type { IssueViewConfig, WorklogItem } from '../src/types/models';
import { WORKLOG_DEFAULT_DISPLAY_PROPERTIES } from '../src/utils/worklogHelper';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    push: jest.fn(),
  }),
  useRoute: () => ({ params: {} }),
}));

jest.mock('react-native-calendars', () => {
  const ReactMod = require('react');
  const { TouchableOpacity: TO, Text: NativeText } = require('react-native');
  return {
    Calendar: ({ onDayPress }: any) =>
      ReactMod.createElement(
        TO,
        { onPress: () => onDayPress?.({ dateString: '2026-12-30' }) },
        ReactMod.createElement(NativeText, null, 'MockCalendar'),
      ),
  };
});

jest.mock('../src/api/httpClient', () => ({
  apiRequest: jest.fn(),
}));

const makeStore = () =>
  configureStore({
    reducer: {
      theme: themeReducer,
      projects: projectsReducer,
      workspace: workspaceReducer,
      profile: profileReducer,
      worklog: worklogReducer,
      ui: uiReducer,
    },
    middleware: getDefaultMiddleware =>
      getDefaultMiddleware({ serializableCheck: false }),
  });

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

const renderWithProviders = (node: React.ReactElement) => {
  const store = makeStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    tree = ReactTestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
          {node}
        </SafeAreaProvider>
      </Provider>,
    );
  });
  const unmount = () => {
    act(() => {
      tree.unmount();
    });
  };
  return { tree, store, unmount };
};

const hasText = (tree: ReactTestRenderer.ReactTestRenderer, text: string) =>
  tree.root.findAllByType(Text).some(node => {
    const children = node.props.children;
    if (typeof children === 'string') {
      return children.includes(text);
    }
    if (Array.isArray(children)) {
      return children.join('').includes(text);
    }
    return false;
  });

const sampleViewConfig: IssueViewConfig = {
  projectView: ProjectView.kanban,
  groupBY: GroupBY.state,
  orderBY: OrderBY.lastCreated,
  issueType: IssueType.all,
  showEmptyGroups: true,
  showSubIssues: true,
  filters: { ...emptyFilters },
  displayProperties: { ...defaultDisplayProperties },
};

const sampleWorklog: WorklogItem = {
  id: 'wl-1',
  project: 'proj-1',
  issue: 'issue-1',
  worklog_type: 'development',
  description: 'QA test worklog',
  duration: 120,
  log_date: '2026-12-30',
  created_by: 'user-1',
  created_at: '2026-12-30T10:00:00Z',
  updated_at: '2026-12-30T10:00:00Z',
};

describe('Bottom Sheet Redesign QA Suite', () => {
  test('AppBottomSheet renders without stacked decorative layer and dismisses cleanly', () => {
    const onClose = jest.fn();
    const { tree, unmount } = renderWithProviders(
      <AppBottomSheet
        visible
        onClose={onClose}
        title="Sample Sheet"
        subtitle="Clean floating card">
        <Text>Body Content</Text>
      </AppBottomSheet>,
    );

    expect(hasText(tree, 'Sample Sheet')).toBe(true);
    expect(hasText(tree, 'Clean floating card')).toBe(true);
    expect(hasText(tree, 'Body Content')).toBe(true);

    // Ensure no decorative stacked top bar remains (top: -8 / position: absolute)
    const views = tree.root.findAllByType('View' as any);
    const hasStackedGhost = views.some(v => {
      const style = Array.isArray(v.props.style)
        ? Object.assign({}, ...v.props.style.filter(Boolean))
        : v.props.style;
      return style && style.top === -8 && style.borderTopLeftRadius === 22;
    });
    expect(hasStackedGhost).toBe(false);

    // Close via circular X button
    const closeBtn = tree.root.find(
      n => n.type === TouchableOpacity && n.props.accessibilityLabel === 'Close',
    );
    act(() => {
      closeBtn.props.onPress();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
  });

  test('AppBottomSheet does not render Modal when visible is false', () => {
    const { tree, unmount } = renderWithProviders(
      <AppBottomSheet visible={false} onClose={jest.fn()} title="Hidden Sheet">
        <Text>Hidden</Text>
      </AppBottomSheet>,
    );
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    unmount();
  });

  test('BottomSheetPrimitives render section label, search input, and footer actions', () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();
    const onChange = jest.fn();

    const { tree } = renderWithProviders(
      <>
        <SheetSectionLabel>Recent</SheetSectionLabel>
        <SheetSearchInput value="hello" onChangeText={onChange} />
        <SheetFooterActions
          secondaryLabel="Cancel"
          onSecondaryPress={onSecondary}
          primaryLabel="Apply"
          onPrimaryPress={onPrimary}
        />
      </>,
    );

    expect(hasText(tree, 'Recent')).toBe(true);
    expect(hasText(tree, 'Cancel')).toBe(true);
    expect(hasText(tree, 'Apply')).toBe(true);

    const clearBtn = tree.root.find(
      n =>
        n.type === TouchableOpacity &&
        n.props.accessibilityLabel === 'Clear search',
    );
    act(() => {
      clearBtn.props.onPress();
    });
    expect(onChange).toHaveBeenCalledWith('');
    tree.unmount();
  });

  test('ChatSheetModal delegates to unified AppBottomSheet', () => {
    const onClose = jest.fn();
    const { tree } = renderWithProviders(
      <ChatSheetModal visible onClose={onClose} title="Send to">
        <Text>Chat Body</Text>
      </ChatSheetModal>,
    );
    expect(hasText(tree, 'Send to')).toBe(true);
    expect(hasText(tree, 'Chat Body')).toBe(true);
    tree.unmount();
  });

  test('FilterSheet renders centered header, accordion rows, and footer apply', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    const { tree } = renderWithProviders(
      <FilterSheet
        visible
        onClose={onClose}
        filters={emptyFilters}
        onApply={onApply}
      />,
    );
    expect(hasText(tree, 'Filter')).toBe(true);
    expect(hasText(tree, 'Priority')).toBe(true);
    expect(hasText(tree, 'Due Date')).toBe(true);
    expect(hasText(tree, 'Apply')).toBe(true);
    tree.unmount();
  });

  test('DisplaySheet renders accordions, switches, properties, and footer', () => {
    const { tree } = renderWithProviders(
      <DisplaySheet
        visible
        onClose={jest.fn()}
        config={sampleViewConfig}
        onApply={jest.fn()}
      />,
    );
    expect(hasText(tree, 'Display')).toBe(true);
    expect(hasText(tree, 'Group by')).toBe(true);
    expect(hasText(tree, 'Apply View')).toBe(true);
    tree.unmount();
  });

  test('LayoutSheet displays all 4 layout options without truncation', () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();
    const { tree } = renderWithProviders(
      <LayoutSheet
        visible
        onClose={onClose}
        currentView={ProjectView.list}
        onSelect={onSelect}
      />,
    );
    expect(hasText(tree, 'Layout')).toBe(true);
    expect(hasText(tree, 'Kanban View')).toBe(true);
    expect(hasText(tree, 'List View')).toBe(true);
    expect(hasText(tree, 'Calendar View')).toBe(true);
    expect(hasText(tree, 'Spreadsheet View')).toBe(true);
    tree.unmount();
  });

  test('ViewsAndLayoutSheet renders cleanly', () => {
    const { tree } = renderWithProviders(
      <ViewsAndLayoutSheet
        visible
        onClose={jest.fn()}
        config={sampleViewConfig}
        onApply={jest.fn()}
      />,
    );
    expect(hasText(tree, 'Display & Layout')).toBe(true);
    expect(hasText(tree, 'Display Properties')).toBe(true);
    tree.unmount();
  });

  test('WorkspaceSwitcherSheet renders cleanly with Create Workspace CTA', () => {
    const { tree } = renderWithProviders(
      <WorkspaceSwitcherSheet
        visible
        onClose={jest.fn()}
        onCreateWorkspace={jest.fn()}
      />,
    );
    expect(hasText(tree, 'Workspace')).toBe(true);
    expect(hasText(tree, 'Create Workspace')).toBe(true);
    tree.unmount();
  });

  test('Worklog sheets (Filter, Display, Actions) render cleanly', () => {
    const filterTree = renderWithProviders(
      <WorklogFilterSheet
        visible
        onClose={jest.fn()}
        filters={{
          project: [],
          user: [],
          teams: [],
          worklog_type: [],
          start_date: '',
          end_date: '',
        }}
        isAuthorizedFilter
        onApply={jest.fn()}
        onReset={jest.fn()}
      />,
    );
    expect(hasText(filterTree.tree, 'Filters')).toBe(true);
    expect(hasText(filterTree.tree, 'Apply')).toBe(true);
    filterTree.tree.unmount();

    const displayTree = renderWithProviders(
      <WorklogDisplaySheet
        visible
        onClose={jest.fn()}
        displayProperties={{ ...WORKLOG_DEFAULT_DISPLAY_PROPERTIES }}
        orderBy="-log_date"
        activeLayout="list"
        onToggleProperty={jest.fn()}
        onChangeOrderBy={jest.fn()}
        onChangeLayout={jest.fn()}
      />,
    );
    expect(hasText(displayTree.tree, 'Display & Sort')).toBe(true);
    expect(hasText(displayTree.tree, 'Sort By')).toBe(true);
    displayTree.tree.unmount();

    const actionsTree = renderWithProviders(
      <WorklogActionsSheet
        visible
        worklog={sampleWorklog}
        canModify
        onClose={jest.fn()}
        onViewDetails={jest.fn()}
        onEdit={jest.fn()}
        onCopyLink={jest.fn()}
        onDelete={jest.fn()}
      />,
    );
    expect(hasText(actionsTree.tree, 'Worklog actions')).toBe(true);
    expect(hasText(actionsTree.tree, 'Edit worklog')).toBe(true);
    expect(hasText(actionsTree.tree, 'Delete worklog')).toBe(true);
    actionsTree.tree.unmount();
  });

  test('Profile modals (ChangeEmail, Deactivate, PhotoAction) render via AppBottomSheet', () => {
    const emailTree = renderWithProviders(
      <ChangeEmailModal
        visible
        onClose={jest.fn()}
        onSuccessSignOut={async () => {}}
      />,
    );
    expect(hasText(emailTree.tree, 'Change email')).toBe(true);
    emailTree.tree.unmount();

    const deactivateTree = renderWithProviders(
      <DeactivateAccountModal
        visible
        onClose={jest.fn()}
        onDeactivated={async () => {}}
      />,
    );
    expect(hasText(deactivateTree.tree, 'Deactivate your account')).toBe(true);
    deactivateTree.tree.unmount();

    const photoTree = renderWithProviders(
      <PhotoActionSheet
        visible
        title="Profile Photo"
        uploadLabel="Upload photo"
        hasExistingPhoto
        onClose={jest.fn()}
        onUpload={jest.fn()}
        onRemove={jest.fn()}
      />,
    );
    expect(hasText(photoTree.tree, 'Profile Photo')).toBe(true);
    expect(hasText(photoTree.tree, 'Remove photo')).toBe(true);
    photoTree.tree.unmount();
  });
});
