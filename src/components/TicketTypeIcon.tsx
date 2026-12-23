import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Bookmark,
  Bug,
  CalendarClock,
  CalendarSync,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Code,
  FileText,
  Flag,
  Flame,
  Layers,
  Lightbulb,
  ListChecks,
  MessageSquare,
  Rocket,
  Shapes,
  Shield,
  Sparkles,
  Star,
  Target,
  Ticket,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import type { TicketTypeItem } from '../types/models';
import { formatReactionEmoji } from '../utils/htmlUtils';
import { CustomText } from './CustomText';

const ICON_MAP: Record<string, LucideIcon> = {
  bookmark: Bookmark,
  bug: Bug,
  calendarclock: CalendarClock,
  calendarsync: CalendarSync,
  circlealert: CircleAlert,
  alertcircle: CircleAlert,
  circlecheck: CircleCheck,
  circlecheckbig: CircleCheck,
  checkcircle: CircleCheck,
  checkcircle2: CircleCheck,
  clipboardlist: ClipboardList,
  code: Code,
  code2: Code,
  filetext: FileText,
  flag: Flag,
  flame: Flame,
  layers: Layers,
  lightbulb: Lightbulb,
  listchecks: ListChecks,
  messagesquare: MessageSquare,
  rocket: Rocket,
  shapes: Shapes,
  shield: Shield,
  sparkles: Sparkles,
  star: Star,
  target: Target,
  ticket: Ticket,
  wrench: Wrench,
  zap: Zap,
};

function normalizeIconKey(rawName?: string | null): string {
  if (!rawName) return '';
  return String(rawName)
    .toLowerCase()
    .replace(/[-_\s]/g, '');
}

function getFallbackByTypeName(name?: string | null): {
  icon: LucideIcon;
  color: string;
} {
  const lower = (name || '').toLowerCase();
  if (lower.includes('bug') || lower.includes('defect')) {
    return { icon: Bug, color: '#EF4444' };
  }
  if (lower.includes('routine') || lower.includes('recurr')) {
    return { icon: CalendarSync, color: '#0D9488' };
  }
  if (lower.includes('task')) {
    return { icon: CircleCheck, color: '#3B82F6' };
  }
  if (lower.includes('feature') || lower.includes('enhance')) {
    return { icon: Sparkles, color: '#8B5CF6' };
  }
  if (lower.includes('story')) {
    return { icon: Bookmark, color: '#10B981' };
  }
  if (lower.includes('epic')) {
    return { icon: Zap, color: '#F59E0B' };
  }
  if (lower.includes('incident') || lower.includes('urgent')) {
    return { icon: Flame, color: '#EF4444' };
  }
  return { icon: CircleCheck, color: '#3B82F6' };
}

function toSoftTint(color: string): string {
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `${trimmed}24`;
  }
  return 'rgba(59, 130, 246, 0.14)';
}

interface TicketTypeIconProps {
  ticketType?: Partial<TicketTypeItem> | null;
  size?: number;
  boxSize?: number;
}

export const TicketTypeIcon: React.FC<TicketTypeIconProps> = ({
  ticketType,
  size = 14,
  boxSize,
}) => {
  const containerSize = boxSize ?? size + 8;
  const logo = ticketType?.logo_props;
  const fallback = getFallbackByTypeName(ticketType?.name);

  if (logo?.in_use === 'emoji' && logo?.emoji?.value) {
    const emoji = formatReactionEmoji(String(logo.emoji.value));
    const bgColor = logo?.emoji?.background_color || toSoftTint(fallback.color);
    return (
      <View
        style={[
          styles.box,
          {
            width: containerSize,
            height: containerSize,
            backgroundColor: bgColor,
          },
        ]}>
        <CustomText fontSize={size}>{emoji}</CustomText>
      </View>
    );
  }

  const iconKey =
    logo?.in_use === 'icon' ? normalizeIconKey(logo?.icon?.name) : '';
  const IconComp = ICON_MAP[iconKey] ?? fallback.icon;
  const iconColor =
    logo?.icon?.color ||
    (typeof ticketType?.color === 'string' && ticketType.color) ||
    fallback.color;
  const bgColor = logo?.icon?.background_color || toSoftTint(iconColor);

  return (
    <View
      style={[
        styles.box,
        {
          width: containerSize,
          height: containerSize,
          backgroundColor: bgColor,
        },
      ]}>
      <IconComp size={size} color={iconColor} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
