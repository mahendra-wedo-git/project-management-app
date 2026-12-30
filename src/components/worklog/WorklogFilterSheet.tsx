import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { Check, FolderKanban, Search, Users, X } from 'lucide-react-native';
import { useAppSelector, useTheme } from '../../store/hooks';
import type { WorklogFiltersState } from '../../types/models';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import {
  WORKLOG_TYPE_CHOICES,
  enumerateDateRange,
  formatWorklogDate,
} from '../../utils/worklogHelper';
import { AppBottomSheet } from '../AppBottomSheet';
import { MemberAvatar } from '../Avatar';
import { CustomButton } from '../CustomButton';
import { CustomText } from '../CustomText';

type FilterTab = 'type' | 'members' | 'teams' | 'project' | 'date';

interface WorklogFilterSheetProps {
  visible: boolean;
  onClose: () => void;
  filters: WorklogFiltersState;
  isAuthorizedFilter: boolean;
  onApply: (next: WorklogFiltersState) => void;
  onReset: () => void;
}

export const WorklogFilterSheet: React.FC<WorklogFilterSheetProps> = ({
  visible,
  onClose,
  filters,
  isAuthorizedFilter,
  onApply,
  onReset,
}) => {
  const theme = useTheme();
  const projects = useAppSelector(s => s.projects.projects);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);
  const teamspaces = useAppSelector(s => s.worklog.teamspaces);
  const currentUserId = useAppSelector(s => s.profile.userProfile.id);

  const [draft, setDraft] = useState<WorklogFiltersState>(filters);
  const [activeTab, setActiveTab] = useState<FilterTab>('type');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (visible) {
      setDraft({
        project: [...filters.project],
        user: [...filters.user],
        teams: [...filters.teams],
        worklog_type: [...filters.worklog_type],
        start_date: filters.start_date,
        end_date: filters.end_date,
      });
      setSearch('');
      setActiveTab('type');
    }
  }, [visible, filters]);

  const tabs = useMemo<Array<{ key: FilterTab; label: string; count: number }>>(
    () => {
      const list: Array<{ key: FilterTab; label: string; count: number }> = [
        {
          key: 'type',
          label: 'Types',
          count: draft.worklog_type.length,
        },
      ];
      if (isAuthorizedFilter) {
        list.push({
          key: 'members',
          label: 'Members',
          count: draft.user.length,
        });
        list.push({
          key: 'teams',
          label: 'Teams',
          count: draft.teams.length,
        });
      }
      list.push({
        key: 'project',
        label: 'Projects',
        count: draft.project.length,
      });
      list.push({
        key: 'date',
        label: 'Log date',
        count: draft.start_date && draft.end_date ? 1 : 0,
      });
      return list;
    },
    [draft, isAuthorizedFilter],
  );

  const toggleMulti = (
    key: 'project' | 'user' | 'teams' | 'worklog_type',
    value: string,
  ) => {
    setDraft(prev => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists
          ? prev[key].filter(item => item !== value)
          : [...prev[key], value],
      };
    });
  };

  const handleDayPress = (dateString: string) => {
    setDraft(prev => {
      if (!prev.start_date || (prev.start_date && prev.end_date)) {
        return { ...prev, start_date: dateString, end_date: '' };
      }
      if (dateString < prev.start_date) {
        return {
          ...prev,
          start_date: dateString,
          end_date: prev.start_date,
        };
      }
      return { ...prev, end_date: dateString };
    });
  };

  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};
    if (!draft.start_date) {
      return marks;
    }
    if (!draft.end_date || draft.start_date === draft.end_date) {
      marks[draft.start_date] = {
        startingDay: true,
        endingDay: true,
        color: theme.primaryColour,
        textColor: '#FFFFFF',
      };
      return marks;
    }
    const range = enumerateDateRange(draft.start_date, draft.end_date);
    range.forEach((d, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === range.length - 1;
      marks[d] = {
        startingDay: isStart,
        endingDay: isEnd,
        color:
          isStart || isEnd
            ? theme.primaryColour
            : `${theme.primaryColour}2A`,
        textColor: isStart || isEnd ? '#FFFFFF' : theme.primaryTextColor,
      };
    });
    return marks;
  }, [draft.start_date, draft.end_date, theme.primaryColour, theme.primaryTextColor]);

  const q = search.trim().toLowerCase();

  const filteredTypes = useMemo(
    () =>
      WORKLOG_TYPE_CHOICES.filter(opt =>
        opt.title.toLowerCase().includes(q),
      ).sort((a, b) => a.key.localeCompare(b.key)),
    [q],
  );

  const filteredMembers = useMemo(() => {
    const list = workspaceMembers.filter(m => {
      const name = getMemberDisplayLabel(m.member).toLowerCase();
      return name.includes(q) || (m.member?.id === currentUserId && 'you'.includes(q));
    });
    return [...list].sort((a, b) => {
      const aMe = a.member?.id === currentUserId ? 1 : 0;
      const bMe = b.member?.id === currentUserId ? 1 : 0;
      if (aMe !== bMe) {
        return bMe - aMe;
      }
      return getMemberDisplayLabel(a.member).localeCompare(
        getMemberDisplayLabel(b.member),
      );
    });
  }, [workspaceMembers, q, currentUserId]);

  const filteredTeams = useMemo(
    () => teamspaces.filter(t => (t.name || '').toLowerCase().includes(q)),
    [teamspaces, q],
  );

  const filteredProjects = useMemo(
    () => projects.filter(p => (p.name || '').toLowerCase().includes(q)),
    [projects, q],
  );

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      snapPoints={['85%']}>
      {/* Category Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsRow}>
        {tabs.map(tab => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.75}
              onPress={() => {
                setActiveTab(tab.key);
                setSearch('');
              }}
              style={[
                styles.tabChip,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.borderSubtle01Color,
                  backgroundColor: active
                    ? theme.primaryBackgroundSelectedColour
                    : theme.secondaryBackgroundDefaultColor,
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight={active ? 'Semibold' : 'Medium'}
                color={active ? theme.primaryColour : theme.primaryTextColor}>
                {tab.count > 0 ? `${tab.label} (${tab.count})` : tab.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Search bar for non-date tabs */}
      {activeTab !== 'date' ? (
        <View
          style={[
            styles.searchBox,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <Search size={15} color={theme.tertiaryTextColor} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search..."
            placeholderTextColor={theme.placeholderTextColor}
            style={[styles.searchInput, { color: theme.primaryTextColor }]}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={15} color={theme.tertiaryTextColor} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Tab Body */}
      <View style={styles.listBody}>
        {activeTab === 'type' ? (
          filteredTypes.length === 0 ? (
            <CustomText
              variant="Small"
              color={theme.tertiaryTextColor}
              style={styles.emptyText}>
              No matches found
            </CustomText>
          ) : (
            filteredTypes.map(opt => {
              const Icon = opt.icon;
              const checked = draft.worklog_type.includes(opt.key);
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => toggleMulti('worklog_type', opt.key)}
                  style={[
                    styles.optionRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <View style={styles.optionLeft}>
                    <Icon size={16} color={opt.color} />
                    <CustomText variant="Small" weight="Medium">
                      {opt.title}
                    </CustomText>
                  </View>
                  {checked ? (
                    <Check size={17} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })
          )
        ) : null}

        {activeTab === 'members' ? (
          filteredMembers.length === 0 ? (
            <CustomText
              variant="Small"
              color={theme.tertiaryTextColor}
              style={styles.emptyText}>
              No matches found
            </CustomText>
          ) : (
            filteredMembers.map(m => {
              const memberId = String(m.member?.id || m.id || '');
              const label = getMemberDisplayLabel(m.member);
              const isMe = memberId === currentUserId;
              const checked = draft.user.includes(memberId);
              return (
                <TouchableOpacity
                  key={memberId}
                  onPress={() => toggleMulti('user', memberId)}
                  style={[
                    styles.optionRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <View style={styles.optionLeft}>
                    <MemberAvatar
                      avatar={m.member?.avatar_url || m.member?.avatar}
                      name={label}
                      size={26}
                      rounded
                    />
                    <CustomText variant="Small" weight="Medium">
                      {isMe ? 'You' : label}
                    </CustomText>
                  </View>
                  {checked ? (
                    <Check size={17} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })
          )
        ) : null}

        {activeTab === 'teams' ? (
          filteredTeams.length === 0 ? (
            <CustomText
              variant="Small"
              color={theme.tertiaryTextColor}
              style={styles.emptyText}>
              No teams found
            </CustomText>
          ) : (
            filteredTeams.map(team => {
              const checked = draft.teams.includes(team.id);
              return (
                <TouchableOpacity
                  key={team.id}
                  onPress={() => toggleMulti('teams', team.id)}
                  style={[
                    styles.optionRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <View style={styles.optionLeft}>
                    <Users size={16} color={theme.tertiaryTextColor} />
                    <CustomText variant="Small" weight="Medium">
                      {team.name}
                    </CustomText>
                  </View>
                  {checked ? (
                    <Check size={17} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })
          )
        ) : null}

        {activeTab === 'project' ? (
          filteredProjects.length === 0 ? (
            <CustomText
              variant="Small"
              color={theme.tertiaryTextColor}
              style={styles.emptyText}>
              No matches found
            </CustomText>
          ) : (
            filteredProjects.map(proj => {
              const checked = draft.project.includes(proj.id);
              return (
                <TouchableOpacity
                  key={proj.id}
                  onPress={() => toggleMulti('project', proj.id)}
                  style={[
                    styles.optionRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <View style={styles.optionLeft}>
                    <FolderKanban size={16} color={theme.primaryColour} />
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      numberOfLines={1}>
                      {proj.name}
                    </CustomText>
                  </View>
                  {checked ? (
                    <Check size={17} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })
          )
        ) : null}

        {activeTab === 'date' ? (
          <View>
            <View style={styles.dateSummaryRow}>
              <CustomText variant="XSmall" color={theme.secondaryTextColor}>
                {draft.start_date && draft.end_date
                  ? `${formatWorklogDate(draft.start_date)} – ${formatWorklogDate(draft.end_date)}`
                  : draft.start_date
                  ? `Start: ${formatWorklogDate(draft.start_date)} (select end date)`
                  : 'Select start and end dates'}
              </CustomText>
              {draft.start_date || draft.end_date ? (
                <TouchableOpacity
                  onPress={() =>
                    setDraft(prev => ({
                      ...prev,
                      start_date: '',
                      end_date: '',
                    }))
                  }>
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.textErrorColor}>
                    Clear dates
                  </CustomText>
                </TouchableOpacity>
              ) : null}
            </View>
            <Calendar
              markingType="period"
              markedDates={markedDates}
              onDayPress={day => handleDayPress(day.dateString)}
              theme={{
                backgroundColor: theme.primaryBackgroundDefaultColor,
                calendarBackground: theme.primaryBackgroundDefaultColor,
                textSectionTitleColor: theme.placeholderTextColor,
                dayTextColor: theme.primaryTextColor,
                todayTextColor: theme.primaryColour,
                monthTextColor: theme.primaryTextColor,
                arrowColor: theme.primaryColour,
              }}
            />
          </View>
        ) : null}
      </View>

      {/* Footer Actions */}
      <View style={styles.footerRow}>
        <CustomButton
          text="Clear All"
          filled={false}
          borderColor={theme.borderSubtle01Color}
          textColor={theme.primaryTextColor}
          onPress={() => {
            onReset();
            onClose();
          }}
          style={styles.footerBtn}
        />
        <CustomButton
          text="Apply Filters"
          onPress={() => {
            const finalized: WorklogFiltersState =
              draft.start_date && !draft.end_date
                ? { ...draft, end_date: draft.start_date }
                : draft;
            onApply(finalized);
            onClose();
          }}
          style={styles.footerBtn}
        />
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  tabChip: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  listBody: {
    minHeight: 200,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 28,
  },
  dateSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  footerBtn: {
    flex: 1,
  },
});
