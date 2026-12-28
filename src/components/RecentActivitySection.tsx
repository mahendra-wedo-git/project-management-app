import React from 'react';
import {
  Image,
  Linking,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { resolveAssetUrl } from '../api/endpoints';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth, Shadows } from '../theme/tokens';
import {
  AnimatedListItem,
  AnimatedScalePressable,
} from './AnimatedListPrimitives';
import { CustomText } from './CustomText';
import { ShimmerBox } from './ShimmerLoader';

export interface RecentActivityIssueNavParams {
  projectId: string;
  issueId: string;
  title: string;
}

interface RecentActivitySectionProps {
  activities: any[];
  loading: boolean;
  onPressIssue: (params: RecentActivityIssueNavParams) => void;
  containerStyle?: StyleProp<ViewStyle>;
  titleWeight?: 'Regular' | 'Medium' | 'Semibold' | 'Bold';
  cardBackgroundColor?: string;
  cardBorderRadius?: number;
  maxItems?: number;
}

export function formatActivityAgo(dateStr?: string | null): string {
  if (!dateStr) {
    return '';
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay > 0) {
    return `${diffDay} days ago`;
  }
  if (diffHr > 0) {
    return `${diffHr} hours ago`;
  }
  if (diffMin > 0) {
    return `${diffMin} minutes ago`;
  }
  return `${diffSec} seconds ago`;
}

/**
 * Shared Recent Activity section rendered on the Home tab and Profile Overview tab.
 */
export const RecentActivitySection: React.FC<RecentActivitySectionProps> = ({
  activities,
  loading,
  onPressIssue,
  containerStyle,
  titleWeight = 'Semibold',
  cardBackgroundColor,
  cardBorderRadius = BorderRadius.lg,
  maxItems = 20,
}) => {
  const theme = useTheme();
  const cardSurfaceStyle = {
    borderColor: theme.borderSubtle01Color,
    borderWidth: BorderWidth.hairline,
    borderRadius: cardBorderRadius,
    ...(cardBackgroundColor ? { backgroundColor: cardBackgroundColor } : null),
  };

  return (
    <View style={containerStyle}>
      <CustomText variant="Medium" weight={titleWeight} style={styles.title}>
        Recent Activity
      </CustomText>
      {loading ? (
        <View style={[styles.activityCard, cardSurfaceStyle]}>
          {Array.from({ length: 5 }).map((_, idx) => (
            <View key={`activity-skeleton-${idx}`} style={styles.activityItem}>
              <ShimmerBox height={20} width={20} borderRadius={10} />
              <View style={styles.activityTextCol}>
                <ShimmerBox height={13} width="86%" borderRadius={4} />
                <ShimmerBox
                  height={11}
                  width="34%"
                  borderRadius={4}
                  style={styles.activitySkeletonTime}
                />
              </View>
            </View>
          ))}
        </View>
      ) : activities.length === 0 ? (
        <View style={[styles.emptyActivityBox, cardSurfaceStyle]}>
          <CustomText variant="Small" color={theme.placeholderTextColor}>
            No recent activity yet
          </CustomText>
        </View>
      ) : (
        <View style={[styles.activityCard, Shadows.raised100, cardSurfaceStyle]}>
          {activities.slice(0, maxItems).map((act: any, idx: number) => {
            const actorName = String(
              act.actor_detail?.display_name ||
                act.actor_detail?.first_name ||
                'Member',
            );
            const actorAvatar = resolveAssetUrl(
              act.actor_detail?.avatar || act.actor_detail?.avatar_url,
            );
            const projIdent = act.project_detail?.identifier;
            const seqId = act.issue_detail?.sequence_id;
            const issueRef =
              projIdent && seqId != null ? `${projIdent}-${seqId}` : '';
            const summary =
              act.field === 'description'
                ? `${actorName} ${act.verb || 'updated'} the description${issueRef ? ` for ${issueRef}` : ''}`
                : `${actorName} ${act.comment || act.verb || 'updated'}${issueRef ? ` for ${issueRef}` : ''}`;

            return (
              <AnimatedListItem
                key={act.id || String(idx)}
                index={idx}
                staggerMs={30}
                maxStaggerIndex={9}
                translateY={8}>
                <AnimatedScalePressable
                  scaleTo={0.985}
                  onPress={() => {
                    const linkUrl = act.new_value || act.old_value;
                    if (
                      (act.field === 'link' ||
                        (act.field === 'attachment' && act.verb === 'created')) &&
                      typeof linkUrl === 'string' &&
                      linkUrl.startsWith('http')
                    ) {
                      Linking.openURL(linkUrl).catch(() => {});
                      return;
                    }
                    const pid = act.project_detail?.id || act.project;
                    const iid = act.issue_detail?.id || act.issue;
                    if (pid && iid) {
                      onPressIssue({
                        projectId: String(pid),
                        issueId: String(iid),
                        title: String(act.issue_detail?.name || issueRef),
                      });
                    }
                  }}
                  style={styles.activityItem}>
                  {actorAvatar ? (
                    <Image
                      source={{ uri: actorAvatar }}
                      style={styles.activityAvatarImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.activityAvatarBox,
                        {
                          backgroundColor: theme.tertiaryBackgroundDefaultColor,
                          borderColor: theme.primaryTextColor,
                        },
                      ]}>
                      <CustomText variant="XSmall" weight="Medium">
                        {actorName.charAt(0).toUpperCase()}
                      </CustomText>
                    </View>
                  )}
                  <View style={styles.activityTextCol}>
                    <CustomText variant="Small" numberOfLines={2}>
                      {summary}
                    </CustomText>
                    <CustomText
                      variant="XSmall"
                      color={theme.placeholderTextColor}
                      style={styles.activityTime}>
                      {formatActivityAgo(act.created_at)}
                    </CustomText>
                  </View>
                </AnimatedScalePressable>
              </AnimatedListItem>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  title: {
    marginBottom: 10,
  },
  activityCard: {
    borderWidth: 1,
    padding: 15,
    gap: 14,
  },
  emptyActivityBox: {
    height: 140,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activitySkeletonTime: {
    marginTop: 6,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  activityAvatarImg: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginTop: 3,
  },
  activityAvatarBox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  activityTextCol: {
    flex: 1,
    marginLeft: 10,
  },
  activityTime: {
    marginTop: 2,
  },
});
