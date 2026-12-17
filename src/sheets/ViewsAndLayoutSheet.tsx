import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { CustomButton } from '../components/CustomButton';
import { CustomText } from '../components/CustomText';
import { useTheme } from '../store/hooks';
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
      snapPoints={['75%', '92%']}>
      <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
        Layout
      </CustomText>
      <View style={styles.chipWrap}>
        {LAYOUT_OPTIONS.map(opt => {
          const active = draft.projectView === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => setDraft({ ...draft, projectView: opt.value })}
              style={[
                styles.pill,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.borderSubtle01Color,
                  backgroundColor: active
                    ? theme.secondaryBackgroundActiveColor
                    : 'transparent',
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={active ? theme.primaryColour : theme.primaryTextColor}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
        Group By
      </CustomText>
      {groupChoices.map(opt => {
        const active = draft.groupBY === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => setDraft({ ...draft, groupBY: opt.value })}
            style={styles.optionRow}>
            <CustomText variant="Small">{opt.label}</CustomText>
            {active ? <Check size={18} color={theme.primaryColour} /> : null}
          </TouchableOpacity>
        );
      })}

      <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
        Order By
      </CustomText>
      {ORDER_OPTIONS.map(opt => {
        const active = draft.orderBY === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => setDraft({ ...draft, orderBY: opt.value })}
            style={styles.optionRow}>
            <CustomText variant="Small">{opt.label}</CustomText>
            {active ? <Check size={18} color={theme.primaryColour} /> : null}
          </TouchableOpacity>
        );
      })}

      <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
        Issue Type
      </CustomText>
      <View style={styles.chipWrap}>
        {TYPE_OPTIONS.map(opt => {
          const active = draft.issueType === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => setDraft({ ...draft, issueType: opt.value })}
              style={[
                styles.pill,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.borderSubtle01Color,
                  backgroundColor: active
                    ? theme.secondaryBackgroundActiveColor
                    : 'transparent',
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={active ? theme.primaryColour : theme.primaryTextColor}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.switchRow}>
        <CustomText variant="Small" weight="Medium">
          Show Sub-issues
        </CustomText>
        <Switch
          value={draft.showSubIssues}
          onValueChange={v => setDraft({ ...draft, showSubIssues: v })}
          trackColor={{ true: theme.primaryColour }}
        />
      </View>

      <View style={styles.switchRow}>
        <CustomText variant="Small" weight="Medium">
          Show Empty Groups
        </CustomText>
        <Switch
          value={draft.showEmptyGroups}
          onValueChange={v => setDraft({ ...draft, showEmptyGroups: v })}
          trackColor={{ true: theme.primaryColour }}
        />
      </View>

      <CustomText variant="Small" weight="Semibold" style={styles.sectionTitle}>
        Display Properties
      </CustomText>
      <View style={styles.chipWrap}>
        {DISPLAY_KEYS.map(item => {
          const active = draft.displayProperties[item.key];
          return (
            <TouchableOpacity
              key={item.key}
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
                    : theme.borderSubtle01Color,
                  backgroundColor: active
                    ? theme.secondaryBackgroundActiveColor
                    : 'transparent',
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={active ? theme.primaryColour : theme.primaryTextColor}>
                {item.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      <CustomButton
        text="Apply"
        onPress={() => {
          onApply(draft);
          onClose();
        }}
        style={styles.applyBtn}
      />
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  sectionTitle: {
    marginTop: 18,
    marginBottom: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  applyBtn: {
    marginTop: 22,
  },
});
