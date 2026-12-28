import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  CalendarFold,
  FolderKanban,
  Layers,
  MoreVertical,
  Timer,
} from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import type {
  WorklogDisplayProperties,
  WorklogItem,
} from '../../types/models';
import {
  extractWorklogDescriptionText,
  formatWorklogDate,
  formatWorklogDuration,
} from '../../utils/worklogHelper';
import { AnimatedScalePressable } from '../AnimatedListPrimitives';
import { MemberAvatar } from '../Avatar';
import { CustomText } from '../CustomText';
import { WorklogTypeBadge } from './WorklogTypeBadge';

interface WorklogCardProps {
  worklog: WorklogItem;
  displayProperties: WorklogDisplayProperties;
  resolvedUserName?: string;
  resolvedUserAvatar?: string | null;
  onPress: () => void;
  onMorePress: () => void;
}

export const WorklogCard: React.FC<WorklogCardProps> = ({
  worklog,
  displayProperties,
  resolvedUserName,
  resolvedUserAvatar,
  onPress,
  onMorePress,
}) => {
  const theme = useTheme();
  const titleText =
    worklog.title?.trim() ||
    extractWorklogDescriptionText(worklog.description) ||
    'Untitled worklog';
  const durationLabel = formatWorklogDuration(worklog.hours, worklog.minutes);
  const projectName = worklog.project_details?.name || worklog.project_name || '';
  const userName =
    resolvedUserName ||
    worklog.user?.display_name ||
    worklog.user_name ||
    'Member';
  const userAvatar =
    resolvedUserAvatar ?? worklog.user?.avatar_url ?? worklog.user?.avatar;

  const hasIssue = Boolean(worklog.issue_identifier || worklog.issue_name);
  const issueLabel = [worklog.issue_identifier, worklog.issue_name]
    .filter(Boolean)
    .join(' · ');

  return (
    <AnimatedScalePressable
      scaleTo={0.98}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      {/* Top Row: Type Badge / Duration + Actions */}
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          {displayProperties.worklog_type !== false ? (
            <WorklogTypeBadge type={worklog.worklog_type} compact />
          ) : null}
          {displayProperties.total_hours !== false ? (
            <View
              style={[
                styles.durationPill,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <Timer size={12} color={theme.primaryColour} />
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={theme.primaryTextColor}>
                {durationLabel}
              </CustomText>
            </View>
          ) : null}
        </View>
        <AnimatedScalePressable
          scaleTo={0.86}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={e => {
            e.stopPropagation?.();
            onMorePress();
          }}
          accessibilityRole="button"
          accessibilityLabel="Worklog actions"
          style={styles.moreBtn}>
          <MoreVertical size={17} color={theme.tertiaryTextColor} />
        </AnimatedScalePressable>
      </View>

      {/* Description / Title */}
      <CustomText
        variant="Small"
        weight="Medium"
        numberOfLines={2}
        color={theme.primaryTextColor}
        style={styles.title}>
        {titleText}
      </CustomText>

      {/* Project / Issue meta */}
      {(displayProperties.project !== false && projectName) ||
      (displayProperties.issue !== false && hasIssue) ? (
        <View style={styles.metaRow}>
          {displayProperties.project !== false && projectName ? (
            <View
              style={[
                styles.metaChip,
                { backgroundColor: theme.secondaryBackgroundDefaultColor },
              ]}>
              <FolderKanban size={12} color={theme.tertiaryTextColor} />
              <CustomText
                variant="XSmall"
                numberOfLines={1}
                color={theme.secondaryTextColor}
                style={styles.chipText}>
                {projectName}
              </CustomText>
            </View>
          ) : null}
          {displayProperties.issue !== false && hasIssue ? (
            <View
              style={[
                styles.metaChip,
                { backgroundColor: theme.secondaryBackgroundDefaultColor },
              ]}>
              <Layers size={12} color={theme.tertiaryTextColor} />
              <CustomText
                variant="XSmall"
                numberOfLines={1}
                color={theme.secondaryTextColor}
                style={styles.chipText}>
                {issueLabel}
              </CustomText>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Bottom Row: User + Log Date */}
      {displayProperties.user !== false ||
      displayProperties.date !== false ? (
        <View
          style={[
            styles.bottomRow,
            { borderTopColor: theme.borderSubtle01Color },
          ]}>
          {displayProperties.user !== false ? (
            <View style={styles.userWrap}>
              <MemberAvatar
                avatar={userAvatar}
                name={userName}
                size={20}
                rounded
              />
              <CustomText
                variant="XSmall"
                weight="Medium"
                numberOfLines={1}
                color={theme.secondaryTextColor}
                style={styles.userName}>
                {userName}
              </CustomText>
            </View>
          ) : (
            <View />
          )}

          {displayProperties.date !== false ? (
            <View style={styles.dateWrap}>
              <CalendarFold size={12} color={theme.tertiaryTextColor} />
              <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
                {formatWorklogDate(worklog.date)}
              </CustomText>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Optional Created / Updated dates */}
      {(displayProperties.created_at && worklog.created_at) ||
      (displayProperties.updated_at && worklog.updated_at) ? (
        <View style={styles.auditRow}>
          {displayProperties.created_at && worklog.created_at ? (
            <CustomText
              variant="XSmall"
              fontSize={10}
              color={theme.tertiaryTextColor}>
              {`Created ${formatWorklogDate(worklog.created_at)}`}
            </CustomText>
          ) : null}
          {displayProperties.updated_at && worklog.updated_at ? (
            <CustomText
              variant="XSmall"
              fontSize={10}
              color={theme.tertiaryTextColor}>
              {`Updated ${formatWorklogDate(worklog.updated_at)}`}
            </CustomText>
          ) : null}
        </View>
      ) : null}
    </AnimatedScalePressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  moreBtn: {
    padding: 2,
  },
  title: {
    lineHeight: 20,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  chipText: {
    flexShrink: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  userWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  userName: {
    flexShrink: 1,
  },
  dateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
});
