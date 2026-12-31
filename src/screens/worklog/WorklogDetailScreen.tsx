import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  AlarmClock,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock3,
  FolderKanban,
  Layers,
  Link2,
  Pencil,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MemberAvatar } from '../../components/Avatar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { WorklogFormSheet } from '../../components/worklog/WorklogFormSheet';
import { WorklogTypeBadge } from '../../components/worklog/WorklogTypeBadge';
import type { RootStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  deleteWorklog,
  fetchWorklogById,
} from '../../store/slices/worklogSlice';
import { StateEnum, ToastType } from '../../types/enums';
import { copyTextToClipboard } from '../../utils/chatUtils';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import {
  extractWorklogDescriptionText,
  formatWorklogClock,
  formatWorklogDate,
  generateWorklogLink,
  getWorklogTypeMeta,
} from '../../utils/worklogHelper';

type Route = RouteProp<RootStackParamList, 'WorklogDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

export const WorklogDetailScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { worklogId } = route.params;

  const dispatch = useAppDispatch();
  const theme = useTheme();

  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const workspaceName = useAppSelector(s => s.workspace.selectedWorkspace.name);
  const webUrl = useAppSelector(s => s.config.data.webUrl);
  const currentUserId = useAppSelector(s => s.profile.userProfile.id);
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);

  const listMatch = useAppSelector(s =>
    s.worklog.worklogs.find(item => item.id === worklogId),
  );
  const detailRecord = useAppSelector(s =>
    s.worklog.worklogDetail?.id === worklogId ? s.worklog.worklogDetail : null,
  );
  const detailStatus = useAppSelector(s => s.worklog.detailStatus);

  const [refreshing, setRefreshing] = useState(false);
  const [editVisible, setEditVisible] = useState(false);

  useEffect(() => {
    if (!slug || !worklogId) {
      return;
    }
    dispatch(fetchWorklogById({ slug, worklogId }));
  }, [slug, worklogId, dispatch]);

  const worklog = detailRecord ?? listMatch ?? null;

  const onRefresh = async () => {
    if (!slug || !worklogId) {
      return;
    }
    setRefreshing(true);
    try {
      await dispatch(fetchWorklogById({ slug, worklogId }));
    } finally {
      setRefreshing(false);
    }
  };

  const memberMeta = useMemo(() => {
    if (!worklog?.created_by) {
      return null;
    }
    const found = workspaceMembers.find(
      m => m.member?.id === worklog.created_by,
    );
    if (!found?.member) {
      return null;
    }
    return {
      name: getMemberDisplayLabel(found.member),
      avatar: found.member.avatar_url || found.member.avatar,
    };
  }, [workspaceMembers, worklog?.created_by]);

  const canModify =
    Boolean(currentUserId) && worklog?.created_by === currentUserId;

  const handleCopyLink = async () => {
    if (!worklog) {
      return;
    }
    const link = generateWorklogLink(webUrl, slug, worklog.id);
    const copied = await copyTextToClipboard(link);
    dispatch(
      showToast({
        message: copied
          ? 'Worklog link copied to clipboard'
          : 'Unable to copy link',
        type: copied ? ToastType.success : ToastType.failure,
      }),
    );
  };

  const handleDelete = () => {
    if (!worklog || !slug || !canModify) {
      return;
    }
    Alert.alert(
      'Delete Worklog',
      `Are you sure you want to delete this worklog? All of the data related to the worklog will be permanently removed. This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await dispatch(
                deleteWorklog({ slug, worklogId: worklog.id }),
              ).unwrap();
              dispatch(
                showToast({
                  message: 'Worklog removed successfully',
                  type: ToastType.success,
                }),
              );
              navigation.goBack();
            } catch (err: any) {
              dispatch(
                showToast({
                  message:
                    typeof err === 'string' && err
                      ? err
                      : 'Failed to delete worklog',
                  type: ToastType.failure,
                }),
              );
            }
          },
        },
      ],
    );
  };

  const userName =
    worklog?.user?.display_name ||
    memberMeta?.name ||
    worklog?.user_name ||
    '-';
  const userAvatar =
    worklog?.user?.avatar_url || worklog?.user?.avatar || memberMeta?.avatar;
  const projectName =
    worklog?.project_details?.name || worklog?.project_name || '-';
  const typeMeta = getWorklogTypeMeta(worklog?.worklog_type);
  const formattedDate = formatWorklogDate(worklog?.date);
  const descriptionText =
    extractWorklogDescriptionText(worklog?.description) ||
    worklog?.title ||
    '';

  const canOpenIssue = Boolean(
    worklog?.issue && (worklog?.issue_project_id || worklog?.project),
  );
  const issueLabel =
    [worklog?.issue_identifier, worklog?.issue_name]
      .filter(Boolean)
      .join(' · ') || '-';

  // Theme tokens synced with Timely global theme & WorklogListScreen
  const canvasBg = theme.isDark
    ? theme.primaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const headerBg = theme.primaryBackgroundDefaultColor;
  const cardBg = theme.isDark
    ? theme.secondaryBackgroundDefaultColor
    : theme.primaryBackgroundDefaultColor;
  const cardBorder = theme.borderSubtle01Color;
  const subtleBg = theme.isDark
    ? theme.tertiaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;
  const dividerColor = theme.borderSubtle01Color;
  const heroIconBg = theme.secondaryBackgroundActiveColor;
  const deleteBg = theme.isDark
    ? 'rgba(220, 62, 62, 0.16)'
    : theme.errorBackgroundColor;
  const deleteBorder = theme.borderErrorColor;

  const openIssue = () => {
    if (!canOpenIssue || !worklog?.issue) {
      return;
    }
    navigation.navigate('IssueDetail', {
      projectId: (worklog.issue_project_id || worklog.project)!,
      issueId: worklog.issue,
      title: worklog.issue_identifier || undefined,
    });
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: headerBg }]}>
      {/* Unified Header Bar (synced with WorklogListScreen) */}
      <View
        style={[
          styles.header,
          { backgroundColor: headerBg, borderBottomColor: cardBorder },
        ]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.backBtn}>
            <ArrowLeft
              size={21}
              strokeWidth={2.1}
              color={theme.primaryTextColor}
            />
          </TouchableOpacity>
          <View style={styles.titleWrap}>
            <CustomText
              variant="H4"
              fontSize={18}
              weight="Bold"
              numberOfLines={1}
              style={styles.headerTitle}>
              {worklog?.identifier
                ? `Worklog #${worklog.identifier}`
                : 'Worklog Detail'}
            </CustomText>
            {workspaceName || slug ? (
              <CustomText
                variant="XSmall"
                fontSize={11}
                weight="Medium"
                color={theme.tertiaryTextColor}
                numberOfLines={1}>
                {workspaceName || slug}
              </CustomText>
            ) : null}
          </View>
        </View>

        {worklog ? (
          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              onPress={handleCopyLink}
              accessibilityRole="button"
              accessibilityLabel="Copy worklog link"
              style={[
                styles.headerIconBtn,
                { backgroundColor: subtleBg, borderColor: cardBorder },
              ]}>
              <Link2
                size={16.5}
                strokeWidth={2}
                color={theme.primaryTextColor}
              />
            </TouchableOpacity>
            {canModify ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  onPress={() => setEditVisible(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Edit worklog"
                  style={[
                    styles.headerIconBtn,
                    { backgroundColor: subtleBg, borderColor: cardBorder },
                  ]}>
                  <Pencil
                    size={16}
                    strokeWidth={2}
                    color={theme.primaryTextColor}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  onPress={handleDelete}
                  accessibilityRole="button"
                  accessibilityLabel="Delete worklog"
                  style={[
                    styles.headerIconBtn,
                    { backgroundColor: deleteBg, borderColor: deleteBorder },
                  ]}>
                  <Trash2
                    size={16}
                    strokeWidth={2}
                    color={theme.textErrorColor}
                  />
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={[styles.flex, { backgroundColor: canvasBg }]}>
        {!worklog && detailStatus === StateEnum.loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primaryColour} />
          </View>
        ) : !worklog ? (
          <EmptyState
            title="Worklog unavailable"
            description="This worklog may have been deleted or you don't have access to view it."
          />
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.primaryColour}
              />
            }>
            {/* Hero Summary Card */}
            <View
              style={[
                styles.card,
                theme.isDark ? styles.cardDark : styles.cardLight,
                { backgroundColor: cardBg, borderColor: cardBorder },
              ]}>
              <View style={styles.heroTopRow}>
                <WorklogTypeBadge type={worklog.worklog_type} />
                <View style={[styles.datePill, { backgroundColor: subtleBg }]}>
                  <CalendarDays
                    size={12.5}
                    strokeWidth={2}
                    color={theme.tertiaryTextColor}
                  />
                  <CustomText
                    variant="XSmall"
                    fontSize={11.5}
                    weight="Semibold"
                    color={theme.secondaryTextColor}
                    style={styles.tabular}>
                    {formattedDate}
                  </CustomText>
                </View>
              </View>

              <View style={styles.heroMainRow}>
                <View
                  style={[styles.heroIconWrap, { backgroundColor: heroIconBg }]}>
                  <AlarmClock
                    size={28}
                    strokeWidth={2}
                    color={theme.primaryColour}
                  />
                </View>
                <View style={styles.heroMetricBlock}>
                  <CustomText
                    variant="XSmall"
                    fontSize={11}
                    weight="Semibold"
                    color={theme.tertiaryTextColor}
                    style={styles.upperLabel}>
                    Total Logged Time
                  </CustomText>
                  <View style={styles.hoursValueRow}>
                    <CustomText
                      variant="H1"
                      fontSize={32}
                      weight="Bold"
                      overrideColor
                      color={theme.primaryColour}
                      style={[styles.hoursValue, styles.tabular]}>
                      {formatWorklogClock(worklog.hours, worklog.minutes)}
                    </CustomText>
                    <CustomText
                      variant="Small"
                      fontSize={14}
                      weight="Semibold"
                      color={theme.tertiaryTextColor}
                      style={styles.hrsSuffix}>
                      hrs
                    </CustomText>
                  </View>
                </View>
              </View>

              <View
                style={[styles.heroFooter, { borderTopColor: dividerColor }]}>
                <View style={styles.authorWrap}>
                  <MemberAvatar
                    avatar={userAvatar}
                    name={userName}
                    size={24}
                    rounded
                  />
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    weight="Semibold"
                    numberOfLines={1}
                    color={theme.primaryTextColor}
                    style={styles.flexShrink}>
                    {userName}
                  </CustomText>
                </View>

                {projectName !== '-' ? (
                  <View style={[styles.contextChip, { backgroundColor: subtleBg }]}>
                    <FolderKanban
                      size={12}
                      strokeWidth={2}
                      color={theme.primaryColour}
                    />
                    <CustomText
                      variant="XSmall"
                      fontSize={11.5}
                      weight="Medium"
                      numberOfLines={1}
                      color={theme.secondaryTextColor}
                      style={styles.flexShrink}>
                      {projectName}
                    </CustomText>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Description Card (prioritized right below Hero for fast reading) */}
            <View
              style={[
                styles.card,
                theme.isDark ? styles.cardDark : styles.cardLight,
                { backgroundColor: cardBg, borderColor: cardBorder },
              ]}>
              <CustomText
                variant="XSmall"
                fontSize={11}
                weight="Bold"
                color={theme.tertiaryTextColor}
                style={[styles.upperLabel, styles.sectionTitle]}>
                Description
              </CustomText>
              <CustomText
                variant="Small"
                fontSize={14.5}
                color={
                  descriptionText
                    ? theme.primaryTextColor
                    : theme.placeholderTextColor
                }
                style={styles.descText}>
                {descriptionText ||
                  'Description is not available for this worklog.'}
              </CustomText>
            </View>

            {/* Structured Details Card */}
            <View
              style={[
                styles.card,
                styles.infoCard,
                theme.isDark ? styles.cardDark : styles.cardLight,
                { backgroundColor: cardBg, borderColor: cardBorder },
              ]}>
              <CustomText
                variant="XSmall"
                fontSize={11}
                weight="Bold"
                color={theme.tertiaryTextColor}
                style={[
                  styles.upperLabel,
                  styles.sectionTitle,
                  styles.infoSectionTitle,
                ]}>
                Time Log Information
              </CustomText>

              {/* Worklog Type */}
              <View
                style={[styles.infoRow, { borderBottomColor: dividerColor }]}>
                <View style={styles.infoLeft}>
                  <View
                    style={[
                      styles.rowIconWrap,
                      { backgroundColor: `${typeMeta.color}18` },
                    ]}>
                    <typeMeta.icon
                      size={14}
                      strokeWidth={2}
                      color={typeMeta.color}
                    />
                  </View>
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    color={theme.secondaryTextColor}>
                    Worklog Type
                  </CustomText>
                </View>
                <CustomText
                  variant="Small"
                  fontSize={13}
                  weight="Semibold"
                  color={theme.primaryTextColor}
                  style={styles.infoValueText}>
                  {worklog.worklog_type ? typeMeta.title : '-'}
                </CustomText>
              </View>

              {/* Project */}
              <View
                style={[styles.infoRow, { borderBottomColor: dividerColor }]}>
                <View style={styles.infoLeft}>
                  <View
                    style={[styles.rowIconWrap, { backgroundColor: subtleBg }]}>
                    <FolderKanban
                      size={14}
                      strokeWidth={2}
                      color={theme.tertiaryTextColor}
                    />
                  </View>
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    color={theme.secondaryTextColor}>
                    Project
                  </CustomText>
                </View>
                <CustomText
                  variant="Small"
                  fontSize={13}
                  weight="Semibold"
                  numberOfLines={1}
                  color={theme.primaryTextColor}
                  style={styles.infoValueText}>
                  {projectName}
                </CustomText>
              </View>

              {/* Work item (tappable link) */}
              <View
                style={[styles.infoRow, { borderBottomColor: dividerColor }]}>
                <View style={styles.infoLeft}>
                  <View
                    style={[styles.rowIconWrap, { backgroundColor: subtleBg }]}>
                    <Layers
                      size={14}
                      strokeWidth={2}
                      color={theme.tertiaryTextColor}
                    />
                  </View>
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    color={theme.secondaryTextColor}>
                    Work item
                  </CustomText>
                </View>
                {canOpenIssue ? (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={openIssue}
                    style={styles.issueLinkBtn}>
                    <CustomText
                      variant="Small"
                      fontSize={13}
                      weight="Semibold"
                      numberOfLines={1}
                      overrideColor
                      color={theme.primaryColour}
                      style={styles.issueLinkText}>
                      {issueLabel}
                    </CustomText>
                    <ChevronRight
                      size={14}
                      strokeWidth={2.2}
                      color={theme.primaryColour}
                    />
                  </TouchableOpacity>
                ) : (
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    weight="Medium"
                    color={theme.tertiaryTextColor}
                    style={styles.infoValueText}>
                    {issueLabel}
                  </CustomText>
                )}
              </View>

              {/* Logged By */}
              <View
                style={[styles.infoRow, { borderBottomColor: dividerColor }]}>
                <View style={styles.infoLeft}>
                  <View
                    style={[styles.rowIconWrap, { backgroundColor: subtleBg }]}>
                    <UserRound
                      size={14}
                      strokeWidth={2}
                      color={theme.tertiaryTextColor}
                    />
                  </View>
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    color={theme.secondaryTextColor}>
                    User
                  </CustomText>
                </View>
                <CustomText
                  variant="Small"
                  fontSize={13}
                  weight="Semibold"
                  numberOfLines={1}
                  color={theme.primaryTextColor}
                  style={styles.infoValueText}>
                  {userName}
                </CustomText>
              </View>

              {/* Created on */}
              <View
                style={[styles.infoRow, { borderBottomColor: dividerColor }]}>
                <View style={styles.infoLeft}>
                  <View
                    style={[styles.rowIconWrap, { backgroundColor: subtleBg }]}>
                    <Clock3
                      size={14}
                      strokeWidth={2}
                      color={theme.tertiaryTextColor}
                    />
                  </View>
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    color={theme.secondaryTextColor}>
                    Created on
                  </CustomText>
                </View>
                <CustomText
                  variant="Small"
                  fontSize={13}
                  weight="Medium"
                  color={theme.primaryTextColor}
                  style={[styles.infoValueText, styles.tabular]}>
                  {formatWorklogDate(worklog.created_at)}
                </CustomText>
              </View>

              {/* Updated on */}
              <View style={[styles.infoRow, styles.infoRowLast]}>
                <View style={styles.infoLeft}>
                  <View
                    style={[styles.rowIconWrap, { backgroundColor: subtleBg }]}>
                    <Clock3
                      size={14}
                      strokeWidth={2}
                      color={theme.tertiaryTextColor}
                    />
                  </View>
                  <CustomText
                    variant="Small"
                    fontSize={13}
                    color={theme.secondaryTextColor}>
                    Updated on
                  </CustomText>
                </View>
                <CustomText
                  variant="Small"
                  fontSize={13}
                  weight="Medium"
                  color={theme.primaryTextColor}
                  style={[styles.infoValueText, styles.tabular]}>
                  {formatWorklogDate(worklog.updated_at)}
                </CustomText>
              </View>
            </View>
          </ScrollView>
        )}
      </View>

      <WorklogFormSheet
        visible={editVisible}
        onClose={() => setEditVisible(false)}
        worklog={worklog}
        onSuccess={() => {
          if (slug && worklogId) {
            dispatch(fetchWorklogById({ slug, worklogId }));
          }
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  flexShrink: {
    flexShrink: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    marginRight: 8,
  },
  backBtn: {
    padding: 4,
    marginLeft: -4,
  },
  titleWrap: {
    flex: 1,
  },
  headerTitle: {
    letterSpacing: -0.25,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerIconBtn: {
    width: 35,
    height: 35,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    padding: 16,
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
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 18,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  heroIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  heroMetricBlock: {
    flex: 1,
  },
  upperLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  hoursValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  hoursValue: {
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  hrsSuffix: {
    marginBottom: 3,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  authorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  contextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    maxWidth: '52%',
  },
  sectionTitle: {
    marginBottom: 10,
  },
  descText: {
    lineHeight: 22,
  },
  infoCard: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  infoSectionTitle: {
    marginBottom: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  infoRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 0,
  },
  rowIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoValueText: {
    flex: 1,
    textAlign: 'right',
  },
  issueLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    flex: 1,
  },
  issueLinkText: {
    flexShrink: 1,
    textAlign: 'right',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
