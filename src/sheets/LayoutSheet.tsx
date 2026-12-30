import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  Calendar,
  Check,
  Columns3,
  List,
  Table2,
} from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { getSheetCardSurface } from '../components/BottomSheetPrimitives';
import { CustomText } from '../components/CustomText';
import { useTheme } from '../store/hooks';
import { BorderRadius } from '../theme/tokens';
import { ProjectView } from '../types/enums';

interface LayoutSheetProps {
  visible: boolean;
  onClose: () => void;
  currentView: ProjectView;
  onSelect: (view: ProjectView) => void;
}

const LAYOUT_OPTIONS: Array<{
  label: string;
  description: string;
  value: ProjectView;
  Icon: typeof Columns3;
}> = [
  {
    label: 'Kanban View',
    description: 'Visual columns grouped by status',
    value: ProjectView.kanban,
    Icon: Columns3,
  },
  {
    label: 'List View',
    description: 'Compact scannable issue rows',
    value: ProjectView.list,
    Icon: List,
  },
  {
    label: 'Calendar View',
    description: 'Schedule issues by target date',
    value: ProjectView.calendar,
    Icon: Calendar,
  },
  {
    label: 'Spreadsheet View',
    description: 'Dense tabular grid of properties',
    value: ProjectView.spreadsheet,
    Icon: Table2,
  },
];

export const LayoutSheet: React.FC<LayoutSheetProps> = ({
  visible,
  onClose,
  currentView,
  onSelect,
}) => {
  const theme = useTheme();

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Layout"
      subtitle="Choose how issues are displayed."
      snapPoints={['68%']}
      scrollable>
      <View style={styles.list}>
        {LAYOUT_OPTIONS.map(({ label, description, value, Icon }) => {
          const selected = currentView === value;
          return (
            <TouchableOpacity
              key={value}
              activeOpacity={0.78}
              onPress={() => {
                onSelect(value);
                onClose();
              }}
              style={[
                styles.optionCard,
                getSheetCardSurface({ isDark: theme.isDark, active: selected }),
              ]}>
              <View
                style={[
                  styles.iconWrap,
                  {
                    backgroundColor: selected
                      ? theme.primaryColour
                      : theme.isDark
                      ? 'rgba(255, 255, 255, 0.07)'
                      : '#F1F5F9',
                  },
                ]}>
                <Icon
                  size={18}
                  color={selected ? '#FFFFFF' : theme.secondaryTextColor}
                />
              </View>
              <View style={styles.textCol}>
                <CustomText
                  variant="Medium"
                  weight={selected ? 'Semibold' : 'Medium'}
                  color={theme.primaryTextColor}>
                  {label}
                </CustomText>
                <CustomText
                  variant="XSmall"
                  color={theme.secondaryTextColor}>
                  {description}
                </CustomText>
              </View>
              {selected ? (
                <View
                  style={[
                    styles.checkBadge,
                    { backgroundColor: theme.primaryColour },
                  ]}>
                  <Check size={12} strokeWidth={3} color="#FFFFFF" />
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: BorderRadius.sheetInner,
    gap: 12,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 1,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
