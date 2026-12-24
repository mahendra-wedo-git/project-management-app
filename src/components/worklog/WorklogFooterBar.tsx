import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Check, ChevronDown, Timer } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import type { WorklogTimeDisplayMode } from '../../types/models';
import {
  formatTotalWorkingTime,
  resolveTimeDisplayMode,
} from '../../utils/worklogHelper';
import { AppBottomSheet } from '../AppBottomSheet';
import { CustomText } from '../CustomText';

const MODE_OPTIONS: Array<{ key: WorklogTimeDisplayMode; label: string }> = [
  { key: 'auto', label: 'Auto' },
  { key: 'hours', label: 'Hours' },
  { key: 'days', label: 'Days (8h/day)' },
  { key: 'weeks', label: 'Weeks (5d/week)' },
  { key: 'months', label: 'Months (22d/month)' },
];

interface WorklogFooterBarProps {
  totalMinutes: number;
  bottomInset?: number;
}

export const WorklogFooterBar: React.FC<WorklogFooterBarProps> = ({
  totalMinutes,
  bottomInset = 0,
}) => {
  const theme = useTheme();
  const [displayMode, setDisplayMode] =
    useState<WorklogTimeDisplayMode>('auto');
  const [pickerOpen, setPickerOpen] = useState(false);

  const computedMode = useMemo(
    () => resolveTimeDisplayMode(totalMinutes, displayMode),
    [totalMinutes, displayMode],
  );

  const formatted = useMemo(
    () => formatTotalWorkingTime(totalMinutes, displayMode),
    [totalMinutes, displayMode],
  );

  const buttonLabel =
    displayMode === 'auto'
      ? 'Auto'
      : computedMode.charAt(0).toUpperCase() + computedMode.slice(1);

  return (
    <>
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.primaryBackgroundDefaultColor,
            borderColor: theme.borderSubtle01Color,
            paddingBottom: Math.max(bottomInset, 12),
          },
        ]}>
        <View style={styles.left}>
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: theme.secondaryBackgroundDefaultColor },
            ]}>
            <Timer size={16} color={theme.primaryColour} />
          </View>
          <View>
            <CustomText
              variant="XSmall"
              fontSize={10}
              color={theme.tertiaryTextColor}>
              Total Working Time
            </CustomText>
            <CustomText
              variant="Small"
              weight="Semibold"
              color={theme.primaryTextColor}>
              {formatted}
            </CustomText>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setPickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Change working time display unit"
          style={[
            styles.modeBtn,
            {
              borderColor: theme.borderSubtle01Color,
              backgroundColor: theme.secondaryBackgroundDefaultColor,
            },
          ]}>
          <CustomText
            variant="XSmall"
            weight="Medium"
            color={theme.primaryTextColor}>
            {buttonLabel}
          </CustomText>
          <ChevronDown size={14} color={theme.tertiaryTextColor} />
        </TouchableOpacity>
      </View>

      <AppBottomSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Time display format"
        snapPoints={['42%']}>
        {MODE_OPTIONS.map(option => {
          const active = displayMode === option.key;
          return (
            <TouchableOpacity
              key={option.key}
              onPress={() => {
                setDisplayMode(option.key);
                setPickerOpen(false);
              }}
              style={[
                styles.optionRow,
                { borderBottomColor: theme.borderSubtle01Color },
              ]}>
              <CustomText
                variant="Small"
                weight={active ? 'Semibold' : 'Regular'}
                color={
                  active ? theme.primaryColour : theme.primaryTextColor
                }>
                {option.label}
              </CustomText>
              {active ? (
                <Check size={16} color={theme.primaryColour} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </AppBottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
