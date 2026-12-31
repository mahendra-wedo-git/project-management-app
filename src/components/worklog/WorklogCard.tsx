import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  CalendarFold,
  Clock,
  FolderKanban,
  Layers,
  MoreHorizontal,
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

  const showProject = displayProperties.project !== false && Boolean(projectName);
  const showIssue = displayProperties.issue !== false && hasIssue;
  const showFooter =
    displayProperties.user !== false || displayProperties.date !== false;

  const cardSurface = theme.isDark
    ? theme.secondaryBackgroundDefaultColor
    : theme.primaryBackgroundDefaultColor;
  const cardBorder = theme.borderSubtle01Color;
  const chipBg = theme.isDark
    ? theme.tertiaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const dividerColor = theme.borderSubtle01Color;
  const durationBg = theme.secondaryBackgroundActiveColor;
  const durationBorder = theme.borderPrimaryColor;

  return (
    <AnimatedScalePressable
      scaleTo={0.985}
      onPress={onPress}
      style={[
        styles.card,
        theme.isDark ? styles.cardDark : styles.cardLight,
        {
          backgroundColor: cardSurface,
          borderColor: cardBorder,
        },
      ]}>
      {/* Top Row: Type Pill on left, Duration + Actions aligned cleanly on right */}
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          {displayProperties.worklog_type !== false ? (
            <WorklogTypeBadge type={worklog.worklog_type} compact />
          ) : null}
        </View>

        <View style={styles.topRight}>
          {displayProperties.total_hours !== false ? (
            <View
              style={[
                styles.durationPill,
                {
                  backgroundColor: durationBg,
                  borderColor: durationBorder,
                },
              ]}>
              <Clock size={11.5} strokeWidth={2.2} color={theme.primaryColour} />
              <CustomText
                variant="XSmall"
                fontSize={11.5}
                weight="Bold"
                overrideColor
                color={theme.primaryColour}
                style={styles.tabular}>
                {durationLabel}
              </CustomText>
            </View>
          ) : null}

          <AnimatedScalePressable
            scaleTo={0.86}
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            onPress={e => {
              e.stopPropagation?.();
              onMorePress();
            }}
            accessibilityRole="button"
            accessibilityLabel="Worklog actions"
            style={[styles.moreBtn, { backgroundColor: chipBg }]}>
            <MoreHorizontal size={15} color={theme.tertiaryTextColor} />
          </AnimatedScalePressable>
        </View>
      </View>

      {/* Description / Title */}
      <CustomText
        variant="Small"
        fontSize={14}
        weight="Medium"
        numberOfLines={2}
        color={theme.primaryTextColor}
        style={styles.title}>
        {titleText}
      </CustomText>

      {/* Project / Issue Context Chips */}
      {showProject || showIssue ? (
        <View style={styles.metaRow}>
          {showProject ? (
            <View style={[styles.metaChip, { backgroundColor: chipBg }]}>
              <FolderKanban
                size={11.5}
                strokeWidth={1.9}
                color={theme.tertiaryTextColor}
              />
              <CustomText
                variant="XSmall"
                fontSize={11.5}
                weight="Medium"
                numberOfLines={1}
                color={theme.secondaryTextColor}
                style={styles.chipText}>
                {projectName}
              </CustomText>
            </View>
          ) : null}
          {showIssue ? (
            <View style={[styles.metaChip, { backgroundColor: chipBg }]}>
              <Layers
                size={11.5}
                strokeWidth={1.9}
                color={theme.tertiaryTextColor}
              />
              <CustomText
                variant="XSmall"
                fontSize={11.5}
                weight="Medium"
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
      {showFooter ? (
        <View style={[styles.bottomRow, { borderTopColor: dividerColor }]}>
          {displayProperties.user !== false ? (
            <View style={styles.userWrap}>
              <MemberAvatar
                avatar={userAvatar}
                name={userName}
                size={22}
                rounded
              />
              <CustomText
                variant="XSmall"
                fontSize={12}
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
              <CalendarFold
                size={12}
                strokeWidth={1.9}
                color={theme.tertiaryTextColor}
              />
              <CustomText
                variant="XSmall"
                fontSize={11.5}
                weight="Medium"
                color={theme.secondaryTextColor}
                style={styles.tabular}>
                {formatWorklogDate(worklog.date)}
              </CustomText>
            </View>
          ) : null}
        </View>
      ) : null}
    </AnimatedScalePressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 12,
    marginBottom: 10,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  cardLight: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.045,
    shadowRadius: 8,
    elevation: 2,
  },
  cardDark: {
    shadowOpacity: 0,
    elevation: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
  },
  moreBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    lineHeight: 20,
    letterSpacing: -0.1,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 11,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  chipText: {
    flexShrink: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  userWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  userName: {
    flexShrink: 1,
  },
  dateWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
