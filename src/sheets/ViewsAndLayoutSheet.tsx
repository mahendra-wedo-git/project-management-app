import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import {
  SheetFooterActions,
  SheetSectionLabel,
  SheetToggleSwitch,
  getSheetCardSurface,
} from '../components/BottomSheetPrimitives';
import { CustomText } from '../components/CustomText';
import { useTheme } from '../store/hooks';
import { BorderRadius } from '../theme/tokens';
import {
  GroupBY,
  IssueType,
  OrderBY,
  ProjectView,
} from '../types/enums';
import type { DisplayProperties, IssueViewConfig } from '../types/models';

interface ViewsAndLayoutSheetProps {
  visible: boolean;
  onClose: () => void;
  config: IssueViewConfig;
  onApply: (next: IssueViewConfig) => void;
  isMyIssues?: boolean;
}

const LAYOUT_OPTIONS: Array<{ label: string; value: ProjectView }> = [
  { label: 'Kanban', value: ProjectView.kanban },
  { label: 'List', value: ProjectView.list },
  { label: 'Calendar', value: ProjectView.calendar },
  { label: 'Spreadsheet', value: ProjectView.spreadsheet },
];

const GROUP_OPTIONS: Array<{ label: string; value: GroupBY }> = [
  { label: 'State', value: GroupBY.state },
  { label: 'State Groups', value: GroupBY.stateGroups },
  { label: 'Priority', value: GroupBY.priority },
  { label: 'Labels', value: GroupBY.labels },
  { label: 'Assignees', value: GroupBY.assignees },
  { label: 'Created By', value: GroupBY.createdBY },
  { label: 'None', value: GroupBY.none },
];

const ORDER_OPTIONS: Array<{ label: string; value: OrderBY }> = [
  { label: 'Last Created', value: OrderBY.lastCreated },
  { label: 'Last Updated', value: OrderBY.lastUpdated },
  { label: 'Priority', value: OrderBY.priority },
  { label: 'Start Date', value: OrderBY.startDate },
  { label: 'Manual', value: OrderBY.manual },
];

const TYPE_OPTIONS: Array<{ label: string; value: IssueType }> = [
  { label: 'All Issues', value: IssueType.all },
  { label: 'Active Issues', value: IssueType.activeIssues },
  { label: 'Backlog Issues', value: IssueType.backlogIssues },
];

const DISPLAY_KEYS: Array<{ label: string; key: keyof DisplayProperties }> = [
  { label: 'ID', key: 'id' },
  { label: 'State', key: 'state' },
  { label: 'Assignee', key: 'assignee' },
  { label: 'Priority', key: 'priority' },
  { label: 'Label', key: 'label' },
  { label: 'Due Date', key: 'dueDate' },
  { label: 'Start Date', key: 'startDate' },
  { label: 'Sub Issue Count', key: 'subIsseCount' },
  { label: 'Attachment Count', key: 'attachmentCount' },
  { label: 'Link', key: 'linkCount' },
  { label: 'Estimate', key: 'estimate' },
  { label: 'Created on', key: 'createdOn' },
  { label: 'Updated on', key: 'updatedOn' },
];

