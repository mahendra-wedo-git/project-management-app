import React, { useEffect, useState } from 'react';
import { Switch, TouchableOpacity, View, StyleSheet } from 'react-native';
import { ChevronDown, ChevronRight, X } from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { CustomButton } from '../components/CustomButton';
import { CustomText } from '../components/CustomText';
import { useTheme } from '../store/hooks';
import { defaultDisplayProperties } from '../store/slices/issuesSlice';
import { GroupBY, IssueType, OrderBY, ProjectView } from '../types/enums';
import type { DisplayProperties, IssueViewConfig } from '../types/models';

interface DisplaySheetProps {
  visible: boolean;
  onClose: () => void;
  config: IssueViewConfig;
  onApply: (next: IssueViewConfig) => void;
  onSetDefault?: (next: IssueViewConfig) => void;
  isMyIssues?: boolean;
  hasEstimate?: boolean;
}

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
  { label: 'Assignee', key: 'assignee' },
  { label: 'ID', key: 'id' },
  { label: 'Priority', key: 'priority' },
  { label: 'State', key: 'state' },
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

export const DisplaySheet: React.FC<DisplaySheetProps> = ({
  visible,
  onClose,
  config,
  onApply,
  onSetDefault,
  isMyIssues = false,
  hasEstimate = false,
}) => {
  const theme = useTheme();
  const [draft, setDraft] = useState<IssueViewConfig>(config);
  const [expanded, setExpanded] = useState<'group' | 'order' | 'type' | null>(
    null,
  );

  useEffect(() => {
    if (visible) {
      setDraft(config);
      setExpanded(null);
    }
  }, [visible, config]);

  const groupChoices = isMyIssues
    ? [
        ...GROUP_OPTIONS.filter(g => g.value !== GroupBY.state),
        { label: 'Project', value: GroupBY.project },
      ]
    : GROUP_OPTIONS;

  const visibleProperties = DISPLAY_KEYS.filter(item => {
    if (item.key === 'estimate' && !hasEstimate) {
      return false;
    }
    if (draft.projectView === ProjectView.list) {
      return (
        item.key === 'assignee' ||
        item.key === 'id' ||
        item.key === 'priority'
      );
    }
    if (draft.projectView === ProjectView.spreadsheet) {
      return (
        item.key !== 'id' &&
        item.key !== 'attachmentCount' &&
        item.key !== 'linkCount' &&
        item.key !== 'subIsseCount'
      );
    }
    return item.key !== 'createdOn' && item.key !== 'updatedOn';
  });

  const renderRadioRow = (
    label: string,
    selected: boolean,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      key={label}
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.radioRow}>
      <View
        style={[
          styles.radioOuter,
          {
            borderColor: selected
              ? theme.primaryColour
              : theme.borderSubtle01Color,
          },
        ]}>
        {selected ? (
          <View
            style={[
              styles.radioInner,
              { backgroundColor: theme.primaryColour },
            ]}
          />
        ) : null}
      </View>
      <CustomText variant="Small" style={styles.radioLabel}>
        {label}
      </CustomText>
    </TouchableOpacity>
  );

  const renderAccordionHeader = (
    key: 'group' | 'order' | 'type',
    title: string,
  ) => {
    const isOpen = expanded === key;
    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setExpanded(isOpen ? null : key)}
        style={styles.accordionHeader}>
        {isOpen ? (
          <ChevronDown size={18} color={theme.placeholderTextColor} />
        ) : (
          <ChevronRight size={18} color={theme.placeholderTextColor} />
        )}
        <CustomText
          variant="Medium"
          color={theme.tertiaryTextColor}
          style={styles.accordionTitle}>
          {title}
        </CustomText>
      </TouchableOpacity>
    );
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      snapPoints={['85%']}
      scrollable>
      <View style={styles.header}>
        <CustomText variant="H4" weight="Semibold">
          Display
        </CustomText>
        <TouchableOpacity hitSlop={10} onPress={onClose}>
          <X size={24} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      </View>

      {draft.projectView !== ProjectView.spreadsheet ? (
        <>
          {renderAccordionHeader('group', 'Group by')}
          {expanded === 'group' ? (
            <View style={styles.radioWrap}>
              {groupChoices.map(opt =>
                renderRadioRow(opt.label, draft.groupBY === opt.value, () =>
                  setDraft(prev => ({ ...prev, groupBY: opt.value })),
                ),
              )}
            </View>
          ) : null}
          <View
            style={[
              styles.divider,
              { backgroundColor: theme.borderDisabledColor },
            ]}
          />
        </>
      ) : null}

      {renderAccordionHeader('order', 'Order by')}
      {expanded === 'order' ? (
        <View style={styles.radioWrap}>
          {ORDER_OPTIONS.map(opt =>
            renderRadioRow(opt.label, draft.orderBY === opt.value, () =>
              setDraft(prev => ({ ...prev, orderBY: opt.value })),
            ),
          )}
        </View>
      ) : null}
      <View
        style={[
          styles.divider,
          { backgroundColor: theme.borderDisabledColor },
        ]}
      />

      {renderAccordionHeader('type', 'Issue type')}
      {expanded === 'type' ? (
        <View style={styles.radioWrap}>
          {TYPE_OPTIONS.map(opt =>
            renderRadioRow(opt.label, draft.issueType === opt.value, () =>
              setDraft(prev => ({ ...prev, issueType: opt.value })),
            ),
          )}
        </View>
      ) : null}
      <View
        style={[
          styles.divider,
          { backgroundColor: theme.borderDisabledColor },
        ]}
      />

      <View style={styles.switchRow}>
        <CustomText variant="Small" color={theme.primaryTextColor}>
          Show empty states
        </CustomText>
        <Switch
          value={draft.showEmptyGroups}
          onValueChange={v =>
            setDraft(prev => ({ ...prev, showEmptyGroups: v }))
          }
          trackColor={{
            false: theme.tertiaryBackgroundDefaultColor,
            true: theme.primaryColour,
          }}
          thumbColor={theme.textOnColor}
        />
      </View>

      <View style={styles.switchRow}>
        <CustomText variant="Small" color={theme.primaryTextColor}>
          Show sub-issues
        </CustomText>
        <Switch
          value={draft.showSubIssues}
          onValueChange={v =>
            setDraft(prev => ({ ...prev, showSubIssues: v }))
          }
          trackColor={{
            false: theme.tertiaryBackgroundDefaultColor,
            true: theme.primaryColour,
          }}
          thumbColor={theme.textOnColor}
        />
      </View>

      <View style={styles.defaultActionsRow}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() =>
            setDraft(prev => ({
              ...prev,
              groupBY: isMyIssues ? GroupBY.stateGroups : GroupBY.state,
              orderBY: OrderBY.lastCreated,
              issueType: IssueType.all,
              showEmptyGroups: true,
              showSubIssues: true,
              displayProperties: { ...defaultDisplayProperties },
            }))
          }>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.primaryTextColor}>
            Reset to default
          </CustomText>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            if (onSetDefault) {
              onSetDefault(draft);
            } else {
              onApply(draft);
            }
            onClose();
          }}>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.primaryColour}>
            Set as default
          </CustomText>
        </TouchableOpacity>
      </View>

      <CustomText variant="Large" weight="Semibold" style={styles.propsHeading}>
        Display Properties
      </CustomText>

      <View style={styles.chipWrap}>
        {visibleProperties.map(item => {
          const active = draft.displayProperties[item.key];
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.75}
              onPress={() =>
                setDraft(prev => ({
                  ...prev,
                  displayProperties: {
                    ...prev.displayProperties,
                    [item.key]: !active,
                  },
                }))
              }
              style={[
                styles.propPill,
                {
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.primaryBackgroundDefaultColor,
                  borderColor: active
                    ? 'transparent'
                    : theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="Medium"
                weight="Regular"
                overrideColor
                color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {item.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      <CustomButton
        text="Apply View"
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  accordionTitle: {
    marginLeft: 10,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  radioWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 10,
    paddingLeft: 10,
  },
  radioRow: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  radioLabel: {
    marginLeft: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  defaultActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 18,
    marginTop: 12,
    marginBottom: 16,
  },
  propsHeading: {
    marginBottom: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  propPill: {
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  applyBtn: {
    marginTop: 26,
  },
});
