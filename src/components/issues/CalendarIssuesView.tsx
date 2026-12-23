import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { CustomText } from '../../components/CustomText';
import { IssueCard } from '../../components/IssueCard';
import { useTheme } from '../../store/hooks';
import { ProjectView } from '../../types/enums';
import type { DisplayProperties, IssueItem } from '../../types/models';
import { toIsoDateOnly } from '../../utils/timeManager';

interface CalendarIssuesViewProps {
  issues: IssueItem[];
  displayProperties: DisplayProperties;
  onIssuePress: (issue: IssueItem) => void;
  onScrollActivity?: () => void;
}

export const CalendarIssuesView: React.FC<CalendarIssuesViewProps> = ({
  issues,
  displayProperties,
  onIssuePress,
  onScrollActivity,
}) => {
  const theme = useTheme();
  const [selectedDate, setSelectedDate] = useState(toIsoDateOnly(new Date()));

  const { markedDates, issuesByDate } = useMemo(() => {
    const map: Record<string, IssueItem[]> = {};
    const marks: Record<string, any> = {};
    issues.forEach(issue => {
      const dateStr = (issue.target_date ?? issue.start_date ?? '').slice(0, 10);
      if (!dateStr) return;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(issue);
      marks[dateStr] = {
        marked: true,
        dotColor: theme.primaryColour,
      };
    });
    marks[selectedDate] = {
      ...(marks[selectedDate] ?? {}),
      selected: true,
      selectedColor: theme.primaryColour,
    };
    return { markedDates: marks, issuesByDate: map };
  }, [issues, selectedDate, theme.primaryColour]);

  const dayIssues = issuesByDate[selectedDate] ?? [];

  return (
    <View style={styles.root}>
      <Calendar
        current={selectedDate}
        onDayPress={day => setSelectedDate(day.dateString)}
        markedDates={markedDates}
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
      <View
        style={[
          styles.dayHeader,
          { borderTopColor: theme.borderSubtle01Color },
        ]}>
        <CustomText variant="Small" weight="Semibold">
          {`Issues on ${selectedDate} (${dayIssues.length})`}
        </CustomText>
      </View>
      <FlatList
        data={dayIssues}
        keyExtractor={item => item.id}
        scrollEventThrottle={16}
        onScrollBeginDrag={onScrollActivity}
        onMomentumScrollBegin={onScrollActivity}
        onScroll={onScrollActivity}
        renderItem={({ item }) => (
          <IssueCard
            issue={item}
            displayProperties={displayProperties}
            mode={ProjectView.list}
            onPress={() => onIssuePress(item)}
          />
        )}
        ListEmptyComponent={
          <TouchableOpacity style={styles.empty}>
            <CustomText variant="Small" color={theme.placeholderTextColor}>
              No issues scheduled for this date.
            </CustomText>
          </TouchableOpacity>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  dayHeader: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  empty: {
    padding: 24,
    alignItems: 'center',
  },
});