export const ViewsAndLayoutSheet: React.FC<ViewsAndLayoutSheetProps> = ({
  visible,
  onClose,
  config,
  onApply,
  isMyIssues = false,
}) => {
  const theme = useTheme();
  const [draft, setDraft] = useState<IssueViewConfig>(config);

  useEffect(() => {
    if (visible) setDraft(config);
  }, [visible, config]);

  const groupChoices = isMyIssues
    ? [
        ...GROUP_OPTIONS.filter(g => g.value !== GroupBY.state),
        { label: 'Project', value: GroupBY.project },
      ]
    : GROUP_OPTIONS;

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Display & Layout"
      subtitle="Customize how your view is organized."
      snapPoints={['78%', '92%']}
      footer={
        <SheetFooterActions
          secondaryLabel="Cancel"
          onSecondaryPress={onClose}
          primaryLabel="Apply"
          onPrimaryPress={() => {
            onApply(draft);
            onClose();
          }}
        />
      }>
      <SheetSectionLabel>Layout</SheetSectionLabel>
      <View style={styles.chipWrap}>
        {LAYOUT_OPTIONS.map(opt => {
          const active = draft.projectView === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              activeOpacity={0.75}
              onPress={() => setDraft({ ...draft, projectView: opt.value })}
              style={[
                styles.pill,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.09)',
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.04)'
                    : '#FFFFFF',
                },
              ]}>
              <CustomText
                variant="Small"
                weight="Medium"
                overrideColor
                color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      <SheetSectionLabel style={styles.sectionGap}>Group By</SheetSectionLabel>
      <View
        style={[
          styles.groupCard,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        {groupChoices.map((opt, idx) => {
          const active = draft.groupBY === opt.value;
          const isLast = idx === groupChoices.length - 1;
          return (
            <TouchableOpacity
              key={opt.value}
              activeOpacity={0.75}
              onPress={() => setDraft({ ...draft, groupBY: opt.value })}
              style={[
                styles.optionRow,
                !isLast && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="Small"
                weight={active ? 'Semibold' : 'Regular'}>
                {opt.label}
              </CustomText>
              {active ? (
                <View
                  style={[
                    styles.checkBadge,
                    { backgroundColor: theme.primaryColour },
                  ]}>
                  <Check size={12} strokeWidth={3} color="#FFFFFF" />
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <SheetSectionLabel style={styles.sectionGap}>Order By</SheetSectionLabel>
      <View
        style={[
          styles.groupCard,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        {ORDER_OPTIONS.map((opt, idx) => {
          const active = draft.orderBY === opt.value;
          const isLast = idx === ORDER_OPTIONS.length - 1;
          return (
            <TouchableOpacity
              key={opt.value}
              activeOpacity={0.75}
              onPress={() => setDraft({ ...draft, orderBY: opt.value })}
              style={[
                styles.optionRow,
                !isLast && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="Small"
                weight={active ? 'Semibold' : 'Regular'}>
                {opt.label}
              </CustomText>
              {active ? (
                <View
                  style={[
                    styles.checkBadge,
                    { backgroundColor: theme.primaryColour },
                  ]}>
                  <Check size={12} strokeWidth={3} color="#FFFFFF" />
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <SheetSectionLabel style={styles.sectionGap}>Issue Type</SheetSectionLabel>
      <View style={styles.chipWrap}>
        {TYPE_OPTIONS.map(opt => {
          const active = draft.issueType === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              activeOpacity={0.75}
              onPress={() => setDraft({ ...draft, issueType: opt.value })}
              style={[
                styles.pill,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.09)',
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.04)'
                    : '#FFFFFF',
                },
              ]}>
              <CustomText
                variant="Small"
                weight="Medium"
                overrideColor
                color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      <View
        style={[
          styles.groupCard,
          styles.switchCardGap,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        <View
          style={[
            styles.switchRow,
            {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.borderSubtle01Color,
            },
          ]}>
          <CustomText variant="Small" weight="Medium">
            Show Sub-issues
          </CustomText>
          <SheetToggleSwitch
            value={draft.showSubIssues}
            onValueChange={v => setDraft({ ...draft, showSubIssues: v })}
            accessibilityLabel="Show Sub-issues"
          />
        </View>

        <View style={styles.switchRow}>
          <CustomText variant="Small" weight="Medium">
            Show Empty Groups
          </CustomText>
          <SheetToggleSwitch
            value={draft.showEmptyGroups}
            onValueChange={v => setDraft({ ...draft, showEmptyGroups: v })}
            accessibilityLabel="Show Empty Groups"
          />
        </View>
      </View>

      <SheetSectionLabel style={styles.sectionGap}>
        Display Properties
      </SheetSectionLabel>
      <View style={styles.chipWrap}>
        {DISPLAY_KEYS.map(item => {
          const active = draft.displayProperties[item.key];
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.75}
              onPress={() =>
                setDraft({
                  ...draft,
                  displayProperties: {
                    ...draft.displayProperties,
                    [item.key]: !active,
                  },
                })
              }
              style={[
                styles.pill,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.09)',
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.04)'
                    : '#FFFFFF',
                },
              ]}>
              <CustomText
                variant="Small"
                weight="Medium"
                overrideColor
                color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {item.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  sectionGap: {
    marginTop: 18,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  groupCard: {
    borderRadius: BorderRadius.sheetInner,
    paddingHorizontal: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  switchCardGap: {
    marginTop: 16,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingVertical: 12,
  },
  checkBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
