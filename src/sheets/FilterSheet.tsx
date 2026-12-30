import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCcw,
} from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import {
  SheetFooterActions,
  getSheetCardSurface,
} from '../components/BottomSheetPrimitives';
import { MemberAvatar } from '../components/Avatar';
import { CustomText } from '../components/CustomText';
import { PriorityBadge, StateGroupIcon } from '../components/StateAndPriorityIcons';
import { useAppSelector, useTheme } from '../store/hooks';
import { emptyFilters } from '../store/slices/issuesSlice';
import { BorderRadius } from '../theme/tokens';
import type { IssueFilters } from '../types/models';
import { getMemberDisplayLabel } from '../utils/issueNormalizer';
import { toIsoDateOnly } from '../utils/timeManager';

interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  filters: IssueFilters;
  onApply: (next: IssueFilters) => void;
  onSaveView?: (filters: IssueFilters) => void;
  hideStateFilter?: boolean;
  hideAssigneeFilter?: boolean;
}

const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none'];

const DATE_PRESETS: Array<{ label: string; fromDays: number; toDays: number }> = [
  { label: 'Last Week', fromDays: -7, toDays: 0 },
  { label: '2 Weeks from now', fromDays: 0, toDays: 14 },
  { label: '1 Month from now', fromDays: 0, toDays: 30 },
  { label: '2 Months from now', fromDays: 0, toDays: 60 },
];

function buildDateRange(fromDays: number, toDays: number): string[] {
  const from = new Date();
  from.setDate(from.getDate() + fromDays);
  const to = new Date();
  to.setDate(to.getDate() + toDays);
  return [`${toIsoDateOnly(from)};after`, `${toIsoDateOnly(to)};before`];
}

function matchesPreset(
  current: string[] | undefined,
  fromDays: number,
  toDays: number,
): boolean {
  if (!current || current.length < 2) {
    return false;
  }
  const target = buildDateRange(fromDays, toDays);
  return current[0] === target[0] && current[1] === target[1];
}

