import React, { useEffect, useState } from 'react';
import { Platform, TouchableOpacity, View, StyleSheet } from 'react-native';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import {
  SheetFooterActions,
  SheetSectionLabel,
  SheetToggleSwitch,
  getSheetCardSurface,
} from '../components/BottomSheetPrimitives';
import { CustomText } from '../components/CustomText';
import { useTheme } from '../store/hooks';
import { defaultDisplayProperties } from '../store/slices/issuesSlice';
import { BorderRadius } from '../theme/tokens';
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

  const activeGroupLabel =
    groupChoices.find(g => g.value === draft.groupBY)?.label || 'State';
  const activeOrderLabel =
    ORDER_OPTIONS.find(o => o.value === draft.orderBY)?.label || 'Last Created';
  const activeTypeLabel =
    TYPE_OPTIONS.find(t => t.value === draft.issueType)?.label || 'All Issues';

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
              : theme.borderStrong01Color,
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
      <CustomText
        variant="Small"
        weight={selected ? 'Semibold' : 'Regular'}
        style={styles.radioLabel}>
        {label}
      </CustomText>
    </TouchableOpacity>
  );

  const renderAccordionCard = (
    key: 'group' | 'order' | 'type',
    title: string,
    valueLabel: string,
    body: React.ReactNode,
  ) => {
    const isOpen = expanded === key;
    return (
      <View
        style={[
          styles.accordionCard,
          getSheetCardSurface({ isDark: theme.isDark, active: false }),
        ]}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setExpanded(isOpen ? null : key)}
          style={styles.accordionHeader}>
          <CustomText
            variant="Medium"
            weight="Medium"
            color={theme.primaryTextColor}>
            {title}
          </CustomText>
          <View style={styles.accordionRight}>
            <CustomText variant="Small" color={theme.secondaryTextColor}>
              {valueLabel}
            </CustomText>
            {isOpen ? (
              <ChevronDown size={17} color={theme.secondaryTextColor} />
            ) : (
              <ChevronRight size={17} color={theme.placeholderTextColor} />
            )}
          </View>
        </TouchableOpacity>
        {isOpen ? (
          <View
            style={[
              styles.radioWrap,
              {
                borderTopColor: theme.isDark
                  ? 'rgba(255, 255, 255, 0.07)'
                  : 'rgba(15, 23, 42, 0.06)',
              },
            ]}>
            {body}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Display"
      headerVariant="center"
      snapPoints={['86%']}
      scrollable
      footer={
        <SheetFooterActions
          secondaryLabel="Reset"
          onSecondaryPress={() =>
            setDraft(prev => ({
              ...prev,
              groupBY: isMyIssues ? GroupBY.stateGroups : GroupBY.state,
              orderBY: OrderBY.lastCreated,
              issueType: IssueType.all,
              showEmptyGroups: true,
              showSubIssues: true,
              displayProperties: { ...defaultDisplayProperties },
            }))
          }
          primaryLabel="Apply View"
          onPrimaryPress={() => {
            onApply(draft);
            onClose();
          }}
        />
      }>
      <View style={styles.cardStack}>
        {draft.projectView !== ProjectView.spreadsheet
          ? renderAccordionCard(
              'group',
              'Group by',
              activeGroupLabel,
              groupChoices.map(opt =>
                renderRadioRow(opt.label, draft.groupBY === opt.value, () =>
                  setDraft(prev => ({ ...prev, groupBY: opt.value })),
                ),
              ),
            )
          : null}

        {renderAccordionCard(
          'order',
          'Order by',
          activeOrderLabel,
          ORDER_OPTIONS.map(opt =>
            renderRadioRow(opt.label, draft.orderBY === opt.value, () =>
              setDraft(prev => ({ ...prev, orderBY: opt.value })),
            ),
          ),
        )}

        {renderAccordionCard(
          'type',
          'Issue type',
          activeTypeLabel,
          TYPE_OPTIONS.map(opt =>
            renderRadioRow(opt.label, draft.issueType === opt.value, () =>
              setDraft(prev => ({ ...prev, issueType: opt.value })),
            ),
          ),
        )}
      </View>

      <View
        style={[
          styles.togglesCard,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        <View
          style={[
            styles.switchRow,
            {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.07)'
                : 'rgba(15, 23, 42, 0.06)',
            },
          ]}>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.primaryTextColor}>
            Show empty states
          </CustomText>
          <SheetToggleSwitch
            value={draft.showEmptyGroups}
            onValueChange={v =>
              setDraft(prev => ({ ...prev, showEmptyGroups: v }))
            }
            accessibilityLabel="Show empty states"
          />
        </View>

        <View style={styles.switchRow}>
          <CustomText
            variant="Small"
            weight="Medium"
            color={theme.primaryTextColor}>
            Show sub-issues
          </CustomText>
          <SheetToggleSwitch
            value={draft.showSubIssues}
            onValueChange={v =>
              setDraft(prev => ({ ...prev, showSubIssues: v }))
            }
            accessibilityLabel="Show sub-issues"
          />
        </View>
      </View>

      <View style={styles.propsHeaderRow}>
        <SheetSectionLabel style={styles.propsLabel}>
          Display Properties
        </SheetSectionLabel>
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
            variant="XSmall"
            weight="Semibold"
            color={theme.primaryColour}>
            Set as default
          </CustomText>
        </TouchableOpacity>
      </View>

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
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.04)'
                    : '#FFFFFF',
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.09)',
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
  cardStack: {
    gap: 10,
    marginBottom: 12,
  },
  accordionCard: {
    borderRadius: BorderRadius.sheetInner,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 50,
  },
  accordionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  radioWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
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
  togglesCard: {
    borderRadius: BorderRadius.sheetInner,
    paddingHorizontal: 16,
    marginBottom: 18,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingVertical: 12,
  },
  propsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  propsLabel: {
    marginTop: 0,
    marginBottom: 0,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 6,
  },
  propPill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
});
