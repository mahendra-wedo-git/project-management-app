import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowDownWideNarrow,
  ArrowLeftRight,
  ArrowUpNarrowWide,
  CalendarFold,
  Check,
  CircleDot,
  GitBranch,
  History,
  Layers,
  ListFilter,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Send,
  Tag,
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
import { stripHtml } from '../../utils/htmlUtils';
import { formatTimeAgo } from '../../utils/timeManager';
import {
  WORKLOG_TYPE_CHOICES,
  extractWorklogDescriptionText,
  formatWorklogDuration,
  getWorklogTypeMeta,
} from '../../utils/worklogHelper';
import { AppBottomSheet } from '../AppBottomSheet';
import { MemberAvatar } from '../Avatar';
import { CustomText } from '../CustomText';
import { WorklogFormSheet } from './WorklogFormSheet';

export type IssueActivityTabKey = 'activity' | 'worklog';
type ActivityFilterMode = 'all' | 'comments' | 'updates';
type SortOrder = 'asc' | 'desc';

interface TimelineEntry {
  id: string;
  kind: 'comment' | 'activity';
  createdAt: string;
  timestamp: number;
  actorName: string;
  actorAvatar?: string | null;
  raw: any;
}

interface IssueActivityWorklogTabsProps {
  projectId: string;
  issueId: string;
  activity: any[];
  comments: any[];
  isActivityLoading?: boolean;
  labels?: Array<{ id: string; name: string; color?: string }>;
  subIssues?: IssueItem[];
  onSubmitComment: (text: string) => Promise<void> | void;
  onWorklogChanged?: () => void;
  initialTab?: IssueActivityTabKey;
}

function formatActivitySentence(act: any): string {
  const actor =
    act?.actor_detail?.display_name ||
    act?.actor_detail?.first_name ||
    'Someone';
  const verb = String(act?.verb || 'updated').trim().toLowerCase();
  const field = String(act?.field || '').trim().toLowerCase();
  const newValue = String(act?.new_value ?? '').trim();
  const oldValue = String(act?.old_value ?? '').trim();

  if (verb === 'created' && !field) {
    return `${actor} created the work item.`;
  }
  if (field === 'state' && newValue) {
    return `${actor} set the state to ${newValue}.`;
  }
  if (field === 'reopen' || field === 'is_reopen' || field === 'reopened') {
    return newValue === 'true'
      ? `${actor} added to Re-open.`
      : `${actor} removed from Re-open.`;
  }
  if (field === 'description') {
    return `${actor} updated the description.`;
  }
  if (field === 'labels' || field === 'label') {
    return oldValue === '' && newValue
      ? `${actor} added a new label`
      : `${actor} removed the label`;
  }
  if (field === 'relates_to' || field === 'relation') {
    return oldValue === '' && newValue
      ? `${actor} marked that this work item relates to ${newValue}.`
      : `${actor} removed the relation from ${oldValue || newValue}.`;
  }
  if (field === 'blocks' || field === 'blocked_by' || field === 'duplicate') {
    const rel = field.replace(/_/g, ' ');
    return oldValue === '' && newValue
      ? `${actor} marked that this work item ${rel} ${newValue}.`
      : `${actor} removed ${rel} ${oldValue || newValue}.`;
  }
  if (verb && field && newValue) {
    return `${actor} ${verb} ${field.replace(/_/g, ' ')} to ${newValue}.`;
  }
  if (verb && field) {
    return `${actor} ${verb} ${field.replace(/_/g, ' ')}.`;
  }
  if (act?.comment) {
    return `${actor} ${act.comment}`;
  }
  return `${actor} ${verb}.`;
}

function getWorklogDateIso(dateStr?: string | null): string {
  if (!dateStr) {
    return '-';
  }
  return String(dateStr).slice(0, 10);
}

export const IssueActivityWorklogTabs: React.FC<
  IssueActivityWorklogTabsProps
