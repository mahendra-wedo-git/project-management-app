import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AlertCircle,
  Ban,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from 'lucide-react-native';
import { SvgAssets } from '../assets';
import { useTheme } from '../store/hooks';

export const StateGroupIcon: React.FC<{
  group?: string | null;
  color?: string | null;
  size?: number;
}> = ({ group, color, size = 16 }) => {
  const g = (group ?? 'backlog').toLowerCase();
  const c =
    color ||
    (g === 'backlog'
      ? '#A3A3A3'
      : g === 'unstarted'
      ? '#3A3A3A'
      : g === 'started' || g === 'in_progress'
      ? '#F59E0B'
      : g === 'completed' || g === 'done'
      ? '#16A34A'
      : '#DC2626');

  if (g === 'unstarted') {
    return <SvgAssets.unstarted width={size} height={size} color={c} />;
  }
  if (g === 'started' || g === 'in_progress') {
    return <SvgAssets.inProgress width={size} height={size} color={c} />;
  }
  if (g === 'completed' || g === 'done') {
    return <SvgAssets.done width={size} height={size} color={c} />;
  }
  if (g === 'cancelled') {
    return <SvgAssets.cancelled width={size} height={size} color={c} />;
  }
  return <SvgAssets.circle width={size} height={size} color={c} />;
};

export const PriorityBadge: React.FC<{
  priority?: string | null;
  size?: number;
}> = ({ priority, size = 28 }) => {
  const theme = useTheme();
  const p = (priority ?? 'none').toLowerCase();
  const isUrgent = p === 'urgent';

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderColor: theme.borderSubtle01Color,
          backgroundColor: isUrgent ? '#EF4444' : 'transparent',
        },
      ]}>
      {p === 'urgent' ? (
        <AlertCircle size={16} color="#FFFFFF" />
      ) : p === 'high' ? (
        <SignalHigh size={16} color="rgba(249, 115, 23, 1)" />
      ) : p === 'medium' ? (
        <SignalMedium size={16} color="rgba(234, 179, 9, 1)" />
      ) : p === 'low' ? (
        <SignalLow size={16} color="rgba(34, 197, 94, 1)" />
      ) : (
        <Ban size={15} color={theme.tertiaryTextColor} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
