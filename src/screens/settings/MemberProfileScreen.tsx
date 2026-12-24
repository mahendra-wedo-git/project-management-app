import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp, Pencil } from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { resolveAssetUrl } from '../../api/endpoints';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import {
  fetchMemberProfile,
  fetchProfile,
  uploadUserAsset,
} from '../../store/slices/profileSlice';
import { showToast } from '../../store/slices/uiSlice';
import { StateEnum, ToastType } from '../../types/enums';
import { formatReactionEmoji } from '../../utils/htmlUtils';
import { formatShortDate } from '../../utils/timeManager';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { ShimmerCardList } from '../../components/ShimmerLoader';

const DEFAULT_COVER = require('../../assets/cover.png');

const PROJECT_BREAKDOWN = [
  { name: 'Created', color: 'rgba(32, 59, 128, 1)', key: 'created_issues' },
  { name: 'Assigned', color: 'rgba(63, 118, 255, 1)', key: 'assigned_issues' },
  { name: 'Due', color: 'rgba(245, 158, 11, 1)', key: 'pending_issues' },
  { name: 'Completed', color: 'rgba(22, 163, 74, 1)', key: 'completed_issues' },
] as const;

function formatTimeForTimezone(timezone?: string | null): string {
  const tz = (timezone || 'UTC').trim() || 'UTC';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return '';
  }
}

function decodeEmoji(rawEmoji: any): string {
  if (!rawEmoji) {
    return '🚀';
  }
  const decoded = formatReactionEmoji(String(rawEmoji));
  return decoded || '🚀';
}