export const FilterSheet: React.FC<FilterSheetProps> = ({
  visible,
  onClose,
  filters,
  onApply,
  onSaveView,
  hideStateFilter = false,
  hideAssigneeFilter = false,
}) => {
  const theme = useTheme();
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const labels = useAppSelector(s => s.projects.labels);

  const [draft, setDraft] = useState<IssueFilters>(filters);
  const [openSection, setOpenSection] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setDraft(filters);
      setOpenSection(null);
    }
  }, [visible, filters]);

  const toggleVal = (key: keyof IssueFilters, val: string) => {
    setDraft(prev => {
      const list = prev[key];
      const exists = list.includes(val);
      return {
        ...prev,
        [key]: exists ? list.filter(x => x !== val) : [...list, val],
      };
    });
  };

  const hasFilters =
    draft.priority.length > 0 ||
    draft.state.length > 0 ||
    draft.assignees.length > 0 ||
    draft.created_by.length > 0 ||
    draft.labels.length > 0 ||
    draft.target_date.length > 0 ||
    draft.start_date.length > 0;

  const statesList = Object.values(statesMap);

  const renderSectionCard = (
    key: string,
    title: string,
    count: number,
    summaryText: string,
    body: React.ReactNode,
  ) => {
    const isOpen = openSection === key;
    const cardSurface = getSheetCardSurface({
      isDark: theme.isDark,
      active: isOpen || count > 0,
    });
    return (
      <View
        style={[
          styles.sectionCard,
          cardSurface,
          isOpen && {
            backgroundColor: theme.isDark
              ? 'rgba(255, 255, 255, 0.04)'
              : '#FFFFFF',
          },
        ]}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setOpenSection(isOpen ? null : key)}
          style={styles.sectionHeader}>
          <CustomText
            variant="Medium"
            weight="Medium"
            color={theme.primaryTextColor}
            style={styles.sectionTitleText}>
            {title}
          </CustomText>
          <View style={styles.sectionRight}>
            {count > 0 ? (
              <View
                style={[
                  styles.countPill,
                  { backgroundColor: theme.primaryColour },
                ]}>
                <CustomText
                  fontSize={11}
                  weight="Bold"
                  overrideColor
                  color="#FFFFFF">
                  {String(count)}
                </CustomText>
              </View>
            ) : (
              <CustomText
                variant="Small"
                color={theme.placeholderTextColor}
                numberOfLines={1}>
                {summaryText}
              </CustomText>
            )}
            {isOpen ? (
              <ChevronDown
                size={17}
                strokeWidth={2}
                color={theme.secondaryTextColor}
              />
            ) : (
              <ChevronRight
                size={17}
                strokeWidth={2}
                color={theme.placeholderTextColor}
              />
            )}
          </View>
        </TouchableOpacity>
        {isOpen ? (
          <View
            style={[
              styles.sectionBody,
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

  const renderDatePresets = (field: 'target_date' | 'start_date') => (
    <View style={styles.dateChipWrap}>
      {DATE_PRESETS.map(preset => {
        const active = matchesPreset(draft[field], preset.fromDays, preset.toDays);
        return (
          <TouchableOpacity
            key={preset.label}
            activeOpacity={0.75}
            onPress={() =>
              setDraft(prev => ({
                ...prev,
                [field]: active
                  ? []
                  : buildDateRange(preset.fromDays, preset.toDays),
              }))
            }
            style={[
              styles.dateChip,
              {
                backgroundColor: active
                  ? theme.primaryColour
                  : theme.isDark
                  ? 'rgba(255, 255, 255, 0.05)'
                  : '#F8FAFC',
                borderColor: active
                  ? theme.primaryColour
                  : theme.isDark
                  ? 'rgba(255, 255, 255, 0.1)'
                  : 'rgba(15, 23, 42, 0.09)',
              },
            ]}>
            <Calendar
              size={14}
              color={active ? '#FFFFFF' : theme.secondaryTextColor}
            />
            <CustomText
              variant="XSmall"
              weight="Medium"
              overrideColor
              color={active ? '#FFFFFF' : theme.primaryTextColor}
              style={styles.ml6}>
              {preset.label}
            </CustomText>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Filter"
      headerVariant="center"
      snapPoints={['85%']}
      footer={
        onSaveView ? (
          <SheetFooterActions
            secondaryLabel="Save View"
            secondaryDisabled={!hasFilters}
            secondaryHighlight={hasFilters}
            secondaryLeftIcon={
              <Plus
                size={16}
                strokeWidth={2.2}
                color={
                  hasFilters ? theme.primaryColour : theme.placeholderTextColor
                }
              />
            }
            onSecondaryPress={() => onSaveView(draft)}
            primaryLabel="Apply"
            onPrimaryPress={() => {
              onApply(draft);
              onClose();
            }}
          />
        ) : (
          <SheetFooterActions
            secondaryLabel="Cancel"
            onSecondaryPress={onClose}
            primaryLabel="Apply"
            onPrimaryPress={() => {
              onApply(draft);
              onClose();
            }}
          />
        )
      }>
      {hasFilters ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            setDraft(emptyFilters);
            onApply(emptyFilters);
            onClose();
          }}
          style={[
            styles.clearBtn,
            {
              backgroundColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.06)'
                : '#F1F5F9',
            },
          ]}>
          <RotateCcw size={13} color={theme.secondaryTextColor} />
          <CustomText
            variant="XSmall"
            weight="Medium"
            color={theme.secondaryTextColor}>
            Clear all filters
          </CustomText>
        </TouchableOpacity>
      ) : null}

      <View style={styles.cardStack}>
        {renderSectionCard(
          'priority',
          'Priority',
          draft.priority.length,
          'Any',
          PRIORITIES.map((p, idx) => {
            const active = draft.priority.includes(p);
            const isLast = idx === PRIORITIES.length - 1;
            return (
              <TouchableOpacity
                key={p}
                activeOpacity={0.75}
                onPress={() => toggleVal('priority', p)}
                style={[
                  styles.optionRow,
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.rowStart}>
                  <PriorityBadge priority={p} size={22} />
                  <CustomText
                    variant="Small"
                    weight={active ? 'Semibold' : 'Regular'}
                    style={styles.ml10}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </CustomText>
                </View>
                {active ? (
                  <View
                    style={[
                      styles.checkCircle,
                      { backgroundColor: theme.primaryColour },
                    ]}>
                    <Check size={12} strokeWidth={3} color="#FFFFFF" />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          }),
        )}

        {!hideStateFilter
          ? renderSectionCard(
              'state',
              'State',
              draft.state.length,
              'Any',
              statesList.map((st, idx) => {
                const active = draft.state.includes(st.id);
                const isLast = idx === statesList.length - 1;
                return (
                  <TouchableOpacity
                    key={st.id}
                    activeOpacity={0.75}
                    onPress={() => toggleVal('state', st.id)}
                    style={[
                      styles.optionRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.borderSubtle01Color,
                      },
                    ]}>
                    <View style={styles.rowStart}>
                      <StateGroupIcon
                        group={st.group}
                        color={st.color}
                        size={16}
                      />
                      <CustomText
                        variant="Small"
                        weight={active ? 'Semibold' : 'Regular'}
                        style={styles.ml10}>
                        {st.name}
                      </CustomText>
                    </View>
                    {active ? (
                      <View
                        style={[
                          styles.checkCircle,
                          { backgroundColor: theme.primaryColour },
                        ]}>
                        <Check size={12} strokeWidth={3} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              }),
            )
          : null}

        {!hideAssigneeFilter ? (
          <>
            {renderSectionCard(
              'assignees',
              'Assignees',
              draft.assignees.length,
              'Anyone',
              projectMembers.map((m, idx) => {
                const id = String(m.member?.id || m.id || '');
                const label = getMemberDisplayLabel(m.member);
                const active = draft.assignees.includes(id);
                const isLast = idx === projectMembers.length - 1;
                return (
                  <TouchableOpacity
                    key={id}
                    activeOpacity={0.75}
                    onPress={() => toggleVal('assignees', id)}
                    style={[
                      styles.optionRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.borderSubtle01Color,
                      },
                    ]}>
                    <View style={styles.rowStart}>
                      <MemberAvatar
                        avatar={m.member?.avatar_url || m.member?.avatar}
                        name={label}
                        size={26}
                      />
                      <CustomText
                        variant="Small"
                        weight={active ? 'Semibold' : 'Regular'}
                        style={styles.ml10}>
                        {label}
                      </CustomText>
                    </View>
                    {active ? (
                      <View
                        style={[
                          styles.checkCircle,
                          { backgroundColor: theme.primaryColour },
                        ]}>
                        <Check size={12} strokeWidth={3} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              }),
            )}

            {renderSectionCard(
              'created_by',
              'Created by',
              draft.created_by.length,
              'Anyone',
              projectMembers.map((m, idx) => {
                const id = String(m.member?.id || m.id || '');
                const label = getMemberDisplayLabel(m.member);
                const active = draft.created_by.includes(id);
                const isLast = idx === projectMembers.length - 1;
                return (
                  <TouchableOpacity
                    key={id}
                    activeOpacity={0.75}
                    onPress={() => toggleVal('created_by', id)}
                    style={[
                      styles.optionRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.borderSubtle01Color,
                      },
                    ]}>
                    <View style={styles.rowStart}>
                      <MemberAvatar
                        avatar={m.member?.avatar_url || m.member?.avatar}
                        name={label}
                        size={26}
                      />
                      <CustomText
                        variant="Small"
                        weight={active ? 'Semibold' : 'Regular'}
                        style={styles.ml10}>
                        {label}
                      </CustomText>
                    </View>
                    {active ? (
                      <View
                        style={[
                          styles.checkCircle,
                          { backgroundColor: theme.primaryColour },
                        ]}>
                        <Check size={12} strokeWidth={3} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              }),
            )}
          </>
        ) : null}

        {renderSectionCard(
          'labels',
          'Labels',
          draft.labels.length,
          'Any',
          labels.map((l, idx) => {
            const active = draft.labels.includes(l.id);
            const isLast = idx === labels.length - 1;
            return (
              <TouchableOpacity
                key={l.id}
                activeOpacity={0.75}
                onPress={() => toggleVal('labels', l.id)}
                style={[
                  styles.optionRow,
                  !isLast && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.rowStart}>
                  <View
                    style={[
                      styles.labelDot,
                      { backgroundColor: l.color || theme.primaryColour },
                    ]}
                  />
                  <CustomText
                    variant="Small"
                    weight={active ? 'Semibold' : 'Regular'}
                    style={styles.ml10}>
                    {l.name}
                  </CustomText>
                </View>
                {active ? (
                  <View
                    style={[
                      styles.checkCircle,
                      { backgroundColor: theme.primaryColour },
                    ]}>
                    <Check size={12} strokeWidth={3} color="#FFFFFF" />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          }),
        )}

        {renderSectionCard(
          'target_date',
          'Due Date',
          draft.target_date.length > 0 ? 1 : 0,
          'Any time',
          renderDatePresets('target_date'),
        )}

        {renderSectionCard(
          'start_date',
          'Start Date',
          draft.start_date.length > 0 ? 1 : 0,
          'Any time',
          renderDatePresets('start_date'),
        )}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  clearBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 12,
    height: 32,
    marginBottom: 12,
  },
  cardStack: {
    gap: 10,
    paddingBottom: 6,
  },
  sectionCard: {
    borderRadius: BorderRadius.sheetInner,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 50,
    gap: 12,
  },
  sectionTitleText: {
    flexShrink: 0,
  },
  sectionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  countPill: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  sectionBody: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 8,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ml6: { marginLeft: 6 },
  ml10: { marginLeft: 10 },
  labelDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
