import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { X } from 'lucide-react-native';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { CustomText } from '../components/CustomText';
import { useTheme } from '../store/hooks';
import { ProjectView } from '../types/enums';

interface LayoutSheetProps {
  visible: boolean;
  onClose: () => void;
  currentView: ProjectView;
  onSelect: (view: ProjectView) => void;
}

const LAYOUT_OPTIONS: Array<{ label: string; value: ProjectView }> = [
  { label: 'Kanban View', value: ProjectView.kanban },
  { label: 'List View', value: ProjectView.list },
  { label: 'Calendar View', value: ProjectView.calendar },
  { label: 'Spreadsheet View', value: ProjectView.spreadsheet },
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
      snapPoints={['48%']}
      scrollable={false}>
      <View style={styles.header}>
        <CustomText variant="H4" weight="Semibold">
          Layout
        </CustomText>
        <TouchableOpacity hitSlop={10} onPress={onClose}>
          <X size={24} color={theme.placeholderTextColor} />
        </TouchableOpacity>
      </View>

      {LAYOUT_OPTIONS.map((opt, idx) => {
        const selected = currentView === opt.value;
        const isLast = idx === LAYOUT_OPTIONS.length - 1;
        return (
          <View key={opt.value}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                onSelect(opt.value);
                onClose();
              }}
              style={styles.optionRow}>
              <View
                style={[
                  styles.radioOuter,
                  {
                    borderColor: selected
                      ? theme.primaryColour
                      : theme.borderSubtle01Color,
                  },
                ]}>
                {selected ? (
                  <View
                    style={[
                      styles.radioInner,
                      { backgroundColor: theme.primaryColour },
                    ]}
                  />
                ) : null}
              </View>
              <CustomText
                variant="H6"
                weight="Regular"
                color={theme.primaryTextColor}
                style={styles.optionLabel}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
            {!isLast ? (
              <View
                style={[
                  styles.divider,
                  { backgroundColor: theme.borderDisabledColor },
                ]}
              />
            ) : null}
          </View>
        );
      })}
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  optionLabel: {
    marginLeft: 14,
  },
  divider: {
    height: 1,
    width: '100%',
  },
});
