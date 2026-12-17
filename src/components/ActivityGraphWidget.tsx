import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '../store/hooks';
import { SHORT_MONTH_LIST } from '../utils/timeManager';
import { CustomText } from './CustomText';

interface ActivityGraphWidgetProps {
  activityData?: Record<string, number> | Array<Record<string, any>>;
}

const DEFAULT_DAYS = ['Sun', 'Tue', 'Thu', 'Sat'];

export const ActivityGraphWidget: React.FC<ActivityGraphWidgetProps> = ({
  activityData,
}) => {
  const theme = useTheme();

  const activityRangeColors = [
    theme.tertiaryBackgroundDefaultColor,
    `${theme.primaryColour.replace(', 1)', ', 0.2)')}`,
    `${theme.primaryColour.replace(', 1)', ', 0.4)')}`,
    `${theme.primaryColour.replace(', 1)', ', 0.8)')}`,
    theme.primaryColour,
  ];

  const { weeks, monthLabels } = useMemo(() => {
    const countsByDate: Record<string, number> = {};
    if (Array.isArray(activityData)) {
      activityData.forEach(item => {
        const d = item?.created_date ?? item?.date;
        const c = Number(item?.count ?? item?.activity_count ?? 1);
        if (d) countsByDate[String(d).slice(0, 10)] = c;
      });
    } else if (activityData && typeof activityData === 'object') {
      Object.entries(activityData).forEach(([k, v]) => {
        countsByDate[String(k).slice(0, 10)] = Number(v ?? 0);
      });
    }

    const today = new Date();
    const start = new Date(today);
    start.setMonth(start.getMonth() - 5);
    start.setDate(1);
    while (start.getDay() !== 0) {
      start.setDate(start.getDate() - 1);
    }

    const builtWeeks: Array<Array<{ key: string; count: number; future: boolean }>> =
      [];
    const months: Array<{ label: string; weekIndex: number }> = [];
    let lastMonth = -1;
    const cursor = new Date(start);

    while (cursor <= today || builtWeeks.length < 22) {
      const week: Array<{ key: string; count: number; future: boolean }> = [];
      for (let d = 0; d < 7; d += 1) {
        const iso = cursor.toISOString().slice(0, 10);
        if (cursor.getMonth() !== lastMonth && d === 0 && cursor <= today) {
          months.push({
            label: SHORT_MONTH_LIST[cursor.getMonth()],
            weekIndex: builtWeeks.length,
          });
          lastMonth = cursor.getMonth();
        }
        week.push({
          key: iso,
          count: countsByDate[iso] ?? 0,
          future: cursor > today,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      builtWeeks.push(week);
      if (builtWeeks.length >= 26) break;
    }

    return { weeks: builtWeeks, monthLabels: months };
  }, [activityData]);

  const getCellColor = (count: number) => {
    if (count <= 0) return activityRangeColors[0];
    if (count <= 2) return activityRangeColors[1];
    if (count <= 5) return activityRangeColors[2];
    if (count <= 9) return activityRangeColors[3];
    return activityRangeColors[4];
  };

  return (
    <View style={styles.wrapper}>
      <CustomText
        variant="Medium"
        weight="Medium"
        color={theme.primaryTextColor}
        style={styles.heading}>
        Activity Graph
      </CustomText>
      <View
        style={[
          styles.card,
          { borderColor: theme.borderSubtle01Color },
        ]}>
        <View style={styles.gridArea}>
          <View style={styles.dayLabels}>
            {DEFAULT_DAYS.map(d => (
              <CustomText
                key={d}
                variant="XSmall"
                color={theme.placeholderTextColor}>
                {d}
              </CustomText>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={styles.monthRow}>
                {weeks.map((_, wIdx) => {
                  const m = monthLabels.find(x => x.weekIndex === wIdx);
                  return (
                    <View key={wIdx} style={styles.monthCell}>
                      {m ? (
                        <CustomText
                          variant="XSmall"
                          color={theme.placeholderTextColor}>
                          {m.label}
                        </CustomText>
                      ) : null}
                    </View>
                  );
                })}
              </View>
              <View style={styles.weeksRow}>
                {weeks.map((week, wIdx) => (
                  <View key={wIdx} style={styles.weekCol}>
                    {week.map(cell => (
                      <View
                        key={cell.key}
                        style={[
                          styles.cell,
                          {
                            backgroundColor: cell.future
                              ? 'transparent'
                              : getCellColor(cell.count),
                          },
                        ]}
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>

        <View style={styles.legendRow}>
          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            Less
          </CustomText>
          <View style={styles.legendSwatches}>
            {activityRangeColors.map((c, idx) => (
              <View
                key={idx}
                style={[styles.legendCell, { backgroundColor: c }]}
              />
            ))}
          </View>
          <CustomText variant="XSmall" color={theme.placeholderTextColor}>
            More
          </CustomText>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 4,
  },
  heading: {
    marginBottom: 10,
  },
  card: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 16,
  },
  gridArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  dayLabels: {
    height: 118,
    justifyContent: 'space-between',
    marginRight: 10,
    paddingBottom: 2,
  },
  monthRow: {
    flexDirection: 'row',
    height: 20,
    marginBottom: 6,
  },
  monthCell: {
    width: 19,
  },
  weeksRow: {
    flexDirection: 'row',
    gap: 5,
  },
  weekCol: {
    gap: 5,
  },
  cell: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  legendSwatches: {
    flexDirection: 'row',
    gap: 4,
    marginHorizontal: 8,
  },
  legendCell: {
    width: 13,
    height: 11,
    borderRadius: 2,
  },
});
