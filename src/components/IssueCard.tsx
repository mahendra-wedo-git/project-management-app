import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Calendar, GitBranch, Link2, Paperclip, Users } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { ProjectView } from '../types/enums';
import type { DisplayProperties, IssueItem } from '../types/models';
import { formatMonthDay } from '../utils/timeManager';
import { AnimatedScalePressable } from './AnimatedListPrimitives';
import { MemberAvatarStack } from './Avatar';
import { CustomText } from './CustomText';
import { PriorityBadge, StateGroupIcon } from './StateAndPriorityIcons';

interface IssueCardProps {
  issue: IssueItem;
  displayProperties: DisplayProperties;
  mode?: ProjectView;
  hideStateIcon?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

export const IssueCard: React.FC<IssueCardProps> = ({
  issue,
  displayProperties,
  mode = ProjectView.list,
  hideStateIcon = false,
  onPress,
  onLongPress,
}) => {
  const theme = useTheme();
  const identifier = issue.project_detail?.identifier
    ? `${issue.project_detail.identifier}-${issue.sequence_id}`
    : `#${issue.sequence_id ?? ''}`;

  const assignees = issue.assignee_details ?? [];
  const labels = issue.label_details ?? [];

  if (mode === ProjectView.list) {
    const hasExtraChips =
      (displayProperties.dueDate && Boolean(issue.target_date)) ||
      (displayProperties.label && labels.length > 0);

    return (
      <AnimatedScalePressable
        scaleTo={0.985}
        onPress={onPress}
        onLongPress={onLongPress}
        style={[
          styles.listRow,
          {
            backgroundColor: theme.primaryBackgroundDefaultColor,
            borderBottomColor: theme.borderSubtle01Color,
          },
        ]}>
        <View style={styles.listTop}>
          {displayProperties.priority ? (
            <View style={styles.priorityWrap}>
              <PriorityBadge priority={issue.priority} size={28} />
            </View>
          ) : null}

          {displayProperties.state && !hideStateIcon ? (
            <View style={styles.stateWrap}>
              <StateGroupIcon
                group={issue.state_detail?.group}
                color={issue.state_detail?.color}
                size={16}
              />
            </View>
          ) : null}

          {displayProperties.id ? (
            <CustomText
              variant="Small"
              color={theme.placeholderTextColor}
              numberOfLines={1}
              style={styles.idText}>
              {identifier}
            </CustomText>
          ) : null}

          <CustomText
            variant="Small"
            weight="Regular"
            numberOfLines={1}
            color={theme.primaryTextColor}
            style={styles.listTitle}>
            {String(issue.name || '').trim()}
          </CustomText>

          {displayProperties.assignee ? (
            <View style={styles.listAssigneeWrap}>
              {assignees.length > 0 ? (
                <MemberAvatarStack
                  members={assignees}
                  size={26}
                  maxVisible={2}
                />
              ) : (
                <View
                  style={[
                    styles.listAssigneeEmpty,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <Users size={15} color={theme.tertiaryTextColor} />
                </View>
              )}
            </View>
          ) : null}
        </View>

        {hasExtraChips ? (
          <View style={styles.listExtraRow}>
            {displayProperties.dueDate && issue.target_date ? (
              <View
                style={[
                  styles.chip,
                  { borderColor: theme.borderSubtle01Color },
                ]}>
                <Calendar size={12} color={theme.textErrorColor} />
                <CustomText
                  variant="XSmall"
                  color={theme.tertiaryTextColor}
                  style={styles.chipText}>
                  {formatMonthDay(issue.target_date)}
                </CustomText>
              </View>
            ) : null}
            {displayProperties.label && labels.length > 0 ? (
              <View
                style={[
                  styles.chip,
                  { borderColor: theme.borderSubtle01Color },
                ]}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: labels[0].color || theme.primaryColour },
                  ]}
                />
                <CustomText
                  variant="XSmall"
                  color={theme.tertiaryTextColor}
                  numberOfLines={1}>
                  {labels.length > 1
                    ? `${labels.length} Labels`
                    : labels[0].name}
                </CustomText>
              </View>
            ) : null}
          </View>
        ) : null}
      </AnimatedScalePressable>
    );
  }

