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

  return (
    <View
      style={[
        styles.badge,
        compact && styles.badgeCompact,
        {
          borderColor: theme.borderSubtle01Color,
          backgroundColor: theme.secondaryBackgroundDefaultColor,
        },
      ]}>
      <Icon size={compact ? 12 : 14} color={meta.color} />
      <CustomText
        variant="XSmall"
        weight="Medium"
        numberOfLines={1}
        color={theme.primaryTextColor}
        style={styles.label}>
        {type ? meta.title : 'No type'}
      </CustomText>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 5,
    maxWidth: '100%',
  },
  badgeCompact: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    gap: 4,
  },
  label: {
    flexShrink: 1,
  },
});
