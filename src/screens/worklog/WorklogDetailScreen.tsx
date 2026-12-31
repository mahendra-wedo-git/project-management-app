import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  CalendarDays,
  FolderKanban,
  Inbox,
  Link2,
  Pencil,
  Trash2,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MemberAvatar } from '../../components/Avatar';
import { CustomAppBar } from '../../components/CustomAppBar';
import { CustomText } from '../../components/CustomText';
import { EmptyState } from '../../components/EmptyState';
import { WorklogFormSheet } from '../../components/worklog/WorklogFormSheet';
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
  const TypeIcon = typeMeta.icon;
  const formattedDate = formatWorklogDate(worklog?.date);
  const descriptionText =
    extractWorklogDescriptionText(worklog?.description) ||
    worklog?.title ||
    '';

  const canOpenIssue = Boolean(
    worklog?.issue && (worklog?.issue_project_id || worklog?.project),
  );

  const infoRows: Array<{
    label: string;
    value: string;
    onPress?: () => void;
  }> = [
    { label: 'Date', value: formattedDate },
    { label: 'User', value: userName },
    {
      label: 'Worklog Type',
      value: worklog?.worklog_type ? typeMeta.title : '-',
    },
    { label: 'Project', value: projectName },
    {
      label: 'Work item',
      value:
        [worklog?.issue_identifier, worklog?.issue_name]
          .filter(Boolean)
          .join(' · ') || '-',
      onPress: canOpenIssue
        ? () => {
            navigation.navigate('IssueDetail', {
              projectId: (worklog?.issue_project_id || worklog?.project)!,
              issueId: worklog!.issue!,
              title: worklog?.issue_identifier || undefined,
            });
          }
        : undefined,
    },
    { label: 'Created on', value: formatWorklogDate(worklog?.created_at) },
    { label: 'Updated on', value: formatWorklogDate(worklog?.updated_at) },
  ];

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[
        styles.safe,
        { backgroundColor: theme.primaryBackgroundDefaultColor },
      ]}>
      <CustomAppBar
        title={
          worklog?.identifier ? `Worklog #${worklog.identifier}` : 'Worklog Detail'
        }
        onLeftPress={() => navigation.goBack()}
        actions={
          worklog ? (
            <View style={styles.headerActions}>
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                onPress={handleCopyLink}
                style={styles.actionBtn}>
                <Link2 size={18} color={theme.primaryTextColor} />
              </TouchableOpacity>
              {canModify ? (
                <>
                  <TouchableOpacity
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    onPress={() => setEditVisible(true)}
                    style={styles.actionBtn}>
                    <Pencil size={18} color={theme.primaryTextColor} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    onPress={handleDelete}
                    style={styles.actionBtn}>
                    <Trash2 size={18} color={theme.textErrorColor} />
                  </TouchableOpacity>
                </>
              ) : null}
            </View>
          ) : null
        }
      />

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
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primaryColour}
            />
          }>
          {/* Breadcrumb Context Row */}
          <View style={styles.breadcrumbRow}>
            <View style={styles.crumbItem}>
              <View style={styles.wsBadge}>
                <Inbox size={12} color="#FFFFFF" />
              </View>
              <CustomText variant="XSmall" weight="Medium" numberOfLines={1}>
                {workspaceName || slug}
              </CustomText>
            </View>

            {projectName !== '-' ? (
              <>
                <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
                  |
                </CustomText>
                <View style={styles.crumbItem}>
                  <FolderKanban size={13} color={theme.primaryColour} />
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    numberOfLines={1}>
                    {projectName}
                  </CustomText>
                </View>
              </>
            ) : null}

            <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
              |
            </CustomText>
            <View style={styles.crumbItem}>
              <MemberAvatar
                avatar={userAvatar}
                name={userName}
                size={20}
                rounded
              />
              <CustomText variant="XSmall" weight="Medium" numberOfLines={1}>
                {userName}
              </CustomText>
            </View>
          </View>

          {/* Main Highlight Cards */}
          <View
            style={[
              styles.hoursCard,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <View
              style={[
                styles.hoursIconWrap,
                { backgroundColor: theme.primaryBackgroundSelectedColour },
              ]}>
              <AlarmClock size={34} color={theme.primaryColour} />
            </View>
            <View>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={theme.tertiaryTextColor}
                style={styles.upperLabel}>
                Total Log Hours
              </CustomText>
              <View style={styles.hoursValueRow}>
                <CustomText
                  variant="H2"
                  weight="Bold"
                  overrideColor
                  color="#3593F7">
                  {formatWorklogClock(worklog.hours, worklog.minutes)}
                </CustomText>
                <CustomText
                  variant="Small"
                  color={theme.secondaryTextColor}
                  style={styles.hrsSuffix}>
                  hrs
                </CustomText>
              </View>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <TypeIcon size={24} color={typeMeta.color} />
              <CustomText
                variant="XSmall"
                color={theme.tertiaryTextColor}
                style={styles.mt6}>
                Worklog Type
              </CustomText>
              <CustomText
                variant="Small"
                weight="Semibold"
                numberOfLines={1}
                style={styles.mt2}>
                {worklog.worklog_type ? typeMeta.title : '-'}
              </CustomText>
            </View>

            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CalendarDays size={24} color="#7D7897" />
              <CustomText
                variant="XSmall"
                color={theme.tertiaryTextColor}
                style={styles.mt6}>
                Date
              </CustomText>
              <CustomText
                variant="Small"
                weight="Semibold"
                numberOfLines={1}
                style={styles.mt2}>
                {formattedDate}
              </CustomText>
            </View>
          </View>

          {/* Time Log Information Card */}
          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <CustomText
              variant="Medium"
              weight="Semibold"
              style={styles.infoHeading}>
              Time Log Information
            </CustomText>

            {infoRows.map(row => (
              <View
                key={row.label}
                style={[
                  styles.infoRow,
                  { borderBottomColor: theme.borderSubtle01Color },
                ]}>
                <CustomText
                  variant="XSmall"
                  color={theme.tertiaryTextColor}
                  style={styles.infoLabel}>
                  {row.label}
                </CustomText>
                {row.onPress ? (
                  <TouchableOpacity
                    onPress={row.onPress}
                    style={[styles.infoValue, styles.infoValueBtn]}>
                    <CustomText
                      variant="Small"
                      weight="Medium"
                      color={theme.primaryColour}
                      style={styles.textRight}>
                      {row.value}
                    </CustomText>
                  </TouchableOpacity>
                ) : (
                  <CustomText
                    variant="Small"
                    weight="Medium"
                    color={theme.primaryTextColor}
                    style={styles.infoValue}>
                    {row.value}
                  </CustomText>
                )}
              </View>
            ))}

            {/* Description */}
            <View style={styles.descSection}>
              <CustomText
                variant="XSmall"
                color={theme.tertiaryTextColor}
                style={styles.mb6}>
                Description
              </CustomText>
              <View
                style={[
                  styles.descBox,
                  {
                    backgroundColor: theme.primaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <CustomText
                  variant="Small"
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
            </View>
          </View>
        </ScrollView>
      )}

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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  crumbItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 160,
  },
  wsBadge: {
    width: 20,
    height: 20,
    borderRadius: 4,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoursCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
  },
  hoursIconWrap: {
    width: 62,
    height: 62,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upperLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  hoursValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  hrsSuffix: {
    marginBottom: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  mt2: {
    marginTop: 2,
  },
  mt6: {
    marginTop: 6,
  },
  mb6: {
    marginBottom: 6,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  infoHeading: {
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  infoLabel: {
    flex: 1,
  },
  infoValue: {
    flex: 1.4,
    textAlign: 'right',
  },
  infoValueBtn: {
    alignItems: 'flex-end',
  },
  textRight: {
    textAlign: 'right',
  },
  descSection: {
    paddingTop: 14,
  },
  descBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    minHeight: 84,
  },
  descText: {
    lineHeight: 20,
  },
});
