import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  X,
} from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { MemberAvatar } from '../components/Avatar';
import { CustomButton } from '../components/CustomButton';
import { CustomText } from '../components/CustomText';
import { PriorityBadge, StateGroupIcon } from '../components/StateAndPriorityIcons';
import { useAppSelector, useTheme } from '../store/hooks';
import { emptyFilters } from '../store/slices/issuesSlice';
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

  const renderSectionHeader = (
    key: string,
    title: string,
    count: number,
    showDivider = true,
  ) => {
    const isOpen = openSection === key;
    return (
      <View>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setOpenSection(isOpen ? null : key)}
          style={styles.sectionHeader}>
          <View style={styles.rowStart}>
            {isOpen ? (
              <ChevronDown size={18} color={theme.placeholderTextColor} />
            ) : (
              <ChevronRight size={18} color={theme.placeholderTextColor} />
            )}
            <CustomText
              variant="Medium"
              color={theme.tertiaryTextColor}
              style={styles.sectionTitleText}>
              {title}
            </CustomText>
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
            ) : null}
          </View>
        </TouchableOpacity>
        {!isOpen && showDivider ? (
          <View
            style={[
              styles.divider,
              { backgroundColor: theme.borderSubtle01Color },
            ]}
          />
        ) : null}
      </View>
    );
  };

  const renderDatePresets = (field: 'target_date' | 'start_date') => (
    <View
      style={[
        styles.dateChipWrap,
        { borderBottomColor: theme.borderSubtle01Color },
      ]}>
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
                  : theme.secondaryBackgroundDefaultColor,
                borderColor: active
                  ? 'transparent'
                  : theme.borderSubtle01Color,
              },
            ]}>
            <Calendar
              size={14}
              color={active ? '#FFFFFF' : theme.placeholderTextColor}
            />
            <CustomText
              variant="XSmall"
              overrideColor
              color={active ? '#FFFFFF' : theme.primaryTextColor}
              style={styles.ml8}>
              {preset.label}
            </CustomText>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <AppBottomSheet visible={visible} onClose={onClose} snapPoints={['85%']}>
      <View style={styles.header}>
        <CustomText variant="H4" weight="Semibold">
          Filter
        </CustomText>
        <TouchableOpacity hitSlop={10} onPress={onClose}>
          <X size={24} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      </View>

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
            { borderColor: theme.borderSubtle01Color },
          ]}>
          <CustomText variant="Medium" color={theme.placeholderTextColor}>
            Clear all Filters
          </CustomText>
        </TouchableOpacity>
      ) : null}

      {renderSectionHeader('priority', 'Priority', draft.priority.length)}
      {openSection === 'priority' ? (
        <View
          style={[
            styles.sectionBody,
            { borderBottomColor: theme.borderSubtle01Color },
          ]}>
          {PRIORITIES.map(p => {
            const active = draft.priority.includes(p);
            return (
              <TouchableOpacity
                key={p}
                onPress={() => toggleVal('priority', p)}
                style={styles.optionRow}>
                <View style={styles.rowStart}>
                  <PriorityBadge priority={p} size={24} />
                  <CustomText variant="Small" style={styles.ml10}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </CustomText>
                </View>
                {active ? <Check size={18} color={theme.primaryColour} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {!hideStateFilter ? (
        <>
          {renderSectionHeader('state', 'State', draft.state.length)}
          {openSection === 'state' ? (
            <View
              style={[
                styles.sectionBody,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              {statesList.map(st => {
                const active = draft.state.includes(st.id);
                return (
                  <TouchableOpacity
                    key={st.id}
                    onPress={() => toggleVal('state', st.id)}
                    style={styles.optionRow}>
                    <View style={styles.rowStart}>
                      <StateGroupIcon group={st.group} color={st.color} size={16} />
                      <CustomText variant="Small" style={styles.ml10}>
                        {st.name}
                      </CustomText>
                    </View>
                    {active ? (
                      <Check size={18} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </>
      ) : null}

      {!hideAssigneeFilter ? (
        <>
          {renderSectionHeader('assignees', 'Assignees', draft.assignees.length)}
          {openSection === 'assignees' ? (
            <View
              style={[
                styles.sectionBody,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              {projectMembers.map(m => {
                const id = String(m.member?.id || m.id || '');
                const label = getMemberDisplayLabel(m.member);
                const active = draft.assignees.includes(id);
                return (
                  <TouchableOpacity
                    key={id}
                    onPress={() => toggleVal('assignees', id)}
                    style={styles.optionRow}>
                    <View style={styles.rowStart}>
                      <MemberAvatar
                        avatar={m.member?.avatar_url || m.member?.avatar}
                        name={label}
                        size={26}
                      />
                      <CustomText variant="Small" style={styles.ml10}>
                        {label}
                      </CustomText>
                    </View>
                    {active ? (
                      <Check size={18} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {renderSectionHeader('created_by', 'Created by', draft.created_by.length)}
          {openSection === 'created_by' ? (
            <View
              style={[
                styles.sectionBody,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              {projectMembers.map(m => {
                const id = String(m.member?.id || m.id || '');
                const label = getMemberDisplayLabel(m.member);
                const active = draft.created_by.includes(id);
                return (
                  <TouchableOpacity
                    key={id}
                    onPress={() => toggleVal('created_by', id)}
                    style={styles.optionRow}>
                    <View style={styles.rowStart}>
                      <MemberAvatar
                        avatar={m.member?.avatar_url || m.member?.avatar}
                        name={label}
                        size={26}
                      />
                      <CustomText variant="Small" style={styles.ml10}>
                        {label}
                      </CustomText>
                    </View>
                    {active ? (
                      <Check size={18} color={theme.primaryColour} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </>
      ) : null}

      {renderSectionHeader('labels', 'Labels', draft.labels.length)}
      {openSection === 'labels' ? (
        <View
          style={[
            styles.sectionBody,
            { borderBottomColor: theme.borderSubtle01Color },
          ]}>
          {labels.map(l => {
            const active = draft.labels.includes(l.id);
            return (
              <TouchableOpacity
                key={l.id}
                onPress={() => toggleVal('labels', l.id)}
                style={styles.optionRow}>
                <View style={styles.rowStart}>
                  <View
                    style={[
                      styles.labelDot,
                      { backgroundColor: l.color || theme.primaryColour },
                    ]}
                  />
                  <CustomText variant="Small" style={styles.ml10}>
                    {l.name}
                  </CustomText>
                </View>
                {active ? <Check size={18} color={theme.primaryColour} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {renderSectionHeader(
        'target_date',
        'Due Date',
        draft.target_date.length > 0 ? 1 : 0,
      )}
      {openSection === 'target_date' ? renderDatePresets('target_date') : null}

      {renderSectionHeader(
        'start_date',
        'Start Date',
        draft.start_date.length > 0 ? 1 : 0,
        false,
      )}
      {openSection === 'start_date' ? renderDatePresets('start_date') : null}

      <View style={styles.footerRow}>
        {onSaveView ? (
          <TouchableOpacity
            activeOpacity={0.75}
            disabled={!hasFilters}
            onPress={() => onSaveView(draft)}
            style={[
              styles.saveViewBtn,
              {
                borderColor: hasFilters
                  ? theme.primaryColour
                  : theme.borderSubtle01Color,
                backgroundColor: hasFilters
                  ? theme.secondaryBackgroundActiveColor
                  : theme.secondaryBackgroundDefaultColor,
              },
            ]}>
            <Plus
              size={18}
              color={hasFilters ? theme.primaryColour : theme.placeholderTextColor}
            />
            <CustomText
              variant="Medium"
              weight="Semibold"
              overrideColor
              color={hasFilters ? theme.primaryColour : theme.placeholderTextColor}
              style={styles.ml8}>
              Save View
            </CustomText>
          </TouchableOpacity>
        ) : null}

        <CustomButton
          text="Apply Filter"
          onPress={() => {
            onApply(draft);
            onClose();
          }}
          style={onSaveView ? styles.halfApplyBtn : styles.fullApplyBtn}
        />
      </View>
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
  clearBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 16,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
  },
  sectionTitleText: {
    marginLeft: 10,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  rowStart: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countPill: {
    marginLeft: 8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  sectionBody: {
    paddingBottom: 10,
    paddingLeft: 10,
    borderBottomWidth: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  dateChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 14,
    paddingLeft: 10,
    borderBottomWidth: 1,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ml8: { marginLeft: 8 },
  ml10: { marginLeft: 10 },
  labelDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 22,
  },
  saveViewBtn: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  halfApplyBtn: {
    flex: 1,
  },
  fullApplyBtn: {
    flex: 1,
  },
});
