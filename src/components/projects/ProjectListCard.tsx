import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Check,
  Link2,
  Lock,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Star,
  Tag,
  Users,
} from 'lucide-react-native';
import { getBaseApi, resolveAssetUrl } from '../../api/endpoints';
import { authHeaders } from '../../api/httpClient';
import { useTheme } from '../../store/hooks';
import { BorderRadius, BorderWidth, Shadows } from '../../theme/tokens';
import type {
  LabelItem,
  MemberUser,
  ProjectModel,
  StateItem,
  WorkspaceMember,
} from '../../types/models';
import { formatReactionEmoji } from '../../utils/htmlUtils';
import { formatShortDate } from '../../utils/timeManager';
import { AnimatedScalePressable } from '../AnimatedListPrimitives';
import { MemberAvatar, MemberAvatarStack } from '../Avatar';
import { CustomButton } from '../CustomButton';
import { CustomText } from '../CustomText';
import { ShimmerBox } from '../ShimmerLoader';
import { StateGroupIcon } from '../StateAndPriorityIcons';

export interface ProjectDisplayProps {
  state: boolean;
  priority: boolean;
  lead: boolean;
  labels: boolean;
  date: boolean;
}

export const DEFAULT_PROJECT_DISPLAY_PROPS: ProjectDisplayProps = {
  state: true,
  priority: true,
  lead: true,
  labels: true,
  date: true,
};

interface ProjectListCardProps {
  project: ProjectModel;
  workspaceSlug: string;
  webUrl: string;
  states: StateItem[];
  labels: LabelItem[];
  workspaceMembers: WorkspaceMember[];
  showWorkflowProperties: boolean;
  displayProps: ProjectDisplayProps;
  canEdit: boolean;
  joining?: boolean;
  onPress: () => void;
  onToggleFavorite: () => void;
  onJoinPress: () => void;
  onEditField?: (field: 'state' | 'priority' | 'lead' | 'labels') => void;
}

function capitalize(value?: string | null): string {
  const s = String(value ?? 'none').trim();
  if (!s) return 'None';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function renderPriorityIcon(priority?: string | null, fallbackColor?: string) {
  const p = String(priority ?? 'none').toLowerCase();
  if (p === 'urgent') return <AlertCircle size={13} color="#EF4444" />;
  if (p === 'high') return <SignalHigh size={13} color="#F97316" />;
  if (p === 'medium') return <SignalMedium size={13} color="#EAB308" />;
  if (p === 'low') return <SignalLow size={13} color="#22C55E" />;
  return <Ban size={12} color={fallbackColor ?? '#737373'} />;
}

export const ProjectCardSkeleton: React.FC = () => {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.card,
        Shadows.raised100,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      <ShimmerBox height={114} width="100%" borderRadius={0} />
      <View style={styles.body}>
        <View style={styles.chipsRow}>
          <ShimmerBox height={26} width={96} borderRadius={6} />
          <ShimmerBox height={26} width={72} borderRadius={6} />
          <ShimmerBox height={26} width={32} borderRadius={6} />
          <ShimmerBox height={26} width={78} borderRadius={6} />
        </View>
        <ShimmerBox
          height={26}
          width={148}
          borderRadius={6}
          style={styles.dateSkeleton}
        />
        <View style={styles.footer}>
          <ShimmerBox height={13} width={120} borderRadius={4} />
          <ShimmerBox height={24} width={76} borderRadius={12} />
        </View>
      </View>
    </View>
  );
};

