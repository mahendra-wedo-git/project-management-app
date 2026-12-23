import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CustomText } from '../../components/CustomText';
import { MemberAvatarStack } from '../../components/Avatar';
import {
  PriorityBadge,
  StateGroupIcon,
} from '../../components/StateAndPriorityIcons';
import { useTheme } from '../../store/hooks';
import type { DisplayProperties, IssueItem } from '../../types/models';
import { formatShortDate } from '../../utils/timeManager';

interface SpreadsheetIssuesViewProps {
  issues: IssueItem[];
  displayProperties: DisplayProperties;
  onIssuePress: (issue: IssueItem) => void;
  onScrollActivity?: () => void;
}

export const SpreadsheetIssuesView: React.FC<SpreadsheetIssuesViewProps> = ({
  issues,
  displayProperties,
  onIssuePress,
  onScrollActivity,
}) => {
  const theme = useTheme();

  const renderCell = (
    content: React.ReactNode,
    width: number,
    isHeader = false,
  ) => (
    <View
      style={[
        styles.cell,
        {
          width,
          borderRightColor: theme.borderSubtle01Color,
          backgroundColor: isHeader
            ? theme.secondaryBackgroundDefaultColor
            : theme.primaryBackgroundDefaultColor,
        },
      ]}>
      {content}
    </View>
  );

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      scrollEventThrottle={16}
      onScrollBeginDrag={onScrollActivity}
      onMomentumScrollBegin={onScrollActivity}
      onScroll={onScrollActivity}>
      <View>
        {/* Header */}
        <View
          style={[
            styles.row,
            { borderBottomColor: theme.borderSubtle01Color },
          ]}>
          {renderCell(
            <CustomText variant="Small" weight="Semibold">
              Issue
            </CustomText>,
            240,
            true,
          )}
          {displayProperties.state &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                State
              </CustomText>,
              150,
              true,
            )}
          {displayProperties.priority &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                Priority
              </CustomText>,
              110,
              true,
            )}
          {displayProperties.assignee &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                Assignees
              </CustomText>,
              140,
              true,
            )}
          {displayProperties.label &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                Labels
              </CustomText>,
              140,
              true,
            )}
          {displayProperties.startDate &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                Start Date
              </CustomText>,
              130,
              true,
            )}
          {displayProperties.dueDate &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                Due Date
              </CustomText>,
              130,
              true,
            )}
          {displayProperties.createdOn &&
            renderCell(
              <CustomText variant="Small" weight="Semibold">
                Created
              </CustomText>,
              130,
              true,
            )}
        </View>

        <ScrollView
          scrollEventThrottle={16}
          onScrollBeginDrag={onScrollActivity}
          onMomentumScrollBegin={onScrollActivity}
          onScroll={onScrollActivity}>
          {issues.map((issue, idx) => {
            const keyStr = issue.project_detail?.identifier
              ? `${issue.project_detail.identifier}-${issue.sequence_id}`
              : `#${issue.sequence_id}`;
            return (
              <TouchableOpacity
                key={`${issue.id}-${idx}`}
                onPress={() => onIssuePress(issue)}
                style={[
                  styles.row,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                {renderCell(
                  <View style={styles.titleCell}>
                    {displayProperties.id ? (
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}
                        style={styles.mr8}>
                        {keyStr}
                      </CustomText>
                    ) : null}
                    <CustomText
                      variant="Small"
                      numberOfLines={1}
                      style={styles.flex1}>
                      {issue.name}
                    </CustomText>
                  </View>,
                  240,
                )}
                {displayProperties.state &&
                  renderCell(
                    <View style={styles.inline}>
                      <StateGroupIcon
                        group={issue.state_detail?.group}
                        color={issue.state_detail?.color}
                        size={15}
                      />
                      <CustomText
                        variant="XSmall"
                        numberOfLines={1}
                        style={styles.ml6}>
                        {issue.state_detail?.name ?? 'Backlog'}
                      </CustomText>
                    </View>,
                    150,
                  )}
                {displayProperties.priority &&
                  renderCell(
                    <View style={styles.inline}>
                      <PriorityBadge priority={issue.priority} size={22} />
                      <CustomText variant="XSmall" style={styles.ml6}>
                        {issue.priority ?? 'none'}
                      </CustomText>
                    </View>,
                    110,
                  )}
                {displayProperties.assignee &&
                  renderCell(
                    <MemberAvatarStack
                      members={issue.assignee_details ?? []}
                      size={22}
                    />,
                    140,
                  )}
                {displayProperties.label &&
                  renderCell(
                    <CustomText variant="XSmall" numberOfLines={1}>
                      {(issue.label_details ?? []).map(l => l.name).join(', ') ||
                        '-'}
                    </CustomText>,
                    140,
                  )}
                {displayProperties.startDate &&
                  renderCell(
                    <CustomText variant="XSmall">
                      {formatShortDate(issue.start_date) || '-'}
                    </CustomText>,
                    130,
                  )}
                {displayProperties.dueDate &&
                  renderCell(
                    <CustomText variant="XSmall">
                      {formatShortDate(issue.target_date) || '-'}
                    </CustomText>,
                    130,
                  )}
                {displayProperties.createdOn &&
                  renderCell(
                    <CustomText variant="XSmall">
                      {formatShortDate(issue.created_at) || '-'}
                    </CustomText>,
                    130,
                  )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    height: 48,
  },
  cell: {
    height: '100%',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRightWidth: 1,
  },
  titleCell: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex1: { flex: 1 },
  mr8: { marginRight: 8 },
  ml6: { marginLeft: 6 },
});
