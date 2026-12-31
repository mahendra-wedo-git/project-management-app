import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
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

  const iconBg = theme.secondaryBackgroundActiveColor;
  const surfaceBg = theme.isDark
    ? theme.secondaryBackgroundDefaultColor
    : theme.primaryBackgroundDefaultColor;
  const borderColor = theme.borderSubtle01Color;
  const modeBg = theme.isDark
    ? theme.tertiaryBackgroundDefaultColor
    : theme.secondaryBackgroundDefaultColor;

  return (
    <>
      <View
        style={[
          styles.container,
          {
            backgroundColor: surfaceBg,
            borderColor,
            paddingBottom: Math.max(bottomInset, 12),
          },
        ]}>
        <View style={styles.left}>
          <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
            <Timer size={18} strokeWidth={2.1} color={theme.primaryColour} />
          </View>
          <View>
            <CustomText
              variant="XSmall"
              fontSize={10.5}
              weight="Medium"
              color={theme.tertiaryTextColor}
              style={styles.microLabel}>
              Total Working Time
            </CustomText>
            <CustomText
              variant="Medium"
              fontSize={16.5}
              weight="Bold"
              color={theme.primaryTextColor}
              style={styles.totalText}>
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
              borderColor,
              backgroundColor: modeBg,
            },
          ]}>
          <CustomText
            variant="XSmall"
            fontSize={12}
            weight="Semibold"
            color={theme.primaryTextColor}>
            {buttonLabel}
          </CustomText>
          <ChevronDown size={14} strokeWidth={2} color={theme.tertiaryTextColor} />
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
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 10,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  microLabel: {
    marginBottom: 1,
    letterSpacing: 0.1,
  },
  totalText: {
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7.5,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
