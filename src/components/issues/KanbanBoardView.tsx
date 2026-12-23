import React, { useState } from 'react';
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowRight, ChevronDown, ChevronRight, Plus } from 'lucide-react-native';
import { AppBottomSheet } from '../../components/AppBottomSheet';
import { CustomText } from '../../components/CustomText';
import { IssueCard } from '../../components/IssueCard';
import { StateGroupIcon } from '../../components/StateAndPriorityIcons';
import { useAppSelector, useTheme } from '../../store/hooks';
import { GroupBY, ProjectView } from '../../types/enums';
import type { DisplayProperties, IssueItem } from '../../types/models';

const SCREEN_W = Dimensions.get('window').width;
const COL_W = SCREEN_W > 500 ? 340 : Math.round(SCREEN_W * 0.8);

interface KanbanBoardViewProps {
  groupedIssues: Record<string, IssueItem[]>;
  groupOrdering: string[];
  groupBy: GroupBY;
  displayProperties: DisplayProperties;
  onIssuePress: (issue: IssueItem) => void;
  onMoveIssue?: (issue: IssueItem, toGroupKey: string) => void;
  onQuickCreatePress?: (groupKey: string) => void;
  onScrollActivity?: () => void;
}

export const KanbanBoardView: React.FC<KanbanBoardViewProps> = ({
  groupedIssues,
  groupOrdering,
  groupBy,
  displayProperties,
  onIssuePress,
  onMoveIssue,
  onQuickCreatePress,
  onScrollActivity,
}) => {
  const theme = useTheme();
  const statesMap = useAppSelector(s => s.projects.statesMap);
  const labels = useAppSelector(s => s.projects.labels);
  const projectMembers = useAppSelector(s => s.projects.projectMembers);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [movingIssue, setMovingIssue] = useState<{
    issue: IssueItem;
    fromGroup: string;
  } | null>(null);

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
    return key.charAt(0).toUpperCase() + key.slice(1);
  };

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScrollBeginDrag={onScrollActivity}
        onMomentumScrollBegin={onScrollActivity}
        onScroll={onScrollActivity}
        contentContainerStyle={styles.boardScroll}>
        {groupOrdering.map(key => {
          const items = groupedIssues[key] ?? [];
          const isCollapsed = Boolean(collapsed[key]);
          const stateObj = groupBy === GroupBY.state ? statesMap[key] : undefined;

          return (
            <View
              key={key}
              style={[
                styles.column,
                {
                  width: isCollapsed ? 52 : COL_W,
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <TouchableOpacity
                onPress={() =>
                  setCollapsed(prev => ({ ...prev, [key]: !prev[key] }))
                }
                style={styles.colHeader}>
                {isCollapsed ? (
                  <ChevronRight size={18} color={theme.primaryTextColor} />
                ) : (
                  <>
                    <View style={styles.colTitleRow}>
                      {stateObj ? (
                        <StateGroupIcon
                          group={stateObj.group}
                          color={stateObj.color}
                          size={16}
                        />
                      ) : null}
                      <CustomText
                        variant="Medium"
                        weight="Semibold"
                        numberOfLines={1}
                        style={styles.colTitle}>
                        {resolveGroupTitle(key)}
                      </CustomText>
                      <View
                        style={[
                          styles.countBadge,
                          {
                            backgroundColor:
                              theme.tertiaryBackgroundDefaultColor,
                          },
                        ]}>
                        <CustomText
                          variant="XSmall"
                          color={theme.placeholderTextColor}>
                          {String(items.length)}
                        </CustomText>
                      </View>
                    </View>
                    <View style={styles.headerActions}>
                      {onQuickCreatePress ? (
                        <TouchableOpacity
                          onPress={() => onQuickCreatePress(key)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Plus size={18} color={theme.placeholderTextColor} />
                        </TouchableOpacity>
                      ) : null}
                      <ChevronDown
                        size={16}
                        color={theme.placeholderTextColor}
                        style={styles.ml6}
                      />
                    </View>
                  </>
                )}
              </TouchableOpacity>

              {!isCollapsed ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  scrollEventThrottle={16}
                  onScrollBeginDrag={onScrollActivity}
                  onMomentumScrollBegin={onScrollActivity}
                  onScroll={onScrollActivity}
                  contentContainerStyle={styles.cardsScroll}>
                  {items.map((issue, idx) => (
                    <IssueCard
                      key={`${key}-${issue.id}-${idx}`}
                      issue={issue}
                      displayProperties={displayProperties}
                      mode={ProjectView.kanban}
                      onPress={() => onIssuePress(issue)}
                      onLongPress={
                        onMoveIssue
                          ? () => setMovingIssue({ issue, fromGroup: key })
                          : undefined
                      }
                    />
                  ))}
                </ScrollView>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <AppBottomSheet
        visible={movingIssue !== null}
        onClose={() => setMovingIssue(null)}
        title="Move Issue To"
        snapPoints={['50%']}>
        {groupOrdering.map(targetKey => {
          const isCurrent = movingIssue?.fromGroup === targetKey;
          return (
            <TouchableOpacity
              key={targetKey}
              disabled={isCurrent}
              onPress={() => {
                if (movingIssue && onMoveIssue) {
                  onMoveIssue(movingIssue.issue, targetKey);
                }
                setMovingIssue(null);
              }}
              style={[
                styles.moveRow,
                { borderBottomColor: theme.borderDisabledColor },
              ]}>
              <CustomText
                variant="Medium"
                color={
                  isCurrent ? theme.placeholderTextColor : theme.primaryTextColor
                }>
                {resolveGroupTitle(targetKey)}
              </CustomText>
              {!isCurrent ? (
                <ArrowRight size={16} color={theme.primaryColour} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  boardScroll: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  column: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingTop: 10,
    maxHeight: '100%',
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  colTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  colTitle: {
    flexShrink: 1,
  },
  countBadge: {
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ml6: { marginLeft: 6 },
  cardsScroll: {
    paddingBottom: 24,
  },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    borderBottomWidth: 1,
  },
});
