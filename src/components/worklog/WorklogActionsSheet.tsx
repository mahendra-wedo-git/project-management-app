import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Eye, Link2, Pencil, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { BorderRadius } from '../../theme/tokens';
import type { WorklogItem } from '../../types/models';
import { AppBottomSheet } from '../AppBottomSheet';
import { getSheetCardSurface } from '../BottomSheetPrimitives';
import { CustomText } from '../CustomText';

interface WorklogActionsSheetProps {
  visible: boolean;
  worklog: WorklogItem | null;
  canModify: boolean;
  onClose: () => void;
  onViewDetails: (worklog: WorklogItem) => void;
  onEdit: (worklog: WorklogItem) => void;
  onCopyLink: (worklog: WorklogItem) => void;
  onDelete: (worklog: WorklogItem) => void;
}

export const WorklogActionsSheet: React.FC<WorklogActionsSheetProps> = ({
  visible,
  worklog,
  canModify,
  onClose,
  onViewDetails,
  onEdit,
  onCopyLink,
  onDelete,
}) => {
  const theme = useTheme();

  if (!worklog) {
    return null;
  }

  const actions: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    danger?: boolean;
    visible: boolean;
    onPress: () => void;
  }> = [
    {
      key: 'view',
      label: 'View details',
      icon: <Eye size={17} color={theme.primaryTextColor} />,
      visible: true,
      onPress: () => {
        onClose();
        onViewDetails(worklog);
      },
    },
    {
      key: 'edit',
      label: 'Edit worklog',
      icon: <Pencil size={17} color={theme.primaryTextColor} />,
      visible: canModify,
      onPress: () => {
        onClose();
        onEdit(worklog);
      },
    },
    {
      key: 'copy-link',
      label: 'Copy link',
      icon: <Link2 size={17} color={theme.primaryTextColor} />,
      visible: true,
      onPress: () => {
        onClose();
        onCopyLink(worklog);
      },
    },
    {
      key: 'delete',
      label: 'Delete worklog',
      icon: <Trash2 size={17} color={theme.textErrorColor} />,
      danger: true,
      visible: canModify,
      onPress: () => {
        onClose();
        onDelete(worklog);
      },
    },
  ];

  const visibleActions = actions.filter(item => item.visible);

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Worklog actions"
      snapPoints={['44%']}
      scrollable={false}>
      <View
        style={[
          styles.cardGroup,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        {visibleActions.map((item, idx) => {
          const isLast = idx === visibleActions.length - 1;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.72}
              onPress={item.onPress}
              style={[
                styles.row,
                !isLast && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: item.danger
                      ? theme.isDark
                        ? 'rgba(220, 62, 62, 0.16)'
                        : 'rgba(220, 62, 62, 0.08)'
                      : theme.isDark
                      ? 'rgba(255, 255, 255, 0.07)'
                      : '#F1F5F9',
                  },
                ]}>
                {item.icon}
              </View>
              <CustomText
                variant="Medium"
                weight="Medium"
                color={
                  item.danger ? theme.textErrorColor : theme.primaryTextColor
                }>
                {item.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  cardGroup: {
    borderRadius: BorderRadius.sheetInner,
    paddingHorizontal: 14,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