  return (
    <AnimatedScalePressable
      scaleTo={0.975}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.kanbanCard,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      {displayProperties.id ? (
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.placeholderTextColor}
          style={styles.kanbanId}>
          {identifier}
        </CustomText>
      ) : null}

      <CustomText
        variant="Medium"
        weight="Medium"
        numberOfLines={2}
        color={theme.primaryTextColor}
        style={styles.kanbanTitle}>
        {issue.name}
      </CustomText>

      <View style={styles.tagsRow}>
        {displayProperties.priority ? (
          <PriorityBadge priority={issue.priority} size={28} />
        ) : null}

        {displayProperties.assignee ? (
          assignees.length > 0 ? (
            <MemberAvatarStack members={assignees} size={26} />
          ) : (
            <View
              style={[
                styles.iconBox,
                { borderColor: theme.borderSubtle01Color },
              ]}>
              <Users size={15} color={theme.tertiaryTextColor} />
            </View>
          )
        ) : null}

        {displayProperties.state ? (
          <View
            style={[
              styles.chip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <StateGroupIcon
              group={issue.state_detail?.group}
              color={issue.state_detail?.color}
              size={14}
            />
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              style={styles.chipText}>
              {issue.state_detail?.name ?? 'Backlog'}
            </CustomText>
          </View>
        ) : null}

        {displayProperties.label && labels.length > 0 ? (
          <View
            style={[
              styles.chip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <View
              style={[
                styles.dot,
                { backgroundColor: labels[0].color || theme.primaryColour },
              ]}
            />
            <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
              {labels.length > 1 ? `${labels.length} Labels` : labels[0].name}
            </CustomText>
          </View>
        ) : null}

        {displayProperties.dueDate && issue.target_date ? (
          <View
            style={[
              styles.chip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <Calendar size={12} color={theme.textErrorColor} />
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              style={styles.chipText}>
              {formatMonthDay(issue.target_date)}
            </CustomText>
          </View>
        ) : null}

        {displayProperties.subIsseCount && (issue.sub_issues_count ?? 0) > 0 ? (
          <View
            style={[
              styles.chip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <GitBranch size={12} color={theme.tertiaryTextColor} />
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              style={styles.chipText}>
              {issue.sub_issues_count}
            </CustomText>
          </View>
        ) : null}

        {displayProperties.attachmentCount && (issue.attachment_count ?? 0) > 0 ? (
          <View
            style={[
              styles.chip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <Paperclip size={12} color={theme.tertiaryTextColor} />
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              style={styles.chipText}>
              {issue.attachment_count}
            </CustomText>
          </View>
        ) : null}

        {displayProperties.linkCount && (issue.link_count ?? 0) > 0 ? (
          <View
            style={[
              styles.chip,
              { borderColor: theme.borderSubtle01Color },
            ]}>
            <Link2 size={12} color={theme.tertiaryTextColor} />
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              style={styles.chipText}>
              {issue.link_count}
            </CustomText>
          </View>
        ) : null}
      </View>
    </AnimatedScalePressable>
  );
};

const styles = StyleSheet.create({
  listRow: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  listTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priorityWrap: {
    marginRight: 10,
  },
  stateWrap: {
    marginRight: 10,
  },
  idText: {
    width: 72,
    marginRight: 6,
  },
  listTitle: {
    flex: 1,
    paddingRight: 8,
  },
  listAssigneeWrap: {
    marginLeft: 6,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  listAssigneeEmpty: {
    height: 26,
    paddingHorizontal: 7,
    borderWidth: 1,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listExtraRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  kanbanCard: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 2,
  },
  kanbanId: {
    marginBottom: 6,
  },
  kanbanTitle: {
    marginBottom: 10,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 4,
    height: 28,
  },
  chipText: {
    marginLeft: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 5,
  },
  iconBox: {
    height: 28,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
