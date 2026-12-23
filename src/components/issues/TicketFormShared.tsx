import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  AlertCircle,
  Ban,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronRight,
  Contrast,
  GitMerge,
  LayoutGrid,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Tag,
  Triangle,
  Users,
  X,
} from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import type {
  CycleItem,
  EstimatePoint,
  LabelItem,
  MemberUser,
  ModuleItem,
  ProjectModel,
  StateItem,
  TicketTypeItem,
} from '../../types/models';
import { formatReactionEmoji } from '../../utils/htmlUtils';
import { getMemberDisplayLabel } from '../../utils/issueNormalizer';
import { formatShortDate } from '../../utils/timeManager';
import { MemberAvatarStack } from '../Avatar';
import { CustomText } from '../CustomText';
import { StateGroupIcon } from '../StateAndPriorityIcons';
import { TicketTypeIcon } from '../TicketTypeIcon';

export type PriorityValue = 'urgent' | 'high' | 'medium' | 'low' | 'none';

export const TICKET_PRIORITIES: Array<{
  key: PriorityValue;
  label: string;
  color: string;
}> = [
  { key: 'urgent', label: 'Urgent', color: '#EF4444' },
  { key: 'high', label: 'High', color: '#F97316' },
  { key: 'medium', label: 'Medium', color: '#EAB308' },
  { key: 'low', label: 'Low', color: '#3B82F6' },
  { key: 'none', label: 'None', color: '#9CA3AF' },
];

export function renderTicketPriorityIcon(
  priority: string,
  fallbackColor: string,
) {
  switch (priority) {
    case 'urgent':
      return <AlertCircle size={14} color="#EF4444" />;
    case 'high':
      return <SignalHigh size={14} color="#F97316" />;
    case 'medium':
      return <SignalMedium size={14} color="#EAB308" />;
    case 'low':
      return <SignalLow size={14} color="#3B82F6" />;
    default:
      return <Ban size={13} color={fallbackColor} />;
  }
}

export function getTicketPriorityLabel(priority: string): string {
  return TICKET_PRIORITIES.find(p => p.key === priority)?.label ?? 'None';
}

export function decodeProjectEmoji(project?: Partial<ProjectModel> | null): string {
  if (!project) return '';
  const raw =
    project.logo_props?.in_use === 'emoji'
      ? project.logo_props?.emoji?.value || project.emoji
      : project.emoji || project.logo_props?.emoji?.value;
  if (!raw) return '';
  return formatReactionEmoji(String(raw));
}

interface TicketContextRowProps {
  project?: Partial<ProjectModel> | null;
  projectFallbackName?: string;
  onProjectPress?: () => void;
  ticketType?: Partial<TicketTypeItem> | null;
  ticketTypeLoading?: boolean;
  ticketTypeSelectable?: boolean;
  onTicketTypePress?: () => void;
}

export const TicketContextRow: React.FC<TicketContextRowProps> = ({
  project,
  projectFallbackName,
  onProjectPress,
  ticketType,
  ticketTypeLoading = false,
  ticketTypeSelectable = false,
  onTicketTypePress,
}) => {
  const theme = useTheme();
  const projectEmoji = decodeProjectEmoji(project);
  const projectName =
    project?.name || project?.identifier || projectFallbackName || 'Project';
  const badgeLetter = (
    project?.identifier ||
    project?.name ||
    projectFallbackName ||
    'P'
  )
    .slice(0, 1)
    .toUpperCase();

  return (
    <View style={styles.breadcrumbRow}>
      <TouchableOpacity
        activeOpacity={onProjectPress ? 0.75 : 1}
        disabled={!onProjectPress}
        onPress={onProjectPress}
        style={[
          styles.contextPill,
          {
            borderColor: theme.borderSubtle01Color,
            backgroundColor: theme.secondaryBackgroundDefaultColor,
          },
        ]}>
        {projectEmoji ? (
          <CustomText fontSize={14}>{projectEmoji}</CustomText>
        ) : (
          <View
            style={[
              styles.projectBadgeFallback,
              { backgroundColor: theme.primaryColour },
            ]}>
            <CustomText
              variant="XSmall"
              weight="Bold"
              overrideColor
              color="#FFFFFF">
              {badgeLetter}
            </CustomText>
          </View>
        )}
        <CustomText
          variant="Small"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}
          style={styles.contextPillText}>
          {projectName}
        </CustomText>
        {onProjectPress ? (
          <ChevronDown size={14} color={theme.tertiaryTextColor} />
        ) : null}
      </TouchableOpacity>

      <ChevronRight size={15} color={theme.tertiaryTextColor} />

      <TouchableOpacity
        activeOpacity={0.75}
        disabled={!ticketTypeSelectable || !onTicketTypePress}
        onPress={onTicketTypePress}
        style={[
          styles.contextPill,
          {
            borderColor: theme.borderSubtle01Color,
            backgroundColor: theme.secondaryBackgroundDefaultColor,
          },
        ]}>
        <TicketTypeIcon ticketType={ticketType} size={12} boxSize={20} />
        <CustomText
          variant="Small"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}
          style={styles.contextPillText}>
          {ticketTypeLoading && !ticketType
            ? 'Loading...'
            : ticketType?.name || 'Task'}
        </CustomText>
        {ticketTypeSelectable ? (
          <ChevronDown size={14} color={theme.tertiaryTextColor} />
        ) : null}
      </TouchableOpacity>
    </View>
  );
};

