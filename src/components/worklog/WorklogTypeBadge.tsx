import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../store/hooks';
import { getWorklogTypeMeta } from '../../utils/worklogHelper';
import { CustomText } from '../CustomText';

interface WorklogTypeBadgeProps {
  type?: string | null;
  compact?: boolean;
}

export const WorklogTypeBadge: React.FC<WorklogTypeBadgeProps> = ({
  type,
  compact = false,
}) => {
  const theme = useTheme();
  const meta = getWorklogTypeMeta(type);
  const Icon = meta.icon;
  const hasType = Boolean(type);

  const bgColor = hasType
    ? `${meta.color}${theme.isDark ? '24' : '14'}`
    : theme.isDark
      ? theme.tertiaryBackgroundDefaultColor
      : theme.secondaryBackgroundDefaultColor;
  const borderColor = hasType
    ? `${meta.color}${theme.isDark ? '42' : '2E'}`
    : theme.borderSubtle01Color;
  const iconColor = hasType ? meta.color : theme.tertiaryTextColor;

  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        {
          borderColor,
          backgroundColor: bgColor,
        },
      ]}>
      <Icon size={compact ? 12 : 13} strokeWidth={2.1} color={iconColor} />
      <CustomText
        variant="XSmall"
        fontSize={compact ? 11 : 12}
        weight="Semibold"
        numberOfLines={1}
        color={hasType ? theme.primaryTextColor : theme.secondaryTextColor}
        style={styles.label}>
        {hasType ? meta.title : 'No type'}
      </CustomText>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    gap: 5,
    maxWidth: '100%',
  },
  badgeCompact: {
    paddingHorizontal: 8.5,
    paddingVertical: 3.5,
    gap: 4.5,
  },
  label: {
    flexShrink: 1,
    letterSpacing: -0.1,
  },
});
