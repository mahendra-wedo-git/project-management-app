import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ChevronRight,
  FolderKanban,
  Star,
  Timer,
} from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth, Shadows } from '../theme/tokens';
import { formatWorklogDuration } from '../utils/worklogHelper';
import { AnimatedScalePressable } from './AnimatedListPrimitives';
import { CustomText } from './CustomText';
import { ShimmerBox } from './ShimmerLoader';

export interface WorklogSummarySnapshot {
  loading: boolean;
  totalCount: number | null;
  totalMinutes: number | null;
  failed: boolean;
}

/**
 * Safely applies an alpha value to either `#hex` or `rgb/rgba(...)` theme colors
 * so Light, Dark, High-Contrast, and Custom themes stay completely in sync.
 */
function withAlpha(color: string, alpha: number): string {
  const trimmed = String(color || '').trim();
  const rgbaMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgbaMatch) {
    return `rgba(${rgbaMatch[1]}, ${rgbaMatch[2]}, ${rgbaMatch[3]}, ${alpha})`;
  }
  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map(c => c + c)
        .join('');
    }
    if (hex.length === 8) {
      hex = hex.slice(2);
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return trimmed;
}

function formatTotalHoursCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h >= 100) {
    return `${h.toLocaleString()}h`;
  }
  return formatWorklogDuration(h, m, '0m');
}

interface DashboardProjectsPanelProps {
  projectsCount: number;
  favoriteProjectsCount: number;
  loading: boolean;
  onPress: () => void;
}

export const DashboardProjectsPanel: React.FC<DashboardProjectsPanelProps> = ({
  projectsCount,
  favoriteProjectsCount,
  loading,
  onPress,
}) => {
  const theme = useTheme();
  const primaryBorderTint = withAlpha(
    theme.primaryColour,
    theme.isDark ? 0.35 : 0.18,
  );

  return (
    <AnimatedScalePressable
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel="Projects"
      accessibilityHint="Opens all workspace projects"
      onPress={onPress}
      style={[
        styles.card,
        Shadows.xs,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.iconTileSoft,
            {
              backgroundColor: theme.primaryAccentBgColor,
              borderColor: primaryBorderTint,
            },
          ]}>
          <FolderKanban size={19} color={theme.primaryColour} />
        </View>

        <View style={styles.headerTextWrap}>
          <CustomText
            variant="Medium"
            weight="Bold"
            color={theme.primaryTextColor}
            numberOfLines={1}>
            Projects
          </CustomText>

          {loading ? (
            <ShimmerBox
              height={11}
              width={118}
              borderRadius={4}
              style={styles.mt4}
            />
          ) : projectsCount === 0 ? (
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              numberOfLines={1}>
              Tickets, cycles & modules
            </CustomText>
          ) : (
            <View style={styles.subtitleRow}>
              <CustomText
                variant="XSmall"
                color={theme.tertiaryTextColor}
                style={styles.tabularNums}>
                {`${projectsCount.toLocaleString()} active`}
              </CustomText>
              {favoriteProjectsCount > 0 ? (
                <>
                  <View
                    style={[
                      styles.metaDot,
                      { backgroundColor: theme.borderStrong01Color },
                    ]}
                  />
                  <Star
                    size={10}
                    color={theme.textWarningColor}
                    fill={theme.textWarningColor}
                  />
                  <CustomText
                    variant="XSmall"
                    color={theme.tertiaryTextColor}
                    style={styles.tabularNums}>
                    {`${favoriteProjectsCount} starred`}
                  </CustomText>
                </>
              ) : null}
            </View>
          )}
        </View>

        <View
          style={[
            styles.chevronBtn,
            { backgroundColor: theme.secondaryBackgroundDefaultColor },
          ]}>
          <ChevronRight size={15} color={theme.secondaryTextColor} />
        </View>
      </View>
    </AnimatedScalePressable>
  );
};

interface DashboardWorklogsPanelProps {
  summary: WorklogSummarySnapshot;
  onPress: () => void;
}

export const DashboardWorklogsPanel: React.FC<DashboardWorklogsPanelProps> = ({
  summary,
  onPress,
}) => {
  const theme = useTheme();
  const totalMinutes = summary.totalMinutes ?? 0;
  const totalEntries = summary.totalCount ?? 0;

  const compactDuration = useMemo(
    () => formatTotalHoursCompact(totalMinutes),
    [totalMinutes],
  );

  const hasStats =
    !summary.failed &&
    (summary.totalCount !== null || summary.totalMinutes !== null);

  const primaryBorderTint = withAlpha(
    theme.primaryColour,
    theme.isDark ? 0.35 : 0.18,
  );

  return (
    <AnimatedScalePressable
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel="Worklogs"
      accessibilityHint="Opens workspace worklogs and time entries"
      onPress={onPress}
      style={[
        styles.card,
        Shadows.xs,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      <View style={styles.cardHeader}>
        <View
          style={[
            styles.iconTileSoft,
            {
              backgroundColor: theme.primaryAccentBgColor,
              borderColor: primaryBorderTint,
            },
          ]}>
          <Timer size={19} color={theme.primaryColour} />
        </View>

        <View style={styles.headerTextWrap}>
          <CustomText
            variant="Medium"
            weight="Bold"
            color={theme.primaryTextColor}
            numberOfLines={1}>
            Worklogs
          </CustomText>

          {summary.loading ? (
            <ShimmerBox
              height={11}
              width={132}
              borderRadius={4}
              style={styles.mt4}
            />
          ) : hasStats ? (
            <View style={styles.subtitleRow}>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={theme.tertiaryTextColor}
                style={styles.tabularNums}>
                {`${compactDuration} logged`}
              </CustomText>
              <View
                style={[
                  styles.metaDot,
                  { backgroundColor: theme.borderStrong01Color },
                ]}
              />
              <CustomText
                variant="XSmall"
                color={theme.tertiaryTextColor}
                style={styles.tabularNums}>
                {`${totalEntries.toLocaleString()} ${totalEntries === 1 ? 'entry' : 'entries'}`}
              </CustomText>
            </View>
          ) : (
            <CustomText
              variant="XSmall"
              color={theme.tertiaryTextColor}
              numberOfLines={1}>
              Time entries & activity
            </CustomText>
          )}
        </View>

        <View
          style={[
            styles.chevronBtn,
            { backgroundColor: theme.secondaryBackgroundDefaultColor },
          ]}>
          <ChevronRight size={15} color={theme.secondaryTextColor} />
        </View>
      </View>
    </AnimatedScalePressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: BorderWidth.hairline,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  iconTileSoft: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: BorderWidth.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  chevronBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  mt4: {
    marginTop: 4,
  },
});