interface TicketParentTagProps {
  label: string;
  name?: string;
  onPress?: () => void;
  onRemove?: () => void;
}

export const TicketParentTag: React.FC<TicketParentTagProps> = ({
  label,
  name,
  onPress,
  onRemove,
}) => {
  const theme = useTheme();
  return (
    <View style={styles.parentTagRow}>
      <TouchableOpacity
        activeOpacity={onPress ? 0.75 : 1}
        disabled={!onPress}
        onPress={onPress}
        style={[
          styles.parentTag,
          {
            backgroundColor: theme.secondaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
          },
        ]}>
        <GitMerge size={13} color={theme.primaryColour} />
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}
          style={styles.parentTagText}>
          {name ? `${label} · ${name}` : label}
        </CustomText>
        {onRemove ? (
          <TouchableOpacity
            onPress={onRemove}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <X size={13} color={theme.tertiaryTextColor} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    </View>
  );
};

export interface TicketPropertyChipsProps {
  selectedState?: Partial<StateItem> | null;
  priority: string;
  selectedAssignees: MemberUser[];
  selectedLabels: LabelItem[];
  startDate?: string | null;
  targetDate?: string | null;
  showCycle?: boolean;
  selectedCycle?: Partial<CycleItem> | null;
  hasCycleId?: boolean;
  showModules?: boolean;
  selectedModules: Partial<ModuleItem>[];
  showEstimate?: boolean;
  selectedEstimate?: Partial<EstimatePoint> | null;
  parentLabel?: string | null;
  onPressState: () => void;
  onPressPriority: () => void;
  onPressAssignees: () => void;
  onPressLabels: () => void;
  onPressStartDate: () => void;
  onPressDueDate: () => void;
  onPressSprint: () => void;
  onPressModules: () => void;
  onPressEstimate: () => void;
  onPressParent: () => void;
}

export const TicketPropertyChips: React.FC<TicketPropertyChipsProps> = ({
  selectedState,
  priority,
  selectedAssignees,
  selectedLabels,
  startDate,
  targetDate,
  showCycle = true,
  selectedCycle,
  hasCycleId = false,
  showModules = true,
  selectedModules,
  showEstimate = false,
  selectedEstimate,
  parentLabel,
  onPressState,
  onPressPriority,
  onPressAssignees,
  onPressLabels,
  onPressStartDate,
  onPressDueDate,
  onPressSprint,
  onPressModules,
  onPressEstimate,
  onPressParent,
}) => {
  const theme = useTheme();
  const normalizedPriority = priority || 'none';
  const startDateClean = startDate ? startDate.slice(0, 10) : '';
  const targetDateClean = targetDate ? targetDate.slice(0, 10) : '';
  const hasSprint = Boolean(selectedCycle || hasCycleId);

  return (
    <View style={styles.chipsWrap}>
      {/* State */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressState}
        style={[
          styles.propChip,
          {
            borderColor: theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        <StateGroupIcon
          group={selectedState?.group ?? 'unstarted'}
          color={selectedState?.color ?? theme.tertiaryTextColor}
          size={14}
        />
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}>
          {selectedState?.name || 'State'}
        </CustomText>
      </TouchableOpacity>

      {/* Priority */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressPriority}
        style={[
          styles.propChip,
          {
            borderColor:
              normalizedPriority !== 'none'
                ? theme.primaryColour
                : theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        {renderTicketPriorityIcon(normalizedPriority, theme.tertiaryTextColor)}
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}>
          {getTicketPriorityLabel(normalizedPriority)}
        </CustomText>
      </TouchableOpacity>

      {/* Assignees */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressAssignees}
        style={[
          styles.propChip,
          {
            borderColor:
              selectedAssignees.length > 0
                ? theme.primaryColour
                : theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        {selectedAssignees.length > 0 ? (
          <MemberAvatarStack
            members={selectedAssignees}
            maxVisible={2}
            size={16}
            rounded
          />
        ) : (
          <Users size={14} color={theme.tertiaryTextColor} />
        )}
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}
          style={styles.chipTextLimit}>
          {selectedAssignees.length === 0
            ? 'Assignees'
            : selectedAssignees.length === 1
            ? getMemberDisplayLabel(selectedAssignees[0])
            : `${selectedAssignees.length} assignees`}
        </CustomText>
      </TouchableOpacity>

      {/* Labels */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressLabels}
        style={[
          styles.propChip,
          {
            borderColor:
              selectedLabels.length > 0
                ? theme.primaryColour
                : theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        {selectedLabels.length > 0 ? (
          <View
            style={[
              styles.labelDot,
              {
                backgroundColor: selectedLabels[0].color || theme.primaryColour,
              },
            ]}
          />
        ) : (
          <Tag size={14} color={theme.tertiaryTextColor} />
        )}
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}
          style={styles.chipTextLimit}>
          {selectedLabels.length === 0
            ? 'Labels'
            : selectedLabels.length === 1
            ? selectedLabels[0].name
            : `${selectedLabels.length} labels`}
        </CustomText>
      </TouchableOpacity>

      {/* Start date */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressStartDate}
        style={[
          styles.propChip,
          {
            borderColor: startDateClean
              ? theme.primaryColour
              : theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        <CalendarIcon
          size={14}
          color={startDateClean ? theme.primaryColour : theme.tertiaryTextColor}
        />
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}>
          {startDateClean ? formatShortDate(startDateClean) : 'Start date'}
        </CustomText>
      </TouchableOpacity>

      {/* Due date */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressDueDate}
        style={[
          styles.propChip,
          {
            borderColor: targetDateClean
              ? theme.primaryColour
              : theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        <CalendarIcon
          size={14}
          color={
            targetDateClean ? theme.primaryColour : theme.tertiaryTextColor
          }
        />
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}>
          {targetDateClean ? formatShortDate(targetDateClean) : 'Due date'}
        </CustomText>
      </TouchableOpacity>

      {/* Sprint */}
      {showCycle ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onPressSprint}
          style={[
            styles.propChip,
            {
              borderColor: hasSprint
                ? theme.primaryColour
                : theme.borderSubtle01Color,
              backgroundColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <Contrast
            size={14}
            color={hasSprint ? theme.primaryColour : theme.tertiaryTextColor}
          />
          <CustomText
            variant="XSmall"
            weight="Medium"
            color={theme.primaryTextColor}
            numberOfLines={1}
            style={styles.chipTextLimit}>
            {selectedCycle?.name ?? (hasCycleId ? 'Assigned sprint' : 'Sprint')}
          </CustomText>
        </TouchableOpacity>
      ) : null}

      {/* Modules */}
      {showModules ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onPressModules}
          style={[
            styles.propChip,
            {
              borderColor:
                selectedModules.length > 0
                  ? theme.primaryColour
                  : theme.borderSubtle01Color,
              backgroundColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <LayoutGrid
            size={14}
            color={
              selectedModules.length > 0
                ? theme.primaryColour
                : theme.tertiaryTextColor
            }
          />
          <CustomText
            variant="XSmall"
            weight="Medium"
            color={theme.primaryTextColor}
            numberOfLines={1}
            style={styles.chipTextLimit}>
            {selectedModules.length === 0
              ? 'Modules'
              : selectedModules.length === 1
              ? selectedModules[0]?.name || '1 module'
              : `${selectedModules.length} modules`}
          </CustomText>
        </TouchableOpacity>
      ) : null}

      {/* Estimate */}
      {showEstimate ? (
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onPressEstimate}
          style={[
            styles.propChip,
            {
              borderColor: selectedEstimate
                ? theme.primaryColour
                : theme.borderSubtle01Color,
              backgroundColor: theme.primaryBackgroundDefaultColor,
            },
          ]}>
          <Triangle
            size={14}
            color={
              selectedEstimate ? theme.primaryColour : theme.tertiaryTextColor
            }
          />
          <CustomText
            variant="XSmall"
            weight="Medium"
            color={theme.primaryTextColor}>
            {selectedEstimate?.value ?? 'Estimate'}
          </CustomText>
        </TouchableOpacity>
      ) : null}

      {/* Parent */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPressParent}
        style={[
          styles.propChip,
          {
            borderColor: parentLabel
              ? theme.primaryColour
              : theme.borderSubtle01Color,
            backgroundColor: theme.primaryBackgroundDefaultColor,
          },
        ]}>
        <GitMerge
          size={14}
          color={parentLabel ? theme.primaryColour : theme.tertiaryTextColor}
        />
        <CustomText
          variant="XSmall"
          weight="Medium"
          color={theme.primaryTextColor}
          numberOfLines={1}
          style={styles.chipTextLimit}>
          {parentLabel || 'Add parent'}
        </CustomText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: '58%',
  },
  contextPillText: {
    flexShrink: 1,
  },
  projectBadgeFallback: {
    width: 18,
    height: 18,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parentTagRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  parentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    maxWidth: '100%',
  },
  parentTagText: {
    flexShrink: 1,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  propChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipTextLimit: {
    maxWidth: 130,
  },
  labelDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
