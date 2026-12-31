import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CalendarFold,
  Check,
  ListFilter,
  Pencil,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react-native';
import { useAppDispatch, useAppSelector, useTheme } from '../../store/hooks';
import { showToast } from '../../store/slices/uiSlice';
import {
  deleteWorklog,
  fetchIssueWorklogs,
} from '../../store/slices/worklogSlice';
import { StateEnum, ToastType } from '../../types/enums';
import type { IssueItem, WorklogItem } from '../../types/models';
import { formatTimeAgo } from '../../utils/timeManager';
import {
  WORKLOG_TYPE_CHOICES,
  extractWorklogDescriptionText,
  formatWorklogDate,
  formatWorklogDuration,
  getWorklogMinutes,
} from '../../utils/worklogHelper';
import { AppBottomSheet } from '../AppBottomSheet';
import { MemberAvatar } from '../Avatar';
import { CustomText } from '../CustomText';
import { WorklogFormSheet } from './WorklogFormSheet';
import { WorklogTypeBadge } from './WorklogTypeBadge';

interface TicketWorklogsSectionProps {
  projectId: string;
  issueId: string;
  subIssues?: IssueItem[];
  onChanged?: () => void;
}

export const TicketWorklogsSection: React.FC<TicketWorklogsSectionProps> = ({
  projectId,
  issueId,
  subIssues = [],
  onChanged,
}) => {
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const currentUserId = useAppSelector(s => s.profile.userProfile.id);
  const issueWorklogs = useAppSelector(s => s.worklog.issueWorklogs);
  const loadedIssueId = useAppSelector(s => s.worklog.loadedIssueId);
  const issueWorklogsStatus = useAppSelector(
    s => s.worklog.issueWorklogsStatus,
  );
  const workspaceMembers = useAppSelector(s => s.workspace.workspaceMembers);

  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedSubTickets, setSelectedSubTickets] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingWorklog, setEditingWorklog] = useState<WorklogItem | null>(
    null,
  );

  useEffect(() => {
    if (!slug || !issueId) {
      return;
    }
    dispatch(
      fetchIssueWorklogs({
        slug,
        issueId,
        types: selectedTypes,
        subTicketIds: selectedSubTickets,
      }),
    );
  }, [slug, issueId, selectedTypes, selectedSubTickets, dispatch]);

  const isLoading =
    issueWorklogsStatus === StateEnum.loading || loadedIssueId !== issueId;
  const visibleWorklogs = useMemo(
    () => (loadedIssueId === issueId ? issueWorklogs : []),
    [loadedIssueId, issueId, issueWorklogs],
  );

  const totalMinutes = useMemo(
    () =>
      visibleWorklogs.reduce((sum, item) => sum + getWorklogMinutes(item), 0),
    [visibleWorklogs],
  );

  const hasFilters = selectedTypes.length > 0 || selectedSubTickets.length > 0;

  const memberMap = useMemo(() => {
    const map = new Map<string, { name: string; avatar?: string | null }>();
    workspaceMembers.forEach(wm => {
      if (wm.member?.id) {
        map.set(wm.member.id, {
          name: wm.member.display_name || wm.member.first_name || 'Member',
          avatar: wm.member.avatar_url || wm.member.avatar,
        });
      }
    });
    return map;
  }, [workspaceMembers]);

  const handleDelete = (item: WorklogItem) => {
    if (!currentUserId || item.created_by !== currentUserId) {
      return;
    }
    Alert.alert(
      'Delete Worklog',
      'Are you sure you want to delete this worklog? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (!slug) {
              return;
            }
            try {
              await dispatch(
                deleteWorklog({ slug, worklogId: item.id }),
              ).unwrap();
              dispatch(
                showToast({
                  message: 'Worklog deleted successfully',
                  type: ToastType.success,
                }),
              );
              onChanged?.();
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

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Timer size={16} color={theme.primaryTextColor} />
          <CustomText variant="Small" weight="Semibold" style={styles.ml6}>
            {`Worklogs (${visibleWorklogs.length})`}
          </CustomText>
          {totalMinutes > 0 ? (
            <View
              style={[
                styles.totalBadge,
                { backgroundColor: theme.secondaryBackgroundDefaultColor },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Semibold"
                color={theme.primaryColour}>
                {formatWorklogDuration(
                  Math.floor(totalMinutes / 60),
                  totalMinutes % 60,
                  '0m',
                )}
              </CustomText>
            </View>
          ) : null}
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => setFilterOpen(true)}
            style={styles.iconBtn}>
            <ListFilter
              size={16}
              color={
                hasFilters ? theme.primaryColour : theme.tertiaryTextColor
              }
            />
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => {
              setEditingWorklog(null);
              setFormOpen(true);
            }}
            style={styles.iconBtn}>
            <Plus size={18} color={theme.primaryColour} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Body */}
      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={theme.primaryColour} />
        </View>
      ) : visibleWorklogs.length === 0 ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            setEditingWorklog(null);
            setFormOpen(true);
          }}
          style={[
            styles.emptyCard,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
            {hasFilters
              ? 'No worklogs match the selected filters.'
              : 'No worklogs yet. Tap to log time.'}
          </CustomText>
        </TouchableOpacity>
      ) : (
        visibleWorklogs.map(item => {
          const isCreator =
            Boolean(currentUserId) && item.created_by === currentUserId;
          const memberMeta = item.created_by
            ? memberMap.get(item.created_by)
            : undefined;
          const userName =
            item.user?.display_name ||
            memberMeta?.name ||
            item.user_name ||
            'Member';
          const userAvatar =
            item.user?.avatar_url || item.user?.avatar || memberMeta?.avatar;
          const descText =
            extractWorklogDescriptionText(item.description) ||
            item.title ||
            '';

          return (
            <View
              key={item.id}
              style={[
                styles.worklogBlock,
                {
                  borderColor: theme.borderSubtle01Color,
                  backgroundColor: theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <View style={styles.blockTop}>
                <View style={styles.authorRow}>
                  <MemberAvatar
                    avatar={userAvatar}
                    name={userName}
                    size={22}
                    rounded
                  />
                  <CustomText
                    variant="XSmall"
                    weight="Semibold"
                    numberOfLines={1}
                    style={styles.authorName}>
                    {userName}
                  </CustomText>
                  {item.created_at ? (
                    <CustomText
                      variant="XSmall"
                      color={theme.tertiaryTextColor}>
                      {formatTimeAgo(item.created_at)}
                    </CustomText>
                  ) : null}
                </View>

                <View style={styles.blockActions}>
                  <View
                    style={[
                      styles.durationChip,
                      { backgroundColor: theme.secondaryBackgroundDefaultColor },
                    ]}>
                    <Timer size={11} color={theme.primaryColour} />
                    <CustomText
                      variant="XSmall"
                      weight="Semibold"
                      color={theme.primaryTextColor}>
                      {formatWorklogDuration(item.hours, item.minutes, '0m')}
                    </CustomText>
                  </View>
                  {isCreator ? (
                    <>
                      <TouchableOpacity
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        onPress={() => {
                          setEditingWorklog(item);
                          setFormOpen(true);
                        }}>
                        <Pencil size={14} color={theme.tertiaryTextColor} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        onPress={() => handleDelete(item)}>
                        <Trash2 size={14} color={theme.textErrorColor} />
                      </TouchableOpacity>
                    </>
                  ) : null}
                </View>
              </View>

              <View style={styles.badgesRow}>
                <WorklogTypeBadge type={item.worklog_type} compact />
                <View
                  style={[
                    styles.dateChip,
                    {
                      borderColor: theme.borderSubtle01Color,
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                    },
                  ]}>
                  <CalendarFold size={11} color={theme.tertiaryTextColor} />
                  <CustomText variant="XSmall" color={theme.secondaryTextColor}>
                    {formatWorklogDate(item.date)}
                  </CustomText>
                </View>
                {selectedSubTickets.length > 0 && item.issue_identifier ? (
                  <View
                    style={[
                      styles.dateChip,
                      {
                        borderColor: theme.borderSubtle01Color,
                        backgroundColor: theme.secondaryBackgroundDefaultColor,
                      },
                    ]}>
                    <CustomText
                      variant="XSmall"
                      weight="Medium"
                      color={theme.secondaryTextColor}>
                      {item.issue_identifier}
                    </CustomText>
                  </View>
                ) : null}
              </View>

              {descText ? (
                <CustomText
                  variant="XSmall"
                  color={theme.primaryTextColor}
                  style={styles.descText}>
                  {descText}
                </CustomText>
              ) : null}
            </View>
          );
        })
      )}

      {/* Create / Update Sheet (Ticket-scoped) */}
      <WorklogFormSheet
        visible={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingWorklog(null);
        }}
        worklog={editingWorklog}
        lockedProjectId={projectId}
        lockedIssueId={editingWorklog?.issue || issueId}
        onSuccess={() => {
          if (slug) {
            dispatch(
              fetchIssueWorklogs({
                slug,
                issueId,
                types: selectedTypes,
                subTicketIds: selectedSubTickets,
              }),
            );
          }
          onChanged?.();
        }}
      />

      {/* Ticket Worklog Filter Sheet */}
      <AppBottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter worklogs"
        snapPoints={['65%']}>
        <CustomText
          variant="XSmall"
          weight="Semibold"
          color={theme.secondaryTextColor}
          style={styles.filterHeading}>
          Types
        </CustomText>
        {WORKLOG_TYPE_CHOICES.filter(c => !c.hidden).map(choice => {
          const Icon = choice.icon;
          const active = selectedTypes.includes(choice.key);
          return (
            <TouchableOpacity
              key={choice.key}
              onPress={() =>
                setSelectedTypes(prev =>
                  prev.includes(choice.key)
                    ? prev.filter(k => k !== choice.key)
                    : [...prev, choice.key],
                )
              }
              style={[
                styles.filterRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.filterLeft}>
                <Icon size={15} color={choice.color} />
                <CustomText variant="Small">{choice.title}</CustomText>
              </View>
              {active ? (
                <Check size={16} color={theme.primaryColour} />
              ) : null}
            </TouchableOpacity>
          );
        })}

        {subIssues.length > 0 ? (
          <>
            <CustomText
              variant="XSmall"
              weight="Semibold"
              color={theme.secondaryTextColor}
              style={[styles.filterHeading, styles.mt14]}>
              Include sub-tickets
            </CustomText>
            {subIssues.map(sub => {
              const active = selectedSubTickets.includes(sub.id);
              return (
                <TouchableOpacity
                  key={sub.id}
                  onPress={() =>
                    setSelectedSubTickets(prev =>
                      prev.includes(sub.id)
                        ? prev.filter(id => id !== sub.id)
                        : [...prev, sub.id],
                    )
                  }
                  style={[
                    styles.filterRow,
                    { borderBottomColor: theme.borderSubtle01Color },
                  ]}>
                  <CustomText
                    variant="Small"
                    numberOfLines={1}
                    style={styles.flex}>
                    {sub.name}
                  </CustomText>
                  {active ? (
                    <Check size={16} color={theme.primaryColour} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </>
        ) : null}

        {hasFilters ? (
          <TouchableOpacity
            onPress={() => {
              setSelectedTypes([]);
              setSelectedSubTickets([]);
              setFilterOpen(false);
            }}
            style={styles.clearBtn}>
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Clear filters
            </CustomText>
          </TouchableOpacity>
        ) : null}
      </AppBottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 18,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    padding: 2,
  },
  ml6: {
    marginLeft: 6,
  },
  mt14: {
    marginTop: 14,
  },
  totalBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 4,
  },
  loadingWrap: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  worklogBlock: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 11,
    marginBottom: 8,
  },
  blockTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  authorName: {
    flexShrink: 1,
  },
  blockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  durationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  descText: {
    lineHeight: 18,
  },
  filterHeading: {
    marginBottom: 6,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearBtn: {
    alignItems: 'center',
    paddingVertical: 14,
  },
});