export const MemberProfilePanel: React.FC<{ userId: string }> = ({ userId }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');
  const meId = useAppSelector(s => s.profile.userProfile?.id || '');
  const { memberProfile, memberProfileState } = useAppSelector(
    s => s.profile,
  );
  const [expandedMap, setExpandedMap] = useState<Record<number, boolean>>({});
  const [updatingCover, setUpdatingCover] = useState(false);

  useEffect(() => {
    if (
      slug &&
      userId &&
      (memberProfileState === StateEnum.empty ||
        (memberProfileState !== StateEnum.loading &&
          memberProfile?.user_data?.id &&
          memberProfile.user_data.id !== userId))
    ) {
      dispatch(fetchMemberProfile({ slug, userId }));
    }
  }, [dispatch, slug, userId, memberProfileState, memberProfile?.user_data?.id]);

  if (memberProfileState === StateEnum.loading && !memberProfile) {
    return (
      <View style={styles.loadingWrap}>
        <ShimmerCardList count={4} />
      </View>
    );
  }

  const userData =
    memberProfile?.user_data && typeof memberProfile.user_data === 'object'
      ? memberProfile.user_data
      : {};
  const projectData: any[] = Array.isArray(memberProfile?.project_data)
    ? memberProfile.project_data
    : [];

  if (memberProfileState === StateEnum.error && !userData.email && !userData.id) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          title="Unable to load profile details"
          description="Could not retrieve this member's workspace profile."
        />
      </View>
    );
  }

  const firstName = String(userData.first_name ?? '').trim();
  const lastName = String(userData.last_name ?? '').trim();
  const displayName = String(userData.display_name ?? '').trim();
  const fullName = `${firstName} ${lastName}`.trim();
  const primaryName = fullName || displayName || 'Member';
  const isOwnProfile = Boolean(meId && userId === meId);
  const subLabel = isOwnProfile
    ? String(userData.email ?? '')
    : displayName;
  const initialChar = (firstName || displayName || String(userData.email || 'U'))
    .charAt(0)
    .toUpperCase();

  const coverUri = resolveAssetUrl(userData.cover_image);
  const avatarUri = resolveAssetUrl(userData.avatar ?? userData.avatar_url);
  const joinedLabel = formatShortDate(userData.date_joined) || '—';
  const timezone = String(userData.user_timezone ?? 'UTC').trim() || 'UTC';
  const tzTime = formatTimeForTimezone(timezone);
  const timezoneDisplay = tzTime ? `${tzTime}  ${timezone}` : timezone;

  const infoRows = [
    { label: 'Username', value: displayName || '—' },
    { label: 'Joined on', value: joinedLabel },
    { label: 'Timezone', value: timezoneDisplay },
  ];

  const handleEditCover = async () => {
    if (updatingCover) {
      return;
    }
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.8,
      });
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        return;
      }
      setUpdatingCover(true);
      const uploadedUrl = await dispatch(
        uploadUserAsset({
          uri: asset.uri,
          name: asset.fileName || `cover_${Date.now()}.jpg`,
          type: asset.type || 'image/jpeg',
          entityType: 'USER_COVER',
        }),
      ).unwrap();
      if (!uploadedUrl) {
        throw new Error('Upload failed');
      }
      await dispatch(fetchProfile()).unwrap();
      if (slug && userId) {
        dispatch(fetchMemberProfile({ slug, userId }));
      }
      dispatch(
        showToast({
          message: 'Cover image updated',
          type: ToastType.success,
        }),
      );
    } catch {
      dispatch(
        showToast({
          message: 'Failed to update profile cover',
          type: ToastType.failure,
        }),
      );
    } finally {
      setUpdatingCover(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      {/* Cover Image + Square Initials/Avatar + Edit Pencil */}
      <View style={styles.bannerWrap}>
        <View
          style={[
            styles.coverBox,
            { backgroundColor: theme.primaryBackgroundDefaultColor },
          ]}>
          {coverUri ? (
            <Image
              source={{ uri: coverUri }}
              style={styles.coverImg}
              resizeMode="cover"
            />
          ) : (
            <Image
              source={DEFAULT_COVER}
              style={styles.coverImg}
              resizeMode="cover"
            />
          )}
          {updatingCover ? (
            <View style={styles.coverLoader}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.avatarSquare,
            !avatarUri && styles.avatarFallbackBg,
          ]}>
          {avatarUri ? (
            <Image
              source={{ uri: avatarUri }}
              style={styles.avatarImg}
              resizeMode="cover"
            />
          ) : (
            <CustomText
              variant="H4"
              weight="Semibold"
              overrideColor
              color="#FFFFFF">
              {initialChar}
            </CustomText>
          )}
        </View>

        {isOwnProfile ? (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleEditCover}
            style={[
              styles.editCoverBtn,
              { backgroundColor: theme.secondaryBackgroundDefaultColor },
            ]}>
            <Pencil size={15} color={theme.tertiaryTextColor} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Primary Name, Email & Key-Value Details */}
      <View style={styles.userInfoSection}>
        <CustomText
          variant="H6"
          weight="Semibold"
          color={theme.primaryTextColor}
          style={styles.primaryName}>
          {primaryName}
        </CustomText>
        {!!subLabel && (
          <CustomText
            variant="Small"
            weight="Regular"
            color={theme.tertiaryTextColor}
            style={styles.subLabel}>
            {subLabel}
          </CustomText>
        )}

        {infoRows.map(row => (
          <View key={row.label} style={styles.infoRow}>
            <View style={styles.infoLabelCol}>
              <CustomText
                variant="Small"
                weight="Regular"
                color={theme.placeholderTextColor}>
                {row.label}
              </CustomText>
            </View>
            <View style={styles.infoValueCol}>
              <CustomText
                variant="Small"
                weight="Medium"
                color={theme.secondaryTextColor}>
                {row.value}
              </CustomText>
            </View>
          </View>
        ))}
      </View>

      {/* Project Breakdown */}
      {projectData.length > 0 ? (
        <View style={styles.projectsSection}>
          {projectData.map((proj, index) => {
            const assigned = Number(proj.assigned_issues ?? 0);
            const completed = Number(proj.completed_issues ?? 0);
            const pct =
              assigned === 0 ? 0 : Math.round((completed / assigned) * 100);
            const isExpanded = Boolean(expandedMap[index]);
            const totalSegments = PROJECT_BREAKDOWN.reduce(
              (sum, seg) => sum + Number(proj[seg.key] ?? 0),
              0,
            );

            const badgeBg =
              assigned === 0
                ? theme.successBackgroundColor
                : pct <= 35
                ? 'rgba(254, 226, 226, 1)'
                : pct <= 70
                ? theme.textWarningColor
                : theme.successBackgroundColor;
            const badgeTextColor =
              assigned === 0
                ? 'rgba(34, 197, 94, 1)'
                : pct <= 35
                ? theme.textErrorColor
                : pct <= 70
                ? 'rgba(245, 158, 11, 1)'
                : 'rgba(34, 197, 94, 1)';

            return (
              <View key={proj.id || String(index)}>
                <View
                  style={[
                    styles.hairline,
                    { backgroundColor: theme.borderSubtle01Color },
                  ]}
                />
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() =>
                    setExpandedMap(prev => ({
                      ...prev,
                      [index]: !prev[index],
                    }))
                  }
                  style={styles.projHeaderRow}>
                  <View style={styles.projEmojiBox}>
                    <CustomText fontSize={20}>
                      {decodeEmoji(proj.emoji)}
                    </CustomText>
                  </View>
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    numberOfLines={1}
                    style={styles.projName}>
                    {proj.name}
                  </CustomText>
                  {assigned > 0 ? (
                    <View
                      style={[
                        styles.pctBadge,
                        { backgroundColor: badgeBg },
                      ]}>
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        overrideColor
                        color={badgeTextColor}>
                        {`${pct}%`}
                      </CustomText>
                    </View>
                  ) : null}
                  {isExpanded ? (
                    <ChevronUp size={18} color={theme.tertiaryTextColor} />
                  ) : (
                    <ChevronDown size={18} color={theme.tertiaryTextColor} />
                  )}
                </TouchableOpacity>

                {isExpanded ? (
                  <View style={styles.projExpanded}>
                    {totalSegments > 0 ? (
                      <View style={styles.stackedTrack}>
                        {PROJECT_BREAKDOWN.map(seg => {
                          const val = Number(proj[seg.key] ?? 0);
                          if (val <= 0) {
                            return null;
                          }
                          return (
                            <View
                              key={seg.key}
                              style={[
                                styles.stackedSeg,
                                {
                                  flex: val,
                                  backgroundColor: seg.color,
                                },
                              ]}
                            />
                          );
                        })}
                      </View>
                    ) : null}

                    {PROJECT_BREAKDOWN.map(seg => (
                      <View key={seg.key} style={styles.legendRow}>
                        <View style={styles.legendLeft}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: seg.color },
                            ]}
                          />
                          <CustomText
                            variant="Small"
                            color={theme.placeholderTextColor}>
                            {seg.name}
                          </CustomText>
                        </View>
                        <CustomText
                          variant="Small"
                          weight="Medium"
                          color={theme.tertiaryTextColor}>
                          {`${Number(proj[seg.key] ?? 0)} Issues`}
                        </CustomText>
                      </View>
                    ))}
                  </View>
                ) : null}

                {index === projectData.length - 1 ? (
                  <View
                    style={[
                      styles.hairline,
                      { backgroundColor: theme.borderSubtle01Color },
                    ]}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'MemberProfile'>;

export const MemberProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace?.slug || '');

  useEffect(() => {
    if (slug && route.params.userId) {
      dispatch(fetchMemberProfile({ slug, userId: route.params.userId }));
    }
  }, [dispatch, slug, route.params.userId]);

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title="Member Profile"
        onLeftPress={() => navigation.goBack()}
      />
      <MemberProfilePanel userId={route.params.userId} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loadingWrap: { flex: 1, padding: 16 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 24 },
  content: { paddingBottom: 36 },
  bannerWrap: {
    position: 'relative',
    marginBottom: 20,
  },
  coverBox: {
    height: 140,
    width: '100%',
    marginBottom: 30,
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  coverLoader: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSquare: {
    position: 'absolute',
    left: 20,
    bottom: 0,
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackBg: {
    backgroundColor: 'rgba(55, 65, 81, 1)',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  editCoverBtn: {
    position: 'absolute',
    right: 20,
    top: 20,
    width: 26,
    height: 26,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfoSection: {
    paddingHorizontal: 20,
  },
  primaryName: {
    marginBottom: 8,
  },
  subLabel: {
    marginBottom: 28,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  infoLabelCol: {
    flex: 1,
  },
  infoValueCol: {
    flex: 2,
    paddingLeft: 12,
  },
  projectsSection: {
    marginTop: 12,
    paddingHorizontal: 16,
  },
  hairline: {
    height: 1,
    width: '100%',
  },
  projHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
  },
  projEmojiBox: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  projName: {
    flex: 1,
    marginRight: 8,
  },
  pctBadge: {
    height: 23,
    minWidth: 40,
    paddingHorizontal: 6,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  projExpanded: {
    paddingBottom: 16,
  },
  stackedTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    flexDirection: 'row',
    marginBottom: 14,
  },
  stackedSeg: {
    height: '100%',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    marginTop: 12,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 4,
  },
});