export const ProjectListCard: React.FC<ProjectListCardProps> = ({
  project,
  workspaceSlug,
  webUrl,
  states,
  labels,
  workspaceMembers,
  showWorkflowProperties,
  displayProps,
  canEdit,
  joining = false,
  onPress,
  onToggleFavorite,
  onJoinPress,
  onEditField,
}) => {
  const theme = useTheme();
  const rawCover = (project.cover_image_url || project.cover_image || '').trim();

  const coverSources = useMemo(() => {
    if (!rawCover) return [];
    const list: Array<{ uri: string; headers?: Record<string, string> }> = [];
    const base = getBaseApi();
    const cleanWeb = webUrl.endsWith('/') ? webUrl.slice(0, -1) : webUrl;
    const resolved = resolveAssetUrl(rawCover);

    if (resolved) {
      if (resolved.startsWith(base)) {
        const hdrs = authHeaders();
        if (Object.keys(hdrs).length > 0) {
          list.push({ uri: resolved, headers: hdrs });
        }
      }
      list.push({ uri: resolved });
    }
    if (rawCover.startsWith('/') && cleanWeb) {
      const webCandidate = `${cleanWeb}${rawCover}`;
      if (!list.some(item => item.uri === webCandidate)) {
        list.push({ uri: webCandidate });
      }
    }
    return list;
  }, [rawCover, webUrl]);

  const [coverAttemptIdx, setCoverAttemptIdx] = useState(0);

  useEffect(() => {
    setCoverAttemptIdx(0);
  }, [rawCover]);

  const coverSource = coverSources[coverAttemptIdx] ?? null;

  const emojiChar = useMemo(() => {
    const emojiRaw =
      project.logo_props?.in_use === 'emoji'
        ? project.logo_props?.emoji?.value || project.emoji
        : project.emoji || project.logo_props?.emoji?.value;
    if (!emojiRaw) return '';
    return formatReactionEmoji(String(emojiRaw));
  }, [project.emoji, project.logo_props]);

  const memberLookup = useMemo(() => {
    const map = new Map<string, MemberUser>();
    for (const m of workspaceMembers) {
      if (m?.member?.id) {
        map.set(m.member.id, m.member);
      }
    }
    return map;
  }, [workspaceMembers]);

  const resolvedMembers = useMemo<Array<Partial<MemberUser>>>(() => {
    const rawIds = Array.isArray(project.members) ? project.members : [];
    const list: Array<Partial<MemberUser>> = [];
    for (const entry of rawIds) {
      if (entry && typeof entry === 'object' && entry.id) {
        list.push(entry);
      } else if (typeof entry === 'string') {
        const matched = memberLookup.get(entry);
        list.push(matched ?? { id: entry, display_name: 'Member' });
      }
    }
    return list;
  }, [project.members, memberLookup]);

  const projectState = useMemo(() => {
    const rawState = project.state as any;
    if (rawState && typeof rawState === 'object' && rawState.id) {
      return (states.find(s => s.id === rawState.id) ?? rawState) as StateItem;
    }
    return states.find(s => s.id === rawState) ?? null;
  }, [states, project.state]);

  const leadMember = useMemo<MemberUser | null>(() => {
    const raw = project.project_lead as any;
    if (!raw) return null;
    const rawId = typeof raw === 'string' ? raw : String(raw.id ?? '');
    const fromWorkspace = rawId ? memberLookup.get(rawId) ?? null : null;
    if (typeof raw === 'object') {
      return {
        ...(fromWorkspace ?? {}),
        ...raw,
        avatar: raw.avatar_url || raw.avatar || fromWorkspace?.avatar_url || fromWorkspace?.avatar || '',
        avatar_url: raw.avatar_url || raw.avatar || fromWorkspace?.avatar_url || fromWorkspace?.avatar || '',
      } as MemberUser;
    }
    return fromWorkspace;
  }, [project.project_lead, memberLookup]);

  const projectLabels = useMemo<LabelItem[]>(() => {
    const ids: string[] = Array.isArray(project.label_ids)
      ? project.label_ids
      : Array.isArray(project.labels)
      ? project.labels
      : [];
    return ids
      .map(id => labels.find(l => l.id === id))
      .filter((l): l is LabelItem => Boolean(l));
  }, [project.label_ids, project.labels, labels]);

  const handleShareLink = () => {
    const cleanBase = webUrl.endsWith('/') ? webUrl.slice(0, -1) : webUrl;
    const url = `${cleanBase}/${workspaceSlug}/projects/${project.id}/issues`;
    Share.share({
      message: `${project.name} - ${url}`,
      url,
    }).catch(() => {});
  };

  const startLabel = project.startdate
    ? formatShortDate(project.startdate)
    : 'Start';
  const deadlineLabel = project.deadline
    ? formatShortDate(project.deadline)
    : 'Deadline';

  return (
    <AnimatedScalePressable
      scaleTo={0.975}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderColor: theme.borderSubtle01Color,
        },
      ]}>
      {/* Cover Banner */}
      <View style={styles.coverWrap}>
        {coverSource ? (
          <Image
            key={coverSource.uri}
            source={coverSource}
            resizeMode="cover"
            onError={() => setCoverAttemptIdx(prev => prev + 1)}
            style={styles.coverImage}
          />
        ) : (
          <View style={styles.coverFallback} />
        )}
        <View style={styles.coverOverlay} />

        <View style={styles.coverContent}>
          <View style={styles.coverLeft}>
            <View style={styles.logoGlass}>
              {emojiChar ? (
                <CustomText fontSize={20}>{emojiChar}</CustomText>
              ) : (
                <CustomText
                  variant="Small"
                  weight="Bold"
                  overrideColor
                  color="#FFFFFF">
                  {(project.identifier || project.name || 'P')
                    .slice(0, 2)
                    .toUpperCase()}
                </CustomText>
              )}
            </View>
            <View style={styles.titleCol}>
              <CustomText
                variant="Medium"
                weight="Semibold"
                overrideColor
                color="#FFFFFF"
                numberOfLines={1}>
                {project.name}
              </CustomText>
              <View style={styles.identRow}>
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  overrideColor
                  color="rgba(255,255,255,0.88)"
                  numberOfLines={1}>
                  {project.identifier}
                </CustomText>
                {project.network === 0 ? (
                  <Lock size={11} color="rgba(255,255,255,0.88)" />
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.coverActions}>
            <AnimatedScalePressable
              scaleTo={0.86}
              accessibilityRole="button"
              accessibilityLabel="Share project link"
              onPress={handleShareLink}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={styles.coverActionBtn}>
              <Link2 size={14} color="#FFFFFF" />
            </AnimatedScalePressable>
            <AnimatedScalePressable
              scaleTo={0.86}
              accessibilityRole="button"
              accessibilityLabel="Toggle favorite"
              onPress={onToggleFavorite}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={styles.coverActionBtn}>
              <Star
                size={14}
                color={project.is_favorite ? '#F59E0B' : '#FFFFFF'}
                fill={project.is_favorite ? '#F59E0B' : 'transparent'}
              />
            </AnimatedScalePressable>
          </View>
        </View>
      </View>

      {/* Body */}
      <View style={styles.body}>
        {showWorkflowProperties ? (
          <>
            <View style={styles.chipsRow}>
              {displayProps.state ? (
                <TouchableOpacity
                  disabled={!canEdit}
                  onPress={() => onEditField?.('state')}
                  style={[
                    styles.propChip,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <StateGroupIcon
                    group={projectState?.group ?? 'backlog'}
                    color={projectState?.color}
                    size={13}
                  />
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.primaryTextColor}
                    numberOfLines={1}
                    style={styles.chipTextMax}>
                    {projectState?.name ?? 'State'}
                  </CustomText>
                </TouchableOpacity>
              ) : null}

              {displayProps.priority ? (
                <TouchableOpacity
                  disabled={!canEdit}
                  onPress={() => onEditField?.('priority')}
                  style={[
                    styles.propChip,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  {renderPriorityIcon(
                    project.priority,
                    theme.tertiaryTextColor,
                  )}
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.primaryTextColor}>
                    {capitalize(project.priority)}
                  </CustomText>
                </TouchableOpacity>
              ) : null}

              {displayProps.lead ? (
                <TouchableOpacity
                  disabled={!canEdit}
                  onPress={() => onEditField?.('lead')}
                  style={[
                    leadMember ? styles.leadAvatarBtn : styles.propChip,
                    !leadMember && { borderColor: theme.borderSubtle01Color },
                  ]}>
                  {leadMember ? (
                    <MemberAvatar
                      avatar={leadMember.avatar_url || leadMember.avatar}
                      name={leadMember.display_name || leadMember.email}
                      size={24}
                      rounded
                    />
                  ) : (
                    <Users size={13} color={theme.tertiaryTextColor} />
                  )}
                </TouchableOpacity>
              ) : null}

              {displayProps.labels ? (
                <TouchableOpacity
                  disabled={!canEdit}
                  onPress={() => onEditField?.('labels')}
                  style={[
                    styles.propChip,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  {projectLabels.length > 0 ? (
                    <>
                      <View
                        style={[
                          styles.labelDot,
                          {
                            backgroundColor:
                              projectLabels[0].color || theme.primaryColour,
                          },
                        ]}
                      />
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={theme.primaryTextColor}
                        numberOfLines={1}
                        style={styles.chipTextMax}>
                        {projectLabels.length > 1
                          ? `${projectLabels[0].name} +${projectLabels.length - 1}`
                          : projectLabels[0].name}
                      </CustomText>
                    </>
                  ) : (
                    <>
                      <Tag size={12} color={theme.tertiaryTextColor} />
                      <CustomText
                        variant="XSmall"
                        weight="Medium"
                        color={theme.secondaryTextColor}>
                        Labels
                      </CustomText>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
            </View>

            {displayProps.date ? (
              <View style={styles.dateRow}>
                <View
                  style={[
                    styles.propChip,
                    { borderColor: theme.borderSubtle01Color },
                  ]}>
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.secondaryTextColor}>
                    {startLabel}
                  </CustomText>
                  <ArrowRight size={11} color={theme.secondaryTextColor} />
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    color={theme.secondaryTextColor}>
                    {deadlineLabel}
                  </CustomText>
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statMiniBox,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                Total
              </CustomText>
              <CustomText variant="Small" weight="Bold">
                {String(project.total_issues ?? 0)}
              </CustomText>
            </View>
            <View
              style={[
                styles.statMiniBox,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                Pending
              </CustomText>
              <CustomText variant="Small" weight="Bold">
                {String(
                  (project.backlog_issues ?? 0) +
                    (project.unstarted_issues ?? 0) +
                    (project.started_issues ?? 0),
                )}
              </CustomText>
            </View>
            <View
              style={[
                styles.statMiniBox,
                {
                  backgroundColor: theme.secondaryBackgroundDefaultColor,
                  borderColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                Done
              </CustomText>
              <CustomText variant="Small" weight="Bold">
                {String(project.completed_issues ?? 0)}
              </CustomText>
            </View>
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <CustomText
            variant="XSmall"
            color={theme.placeholderTextColor}
            numberOfLines={1}
            style={styles.createdText}>
            {project.created_at
              ? `Created on ${formatShortDate(project.created_at)}`
              : ''}
          </CustomText>

          <View style={styles.footerRight}>
            {resolvedMembers.length > 0 ? (
              <MemberAvatarStack
                members={resolvedMembers}
                size={22}
                maxVisible={2}
                rounded
              />
            ) : (
              <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                No members
              </CustomText>
            )}

            {project.is_member === false ? (
              <CustomButton
                text="Join"
                loading={joining}
                onPress={onJoinPress}
                style={styles.joinBtn}
              />
            ) : (
              <View style={styles.joinedPill}>
                <Check size={12} color={theme.placeholderTextColor} />
                <CustomText
                  variant="XSmall"
                  color={theme.placeholderTextColor}>
                  Joined
                </CustomText>
              </View>
            )}
          </View>
        </View>
      </View>
    </AnimatedScalePressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: BorderWidth.hairline,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginBottom: 14,
  },
  coverWrap: {
    height: 114,
    width: '100%',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  coverImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  coverFallback: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#1E293B',
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.36)',
  },
  coverContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
  },
  coverLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  logoGlass: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  identRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  coverActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coverActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 14,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  propChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 5,
  },
  leadAvatarBtn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipTextMax: {
    maxWidth: 110,
  },
  labelDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dateRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  dateSkeleton: {
    marginTop: 6,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statMiniBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 8,
  },
  createdText: {
    flexShrink: 1,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  joinedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  joinBtn: {
    width: 64,
    height: 30,
  },
});
