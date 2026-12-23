import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Plus } from 'lucide-react-native';
import { CustomText } from '../../components/CustomText';
import { IssueCard } from '../../components/IssueCard';
import { StateGroupIcon } from '../../components/StateAndPriorityIcons';
import { useAppSelector, useTheme } from '../../store/hooks';
import { GroupBY, ProjectView } from '../../types/enums';
import type { DisplayProperties, IssueItem } from '../../types/models';

interface ListIssuesViewProps {
  groupedIssues: Record<string, IssueItem[]>;
  groupOrdering: string[];
  groupBy: GroupBY;
  displayProperties: DisplayProperties;
  onIssuePress: (issue: IssueItem) => void;
  onQuickCreatePress?: (groupKey: string) => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  onScrollActivity?: () => void;
}

export const ListIssuesView: React.FC<ListIssuesViewProps> = ({
  groupedIssues,
  groupOrdering,
  groupBy,
  displayProperties,
  onIssuePress,
  onQuickCreatePress,
  refreshing = false,
  onRefresh,
  onScrollActivity,
}) => {
  const theme = useTheme();
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const labels = useAppSelector(s => s.projects.labels);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);
  const projects = useAppSelector(s => s.projects.projects);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const resolveGroupTitle = (key: string): string => {
    if (groupBy === GroupBY.state && statesMap[key]) {
      return statesMap[key].name;
    }
    if (groupBy === GroupBY.labels) {
      const lbl = labels.find(l => l.id === key);
      if (lbl) return lbl.name;
    }
    if (groupBy === GroupBY.assignees || groupBy === GroupBY.createdBY) {
      const m = projectMembers.find(pm => pm.member.id === key);
      if (m) return m.member.display_name || m.member.email;
    }
    if (groupBy === GroupBY.project) {
      const p = projects.find(pr => pr.id === key);
      if (p) return p.name;
    }
    return key.charAt(0).toUpperCase() + key.slice(1);
  };

  return (
    <ScrollView
      nestedScrollEnabled
      scrollEventThrottle={16}
      onScrollBeginDrag={onScrollActivity}
      onMomentumScrollBegin={onScrollActivity}
      onScroll={onScrollActivity}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primaryColour}
          />
        ) : undefined
      }>
      {groupOrdering.map(key => {
        const items = groupedIssues[key] ?? [];
        const isCollapsed = Boolean(collapsed[key]);
        const stateObj = groupBy === GroupBY.state ? statesMap[key] : undefined;

        return (
          <View key={key} style={styles.section}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() =>
                setCollapsed(prev => ({ ...prev, [key]: !prev[key] }))
              }
              style={[
                styles.sectionHeader,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <View style={styles.leftRow}>
                {stateObj ? (
                  <View style={styles.stateIconWrap}>
                    <StateGroupIcon
                      group={stateObj.group}
                      color={stateObj.color}
                      size={20}
                    />
                  </View>
                ) : null}
                <CustomText
                  variant="Medium"
                  weight="Semibold"
                  numberOfLines={1}
                  style={styles.groupTitle}>
                  {resolveGroupTitle(key)}
                </CustomText>
                <View
                  style={[
                    styles.countPill,
                    { backgroundColor: theme.tertiaryBackgroundDefaultColor },
                  ]}>
                  <CustomText variant="XSmall" weight="Medium">
                    {String(items.length)}
                  </CustomText>
                </View>
              </View>
              {onQuickCreatePress ? (
                <TouchableOpacity
                  onPress={() => onQuickCreatePress(key)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Plus size={20} color={theme.tertiaryTextColor} />
                </TouchableOpacity>
              ) : null}
            </TouchableOpacity>

            {!isCollapsed
              ? items.map((issue, idx) => (
                <IssueCard
                  key={`${key}-${issue.id}-${idx}`}
                  issue={issue}
                  displayProperties={displayProperties}
                  mode={ProjectView.list}
                  hideStateIcon={groupBy === GroupBY.state}
                  onPress={() => onIssuePress(issue)}
                />
              ))
              : null}
          </View>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 16,
  },
  section: {
    marginBottom: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  stateIconWrap: {
    marginRight: 10,
  },
  groupTitle: {
    flexShrink: 1,
  },
  countPill: {
    marginLeft: 12,
    minWidth: 28,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