> = ({
  projectId,
  issueId,
  activity,
  comments,
  isActivityLoading = false,
  labels = [],
  subIssues = [],
  onSubmitComment,
  onWorklogChanged,
  initialTab = 'activity',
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

  const [activeTab, setActiveTab] = useState<IssueActivityTabKey>(initialTab);
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [activityFilter, setActivityFilter] =
    useState<ActivityFilterMode>('all');
  const [activityFilterOpen, setActivityFilterOpen] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Worklog tab states
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedSubTickets, setSelectedSubTickets] = useState<string[]>([]);
  const [worklogFilterOpen, setWorklogFilterOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingWorklog, setEditingWorklog] = useState<WorklogItem | null>(
    null,
  );
  const [actionWorklog, setActionWorklog] = useState<WorklogItem | null>(null);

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

  const isWorklogLoading =
    issueWorklogsStatus === StateEnum.loading || loadedIssueId !== issueId;
  const visibleWorklogs = useMemo(
    () => (loadedIssueId === issueId ? issueWorklogs : []),
    [loadedIssueId, issueId, issueWorklogs],
  );
  const hasWorklogFilters =
    selectedTypes.length > 0 || selectedSubTickets.length > 0;

  const memberMap = useMemo(() => {
    const map = new Map<string, { name: string; avatar?: string | null }>();
    workspaceMembers.forEach(wm => {
      if (wm.member?.id) {
        const full = [wm.member.first_name, wm.member.last_name]
          .filter(Boolean)
          .join(' ')
          .trim();
        map.set(wm.member.id, {
          name: full || wm.member.display_name || 'Member',
          avatar: wm.member.avatar_url || wm.member.avatar,
        });
      }
    });
    return map;
  }, [workspaceMembers]);

  // Unified chronological timeline for Activity tab
  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    const items: TimelineEntry[] = [];
    if (activityFilter === 'all' || activityFilter === 'comments') {
      comments.forEach(c => {
        if (!c?.id) {
          return;
        }
        const createdAt = c.created_at || '';
        items.push({
          id: `comment-${c.id}`,
          kind: 'comment',
          createdAt,
          timestamp: createdAt ? new Date(createdAt).getTime() || 0 : 0,
          actorName:
            c.actor_detail?.display_name ||
            c.actor_detail?.first_name ||
            'Member',
          actorAvatar: c.actor_detail?.avatar_url || c.actor_detail?.avatar,
          raw: c,
        });
      });
    }
    if (activityFilter === 'all' || activityFilter === 'updates') {
      activity.forEach(act => {
        if (!act?.id) {
          return;
        }
        const createdAt = act.created_at || '';
        items.push({
          id: `act-${act.id}`,
          kind: 'activity',
          createdAt,
          timestamp: createdAt ? new Date(createdAt).getTime() || 0 : 0,
          actorName:
            act.actor_detail?.display_name ||
            act.actor_detail?.first_name ||
            'Someone',
          actorAvatar: act.actor_detail?.avatar_url || act.actor_detail?.avatar,
          raw: act,
        });
      });
    }
    items.sort((a, b) =>
      sortOrder === 'asc'
        ? a.timestamp - b.timestamp
        : b.timestamp - a.timestamp,
    );
    return items;
  }, [activity, comments, activityFilter, sortOrder]);

  const handleSendComment = async () => {
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) {
      return;
    }
    setSubmittingComment(true);
    try {
      await onSubmitComment(trimmed);
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteWorklog = (item: WorklogItem) => {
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
              onWorklogChanged?.();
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

  const renderActivityIcon = (entry: TimelineEntry) => {
    if (entry.kind === 'comment') {
      return (
        <MemberAvatar
          avatar={entry.actorAvatar}
          name={entry.actorName}
          size={20}
          rounded
        />
      );
    }
    const verb = String(entry.raw?.verb || '').toLowerCase();
    const field = String(entry.raw?.field || '').toLowerCase();
    if (verb === 'created' && !field) {
      return <Layers size={13} color={theme.tertiaryTextColor} />;
    }
    if (field === 'state') {
      return <CircleDot size={13} color={theme.tertiaryTextColor} />;
    }
    if (field === 'reopen' || field === 'is_reopen' || field === 'reopened') {
      return <Repeat size={13} color={theme.tertiaryTextColor} />;
    }
    if (field === 'description') {
      return <MessageSquare size={13} color={theme.tertiaryTextColor} />;
    }
    if (field === 'labels' || field === 'label') {
      return <Tag size={13} color={theme.tertiaryTextColor} />;
    }
    if (
      field === 'relates_to' ||
      field === 'relation' ||
      field === 'blocks' ||
      field === 'blocked_by' ||
      field === 'duplicate'
    ) {
      return <GitBranch size={13} color={theme.tertiaryTextColor} />;
    }
    if (verb === 'added' || verb === 'removed') {
      return <ArrowLeftRight size={13} color={theme.tertiaryTextColor} />;
    }
    return <History size={13} color={theme.tertiaryTextColor} />;
  };

  return (
    <View style={styles.container}>
      {/* Tabs Header Bar (matches timely-fronted Activity | Worklog + actions) */}
      <View
        style={[
          styles.tabBar,
          { borderBottomColor: theme.borderSubtle01Color },
        ]}>
        <View style={styles.tabsLeft}>
          {(
            [
              { key: 'activity', label: 'Activity' },
              { key: 'worklog', label: 'Worklog' },
            ] as const
          ).map(tab => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                activeOpacity={0.75}
                onPress={() => setActiveTab(tab.key)}
                style={styles.tabBtn}>
                <View
                  style={[
                    styles.tabPill,
                    active && {
                      backgroundColor: theme.secondaryBackgroundDefaultColor,
                    },
                  ]}>
                  <CustomText
                    variant="Small"
                    weight={active ? 'Semibold' : 'Medium'}
                    color={
                      active
                        ? theme.primaryTextColor
                        : theme.secondaryTextColor
                    }>
                    {tab.label}
                  </CustomText>
                </View>
                {active ? (
                  <View
                    style={[
                      styles.tabIndicator,
                      { backgroundColor: theme.primaryTextColor },
                    ]}
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.tabActions}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Log work"
            activeOpacity={0.75}
            onPress={() => {
              setEditingWorklog(null);
              setFormOpen(true);
            }}
            style={[
              styles.logWorkBtn,
              {
                backgroundColor: theme.secondaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <Plus size={13} color={theme.primaryTextColor} />
            <CustomText
              variant="XSmall"
              weight="Medium"
              color={theme.primaryTextColor}>
              Log work
            </CustomText>
          </TouchableOpacity>

          {activeTab === 'activity' ? (
            <>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Sort activity"
                onPress={() =>
                  setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))
                }
                style={[
                  styles.iconActionBtn,
                  { backgroundColor: theme.secondaryBackgroundDefaultColor },
                ]}>
                {sortOrder === 'asc' ? (
                  <ArrowUpNarrowWide size={14} color={theme.primaryTextColor} />
                ) : (
                  <ArrowDownWideNarrow
                    size={14}
                    color={theme.primaryTextColor}
                  />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Filter activity"
                onPress={() => setActivityFilterOpen(true)}
                style={[
                  styles.iconActionBtn,
                  { backgroundColor: theme.secondaryBackgroundDefaultColor },
                ]}>
                <ListFilter
                  size={14}
                  color={
                    activityFilter !== 'all'
                      ? theme.primaryColour
                      : theme.primaryTextColor
                  }
                />
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Filter worklogs"
              onPress={() => setWorklogFilterOpen(true)}
              style={[
                styles.iconActionBtn,
                { backgroundColor: theme.secondaryBackgroundDefaultColor },
              ]}>
              <ListFilter
                size={14}
                color={
                  hasWorklogFilters
                    ? theme.primaryColour
                    : theme.primaryTextColor
                }
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* TAB 1: Activity Timeline + Comment Composer */}
      {activeTab === 'activity' ? (
        <View style={styles.tabBody}>
          {isActivityLoading && timelineEntries.length === 0 ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="small" color={theme.primaryColour} />
            </View>
          ) : timelineEntries.length === 0 ? (
            <View style={styles.emptyBox}>
              <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
                {activityFilter === 'comments'
                  ? 'No comments yet.'
                  : activityFilter === 'updates'
                  ? 'No activity updates yet.'
                  : 'No activity yet.'}
              </CustomText>
            </View>
          ) : (
            timelineEntries.map((entry, idx) => {
              const isLast = idx === timelineEntries.length - 1;
              return (
                <View key={entry.id} style={styles.timelineRow}>
                  {/* Vertical timeline rail */}
                  {!isLast ? (
                    <View
                      style={[
                        styles.timelineRail,
                        { backgroundColor: theme.borderSubtle01Color },
                      ]}
                    />
                  ) : null}

                  {/* Icon Node */}
                  <View
                    style={[
                      styles.timelineNode,
                      {
                        borderColor: theme.borderSubtle01Color,
                        backgroundColor: theme.primaryBackgroundDefaultColor,
                      },
                    ]}>
                    {renderActivityIcon(entry)}
                  </View>

                  {/* Entry Content */}
                  <View style={styles.timelineContent}>
                    {entry.kind === 'comment' ? (
                      <>
                        <View style={styles.metaLine}>
                          <CustomText
                            variant="XSmall"
                            weight="Semibold"
                            color={theme.primaryTextColor}>
                            {entry.actorName}
                          </CustomText>
                          <CustomText
                            variant="XSmall"
                            color={theme.tertiaryTextColor}>
                            {'commented'}
                          </CustomText>
                          <View
                            style={[
                              styles.dotSep,
                              { backgroundColor: theme.borderStrong01Color },
                            ]}
                          />
                          <CustomText
                            variant="XSmall"
                            color={theme.tertiaryTextColor}>
                            {formatTimeAgo(entry.createdAt)}
                          </CustomText>
                        </View>
                        <View
                          style={[
                            styles.descBox,
                            {
                              borderColor: theme.borderSubtle01Color,
                              backgroundColor:
                                theme.primaryBackgroundDefaultColor,
                            },
                          ]}>
                          <CustomText
                            variant="Small"
                            color={theme.primaryTextColor}>
                            {stripHtml(entry.raw.comment_html)}
                          </CustomText>
                        </View>
                      </>
                    ) : (
                      (() => {
                        const field = String(entry.raw?.field || '').toLowerCase();
                        const isLabelAct = field === 'labels' || field === 'label';
                        const labelName =
                          String(entry.raw?.old_value || '').trim() === ''
                            ? String(entry.raw?.new_value || '').trim()
                            : String(entry.raw?.old_value || '').trim();
                        const labelId =
                          String(entry.raw?.old_value || '').trim() === ''
                            ? entry.raw?.new_identifier
                            : entry.raw?.old_identifier;
                        const labelColor =
                          labels.find(l => l.id === labelId || l.name === labelName)
                            ?.color || '#EAB308';

                        return (
                          <View style={styles.activityTextRow}>
                            <CustomText
                              variant="XSmall"
                              color={theme.primaryTextColor}
                              style={styles.activitySentence}>
                              {formatActivitySentence(entry.raw)}
                            </CustomText>
                            {isLabelAct && labelName ? (
                              <View
                                style={[
                                  styles.labelChip,
                                  {
                                    borderColor: theme.borderSubtle01Color,
                                    backgroundColor:
                                      theme.secondaryBackgroundDefaultColor,
                                  },
                                ]}>
                                <View
                                  style={[
                                    styles.labelDot,
                                    { backgroundColor: labelColor },
                                  ]}
                                />
                                <CustomText
                                  variant="XSmall"
                                  weight="Medium"
                                  color={theme.primaryTextColor}>
                                  {labelName}
                                </CustomText>
                              </View>
                            ) : null}
                            <CustomText
                              variant="XSmall"
                              color={theme.tertiaryTextColor}>
                              {`·  ${formatTimeAgo(entry.createdAt)}`}
                            </CustomText>
                          </View>
                        );
                      })()
                    )}
                  </View>
                </View>
              );
            })
          )}

          {/* Comment Composer */}
          <View
            style={[
              styles.commentBox,
              {
                borderColor: theme.borderSubtle01Color,
                backgroundColor: theme.primaryBackgroundDefaultColor,
              },
            ]}>
            <TextInput
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Add comment..."
              placeholderTextColor={theme.placeholderTextColor}
              style={[styles.commentInput, { color: theme.primaryTextColor }]}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Send comment"
              disabled={submittingComment || !commentText.trim()}
              onPress={handleSendComment}>
              <Send
                size={18}
                color={
                  commentText.trim()
                    ? theme.primaryColour
                    : theme.placeholderTextColor
                }
              />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* TAB 2: Worklog Timeline (matches timely-fronted WorklogBlock screenshot) */
        <View style={styles.tabBody}>
          {isWorklogLoading ? (
            <View style={styles.emptyBox}>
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
              <Timer size={22} color={theme.tertiaryTextColor} />
              <CustomText variant="XSmall" color={theme.tertiaryTextColor}>
                {hasWorklogFilters
                  ? 'No worklogs match the selected filters.'
                  : 'No worklogs yet. Tap to log work.'}
              </CustomText>
            </TouchableOpacity>
          ) : (
            visibleWorklogs.map((item, idx) => {
              const isLast = idx === visibleWorklogs.length - 1;
              const isCreator =
                Boolean(currentUserId) && item.created_by === currentUserId;
              const memberMeta = item.created_by
                ? memberMap.get(item.created_by)
                : undefined;
              const fullName = [item.user?.first_name, item.user?.last_name]
                .filter(Boolean)
                .join(' ')
                .trim();
              const userName =
                fullName ||
                memberMeta?.name ||
                item.user?.display_name ||
                item.user_name ||
                'Member';
              const duration = formatWorklogDuration(
                item.hours,
                item.minutes,
                '0m',
              );
              const typeMeta = getWorklogTypeMeta(item.worklog_type);
              const TypeIcon = typeMeta.icon;
              const descText =
                extractWorklogDescriptionText(item.description) ||
                item.title ||
                '';

              return (
                <View key={item.id} style={styles.timelineRow}>
                  {!isLast ? (
                    <View
                      style={[
                        styles.timelineRail,
                        { backgroundColor: theme.borderSubtle01Color },
                      ]}
                    />
                  ) : null}

                  <View
                    style={[
                      styles.timelineNode,
                      {
                        borderColor: theme.borderSubtle01Color,
                        backgroundColor: theme.primaryBackgroundDefaultColor,
                      },
                    ]}>
                    <Timer size={14} color={theme.tertiaryTextColor} />
                  </View>

                  <View style={styles.timelineContent}>
                    {/* Line 1: Author logged Xm · timeAgo + Actions */}
                    <View style={styles.wlHeaderLine}>
                      <CustomText
                        variant="XSmall"
                        numberOfLines={1}
                        style={styles.wlHeaderText}>
                        <CustomText
                          variant="XSmall"
                          weight="Semibold"
                          color={theme.primaryTextColor}>
                          {userName}
                        </CustomText>
                        <CustomText
                          variant="XSmall"
                          color={theme.secondaryTextColor}>
                          {' logged '}
                        </CustomText>
                        <CustomText
                          variant="XSmall"
                          weight="Semibold"
                          color={theme.primaryTextColor}>
                          {duration}
                        </CustomText>
                        {item.created_at ? (
                          <CustomText
                            variant="XSmall"
                            color={theme.tertiaryTextColor}>
                            {`  ·  ${formatTimeAgo(item.created_at)}`}
                          </CustomText>
                        ) : null}
                      </CustomText>

                      {isCreator ? (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Worklog item actions"
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          onPress={() => setActionWorklog(item)}>
                          <MoreHorizontal
                            size={16}
                            color={theme.tertiaryTextColor}
                          />
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    {/* Line 2: Type chip + Date chip + Optional Sub-ticket chip */}
                    <View style={styles.wlPillsRow}>
                      <View
                        style={[
                          styles.wlPill,
                          {
                            borderColor: theme.borderSubtle01Color,
                            backgroundColor:
                              theme.primaryBackgroundDefaultColor,
                          },
                        ]}>
                        <TypeIcon size={12} color={typeMeta.color} />
                        <CustomText
                          variant="XSmall"
                          color={theme.secondaryTextColor}>
                          {item.worklog_type ? typeMeta.title : 'Other'}
                        </CustomText>
                      </View>

                      <View
                        style={[
                          styles.wlPill,
                          {
                            borderColor: theme.borderSubtle01Color,
                            backgroundColor:
                              theme.primaryBackgroundDefaultColor,
                          },
                        ]}>
                        <CalendarFold
                          size={12}
                          color={theme.tertiaryTextColor}
                        />
                        <CustomText
                          variant="XSmall"
                          color={theme.secondaryTextColor}>
                          {getWorklogDateIso(item.date)}
                        </CustomText>
                      </View>

                      {selectedSubTickets.length > 0 &&
                      item.issue_identifier ? (
                        <View
                          style={[
                            styles.wlPill,
                            {
                              borderColor: theme.borderSubtle01Color,
                              backgroundColor:
                                theme.secondaryBackgroundDefaultColor,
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

                    {/* Line 3: Bordered description box */}
                    {descText ? (
                      <View
                        style={[
                          styles.descBox,
                          {
                            borderColor: theme.borderSubtle01Color,
                            backgroundColor:
                              theme.primaryBackgroundDefaultColor,
                          },
                        ]}>
                        <CustomText
                          variant="Small"
                          color={theme.primaryTextColor}>
                          {descText}
                        </CustomText>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* Activity Filter Sheet */}
      <AppBottomSheet
        visible={activityFilterOpen}
        onClose={() => setActivityFilterOpen(false)}
        title="Filter activity"
        snapPoints={['40%']}>
        {(
          [
            { key: 'all', label: 'All activity', Icon: Layers },
            { key: 'comments', label: 'Comments only', Icon: MessageSquare },
            { key: 'updates', label: 'Updates only', Icon: History },
          ] as const
        ).map(opt => {
          const active = activityFilter === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => {
                setActivityFilter(opt.key);
                setActivityFilterOpen(false);
              }}
              style={[
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetLeft}>
                <opt.Icon size={16} color={theme.tertiaryTextColor} />
                <CustomText variant="Small">{opt.label}</CustomText>
              </View>
              {active ? (
                <Check size={16} color={theme.primaryColour} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>

      {/* Worklog Filter Sheet */}
      <AppBottomSheet
        visible={worklogFilterOpen}
        onClose={() => setWorklogFilterOpen(false)}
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
                styles.sheetRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <View style={styles.sheetLeft}>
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
                    styles.sheetRow,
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

        {hasWorklogFilters ? (
          <TouchableOpacity
            onPress={() => {
              setSelectedTypes([]);
              setSelectedSubTickets([]);
              setWorklogFilterOpen(false);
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

      {/* Worklog Item Quick Actions (Edit / Delete for creator) */}
      <AppBottomSheet
        visible={Boolean(actionWorklog)}
        onClose={() => setActionWorklog(null)}
        title="Worklog actions"
        snapPoints={['32%']}>
        <TouchableOpacity
          onPress={() => {
            const target = actionWorklog;
            setActionWorklog(null);
            if (target) {
              setEditingWorklog(target);
              setFormOpen(true);
            }
          }}
          style={[
            styles.sheetRow,
            { borderBottomColor: theme.borderSubtle01Color },
          ]}>
          <View style={styles.sheetLeft}>
            <Pencil size={16} color={theme.primaryTextColor} />
            <CustomText variant="Small" weight="Medium">
              Edit
            </CustomText>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            const target = actionWorklog;
            setActionWorklog(null);
            if (target) {
              handleDeleteWorklog(target);
            }
          }}
          style={[
            styles.sheetRow,
            { borderBottomColor: theme.borderSubtle01Color },
          ]}>
          <View style={styles.sheetLeft}>
            <Trash2 size={16} color={theme.textErrorColor} />
            <CustomText
              variant="Small"
              weight="Medium"
              color={theme.textErrorColor}>
              Delete
            </CustomText>
          </View>
        </TouchableOpacity>
      </AppBottomSheet>

      {/* Create / Edit Ticket Worklog Sheet */}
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
          setActiveTab('worklog');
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
          onWorklogChanged?.();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
  },
  flex: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 0,
    gap: 8,
  },
  tabsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tabBtn: {
    position: 'relative',
    paddingBottom: 8,
  },
  tabPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  tabIndicator: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 0,
    height: 2,
    borderRadius: 1,
  },
  tabActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 8,
  },
  logWorkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  iconActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBody: {
    paddingTop: 14,
  },
  timelineRow: {
    position: 'relative',
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 14,
  },
  timelineRail: {
    position: 'absolute',
    left: 13,
    top: 28,
    bottom: 0,
    width: 1.5,
  },
  timelineNode: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  timelineContent: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  metaLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    minHeight: 24,
  },
  dotSep: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  activityTextRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    minHeight: 28,
  },
  activitySentence: {
    lineHeight: 18,
  },
  labelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  labelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  wlHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 24,
  },
  wlHeaderText: {
    flex: 1,
    lineHeight: 18,
  },
  wlPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  wlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  descBox: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  emptyBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  commentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    marginTop: 6,
  },
  commentInput: {
    flex: 1,
    fontSize: 14,
    marginRight: 8,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterHeading: {
    marginBottom: 6,
  },
  mt14: {
    marginTop: 14,
  },
  clearBtn: {
    alignItems: 'center',
    paddingVertical: 14,
  },
});
