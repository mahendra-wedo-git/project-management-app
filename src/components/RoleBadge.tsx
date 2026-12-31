import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import {
  WORKSPACE_ROLE_LEVELS,
  workspaceRoleLabel,
} from '../utils/issueNormalizer';
import { CustomText } from './CustomText';

interface RoleBadgeProps {
  role?: number | string | null;
  suspended?: boolean;
  showChevron?: boolean;
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({
  role,
  suspended = false,
  showChevron = false,
}) => {
  const theme = useTheme();
  const roleCode = Number(role ?? 0);

  let bgColor: string;
  let borderColor: string;
  let textColor: string;

  if (suspended) {
    bgColor = theme.isDark
      ? 'rgba(220, 62, 62, 0.16)'
      : theme.errorBackgroundColor;
    borderColor = theme.borderErrorColor;
    textColor = theme.textErrorColor;
  } else if (roleCode === WORKSPACE_ROLE_LEVELS.ADMIN) {
    bgColor = theme.isDark
      ? 'rgba(124, 58, 237, 0.22)'
      : 'rgba(124, 58, 237, 0.10)';
    borderColor = theme.isDark
      ? 'rgba(167, 139, 250, 0.38)'
      : 'rgba(124, 58, 237, 0.24)';
    textColor = theme.isDark ? '#C4B5FD' : '#6D28D9';
  } else if (roleCode === WORKSPACE_ROLE_LEVELS.MANAGER) {
    bgColor = theme.secondaryBackgroundActiveColor;
    borderColor = theme.borderPrimaryColor;
    textColor = theme.textPrimaryAccentColor;
  } else if (roleCode === WORKSPACE_ROLE_LEVELS.TEAM_LEAD) {
    bgColor = theme.isDark
      ? 'rgba(8, 145, 178, 0.22)'
      : 'rgba(8, 145, 178, 0.10)';
    borderColor = theme.isDark
      ? 'rgba(103, 232, 249, 0.35)'
      : 'rgba(8, 145, 178, 0.24)';
    textColor = theme.isDark ? '#67E8F9' : '#0E7490';
  } else if (roleCode === WORKSPACE_ROLE_LEVELS.INTERN) {
    bgColor = theme.isDark
      ? 'rgba(217, 119, 6, 0.22)'
      : 'rgba(217, 119, 6, 0.10)';
    borderColor = theme.isDark
      ? 'rgba(252, 211, 77, 0.36)'
      : 'rgba(217, 119, 6, 0.24)';
    textColor = theme.isDark ? '#FCD34D' : '#B45309';
  } else {
    bgColor = theme.isDark
      ? theme.tertiaryBackgroundDefaultColor
      : theme.secondaryBackgroundDefaultColor;
    borderColor = theme.borderSubtle01Color;
    textColor = theme.secondaryTextColor;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bgColor, borderColor }]}>
      <CustomText
        variant="XSmall"
        fontSize={11}
        weight="Semibold"
        overrideColor
        color={textColor}
        numberOfLines={1}>
        {suspended ? 'Suspended' : workspaceRoleLabel(roleCode)}
      </CustomText>
      {showChevron && !suspended ? (
        <ChevronDown size={11.5} strokeWidth={2.3} color={textColor} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
