import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Eye, Link2, Pencil, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import type { WorklogItem } from '../../types/models';
import { AppBottomSheet } from '../AppBottomSheet';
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
      icon: <Eye size={18} color={theme.primaryTextColor} />,
      visible: true,
      onPress: () => {
        onClose();
        onViewDetails(worklog);
      },
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: <Pencil size={18} color={theme.primaryTextColor} />,
      visible: canModify,
      onPress: () => {
        onClose();
        onEdit(worklog);
      },
    },
    {
      key: 'copy-link',
      label: 'Copy link',
      icon: <Link2 size={18} color={theme.primaryTextColor} />,
      visible: true,
      onPress: () => {
        onClose();
        onCopyLink(worklog);
      },
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: <Trash2 size={18} color={theme.textErrorColor} />,
      danger: true,
      visible: canModify,
      onPress: () => {
        onClose();
        onDelete(worklog);
      },
    },
  ];

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Worklog actions"
      snapPoints={['40%']}>
      {actions
        .filter(item => item.visible)
        .map(item => (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.7}
            onPress={item.onPress}
            style={[
              styles.row,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <View style={styles.iconWrap}>{item.icon}</View>
            <CustomText
              variant="Small"
              weight="Medium"
              color={
                item.danger ? theme.textErrorColor : theme.primaryTextColor
              }>
              {item.label}
            </CustomText>
          </TouchableOpacity>
        ))}
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 24,
    alignItems: 'center',
  },
});
