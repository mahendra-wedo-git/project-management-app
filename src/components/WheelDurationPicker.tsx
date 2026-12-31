import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../store/hooks';
import { SheetFooterActions } from './BottomSheetPrimitives';
import { CustomText } from './CustomText';
import {
  WHEEL_HEIGHT,
  WHEEL_ITEM_HEIGHT,
  WheelPickerColumn,
  type WheelOption,
} from './WheelPickerColumn';

const DURATION_PRESETS: Array<{
  label: string;
  hours: number;
  minutes: number;
}> = [
  { label: '15m', hours: 0, minutes: 15 },
  { label: '30m', hours: 0, minutes: 30 },
  { label: '1h', hours: 1, minutes: 0 },
  { label: '2h', hours: 2, minutes: 0 },
  { label: '4h', hours: 4, minutes: 0 },
  { label: '8h', hours: 8, minutes: 0 },
];

interface WheelDurationPickerProps {
  hours: number;
  minutes: number;
  maxHours?: number;
  onCancel: () => void;
  onConfirm: (hours: number, minutes: number) => void;
}

export const WheelDurationPicker: React.FC<WheelDurationPickerProps> = ({
  hours,
  minutes,
  maxHours = 23,
  onCancel,
  onConfirm,
}) => {
  const theme = useTheme();
  const effectiveMaxHours = Math.max(maxHours, Number(hours) || 0);

  const [draftHours, setDraftHours] = useState<number>(
    Math.max(0, Number(hours) || 0),
  );
  const [draftMinutes, setDraftMinutes] = useState<number>(
    Math.max(0, Math.min(59, Number(minutes) || 0)),
  );

  useEffect(() => {
    setDraftHours(Math.max(0, Number(hours) || 0));
    setDraftMinutes(Math.max(0, Math.min(59, Number(minutes) || 0)));
  }, [hours, minutes]);

  const hourOptions = useMemo<WheelOption<number>[]>(() => {
    const list: WheelOption<number>[] = [];
    for (let h = 0; h <= effectiveMaxHours; h += 1) {
      list.push({ value: h, label: String(h) });
    }
    return list;
  }, [effectiveMaxHours]);

  const minuteOptions = useMemo<WheelOption<number>[]>(() => {
    const list: WheelOption<number>[] = [];
    for (let m = 0; m < 60; m += 1) {
      list.push({ value: m, label: String(m).padStart(2, '0') });
    }
    return list;
  }, []);

  const hasValidDuration = draftHours > 0 || draftMinutes > 0;

  const pillBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : '#F1F5F9';
  const pillBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(15, 23, 42, 0.06)';

  return (
    <View style={styles.container}>
      {/* Hero Readout matching reference (e.g. 8hr : 09min) */}
      <View style={styles.readoutRow}>
        <CustomText
          fontSize={28}
          weight="Bold"
          overrideColor
          color={theme.primaryTextColor}
          style={styles.readoutNum}>
          {draftHours}
        </CustomText>
        <CustomText
          variant="Medium"
          weight="Medium"
          color={theme.tertiaryTextColor}
          style={styles.readoutUnit}>
          hr
        </CustomText>
        <CustomText
          fontSize={24}
          weight="Semibold"
          color={theme.placeholderTextColor}
          style={styles.readoutColon}>
          :
        </CustomText>
        <CustomText
          fontSize={28}
          weight="Bold"
          overrideColor
          color={theme.primaryTextColor}
          style={styles.readoutNum}>
          {String(draftMinutes).padStart(2, '0')}
        </CustomText>
        <CustomText
          variant="Medium"
          weight="Medium"
          color={theme.tertiaryTextColor}
          style={styles.readoutUnit}>
          min
        </CustomText>
      </View>

      {/* Column Micro-Labels */}
      <View style={styles.labelsRow}>
        <View style={styles.labelCol}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.placeholderTextColor}
            style={styles.microLabel}>
            HOURS
          </CustomText>
        </View>
        <View style={styles.colonSpacer} />
        <View style={styles.labelCol}>
          <CustomText
            variant="overline"
            weight="Semibold"
            color={theme.placeholderTextColor}
            style={styles.microLabel}>
            MINUTES
          </CustomText>
        </View>
      </View>

      {/* 2-Column Wheel Drum */}
      <View style={styles.wheelWrap}>
        <View
          pointerEvents="none"
          style={[
            styles.selectionHighlight,
            {
              backgroundColor: pillBg,
              borderColor: pillBorder,
            },
          ]}
        />
        <View style={styles.columnsRow}>
          <WheelPickerColumn<number>
            options={hourOptions}
            selectedValue={draftHours}
            onValueChange={setDraftHours}
            flex={1}
            align="center"
            accessibilityLabel="Hours wheel"
          />
          <View pointerEvents="none" style={styles.wheelColonWrap}>
            <CustomText
              fontSize={20}
              weight="Semibold"
              color={theme.secondaryTextColor}>
              :
            </CustomText>
          </View>
          <WheelPickerColumn<number>
            options={minuteOptions}
            selectedValue={draftMinutes}
            onValueChange={setDraftMinutes}
            flex={1}
            align="center"
            accessibilityLabel="Minutes wheel"
          />
        </View>
      </View>

      {/* Quick Presets */}
      <View style={styles.presetRow}>
        {DURATION_PRESETS.map(preset => {
          const active =
            draftHours === preset.hours && draftMinutes === preset.minutes;
          return (
            <TouchableOpacity
              key={preset.label}
              activeOpacity={0.74}
              onPress={() => {
                setDraftHours(preset.hours);
                setDraftMinutes(preset.minutes);
              }}
              style={[
                styles.presetChip,
                {
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.06)'
                    : '#F3F4F6',
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.09)'
                    : 'rgba(15, 23, 42, 0.06)',
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Semibold"
                overrideColor
                color={active ? '#FFFFFF' : theme.secondaryTextColor}>
                {preset.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Footer Actions */}
      <SheetFooterActions
        secondaryLabel="Cancel"
        onSecondaryPress={onCancel}
        primaryLabel="Confirm"
        primaryDisabled={!hasValidDuration}
        onPrimaryPress={() => onConfirm(draftHours, draftMinutes)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 2,
    paddingBottom: 4,
  },
  readoutRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 14,
  },
  readoutNum: {
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  readoutUnit: {
    marginLeft: 3,
  },
  readoutColon: {
    marginHorizontal: 10,
  },
  labelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
    paddingHorizontal: 16,
  },
  labelCol: {
    flex: 1,
    alignItems: 'center',
  },
  colonSpacer: {
    width: 24,
  },
  microLabel: {
    fontSize: 10,
    letterSpacing: 1,
  },
  wheelWrap: {
    height: WHEEL_HEIGHT,
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  selectionHighlight: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: (WHEEL_HEIGHT - WHEEL_ITEM_HEIGHT) / 2,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  columnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wheelColonWrap: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 18,
  },
  presetChip: {
    flex: 1,
    height: 32,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
});
