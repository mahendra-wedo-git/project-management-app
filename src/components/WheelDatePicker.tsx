import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../store/hooks';
import { SHORT_MONTH_LIST } from '../utils/timeManager';
import { SheetFooterActions } from './BottomSheetPrimitives';
import { CustomText } from './CustomText';
import {
  WHEEL_HEIGHT,
  WHEEL_ITEM_HEIGHT,
  WheelPickerColumn,
  type WheelOption,
} from './WheelPickerColumn';

const FULL_MONTH_LIST = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface ParsedDate {
  year: number;
  month: number; // 0..11
  day: number; // 1..31
}

export function parseIsoDateParts(dateStr?: string | null): ParsedDate {
  if (dateStr) {
    const m = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      return {
        year: Number(m[1]),
        month: Math.max(0, Math.min(11, Number(m[2]) - 1)),
        day: Math.max(1, Math.min(31, Number(m[3]))),
      };
    }
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  };
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function formatIsoDateParts(p: ParsedDate): string {
  const mm = String(p.month + 1).padStart(2, '0');
  const dd = String(p.day).padStart(2, '0');
  return `${p.year}-${mm}-${dd}`;
}

export function clampDateParts(
  parts: ParsedDate,
  minParts: ParsedDate,
  maxParts: ParsedDate,
): ParsedDate {
  let year = Math.max(minParts.year, Math.min(maxParts.year, parts.year));
  const minMonth = year === minParts.year ? minParts.month : 0;
  const maxMonth = year === maxParts.year ? maxParts.month : 11;
  const month = Math.max(minMonth, Math.min(maxMonth, parts.month));
  const maxDayInMonth = getDaysInMonth(year, month);
  const minDay =
    year === minParts.year && month === minParts.month ? minParts.day : 1;
  const maxDay =
    year === maxParts.year && month === maxParts.month
      ? Math.min(maxDayInMonth, maxParts.day)
      : maxDayInMonth;
  const day = Math.max(minDay, Math.min(maxDay, parts.day));
  return { year, month, day };
}

interface WheelDatePickerProps {
  value: string;
  maxDate?: string;
  minDate?: string;
  onCancel: () => void;
  onConfirm: (isoDate: string) => void;
}

export const WheelDatePicker: React.FC<WheelDatePickerProps> = ({
  value,
  maxDate,
  minDate,
  onCancel,
  onConfirm,
}) => {
  const theme = useTheme();

  const maxParts = useMemo(
    () => parseIsoDateParts(maxDate),
    [maxDate],
  );
  const minParts = useMemo<ParsedDate>(() => {
    if (minDate) {
      return parseIsoDateParts(minDate);
    }
    return {
      year: Math.max(2015, maxParts.year - 10),
      month: 0,
      day: 1,
    };
  }, [minDate, maxParts.year]);

  const [draft, setDraft] = useState<ParsedDate>(() =>
    clampDateParts(parseIsoDateParts(value), minParts, maxParts),
  );

  useEffect(() => {
    setDraft(clampDateParts(parseIsoDateParts(value), minParts, maxParts));
  }, [value, minParts, maxParts]);

  const yearOptions = useMemo<WheelOption<number>[]>(() => {
    const list: WheelOption<number>[] = [];
    for (let y = minParts.year; y <= maxParts.year; y += 1) {
      list.push({ value: y, label: String(y) });
    }
    return list;
  }, [minParts.year, maxParts.year]);

  const monthOptions = useMemo<WheelOption<number>[]>(() => {
    const start = draft.year === minParts.year ? minParts.month : 0;
    const end = draft.year === maxParts.year ? maxParts.month : 11;
    const list: WheelOption<number>[] = [];
    for (let m = start; m <= end; m += 1) {
      list.push({ value: m, label: FULL_MONTH_LIST[m] });
    }
    return list;
  }, [draft.year, minParts, maxParts]);

  const dayOptions = useMemo<WheelOption<number>[]>(() => {
    const maxDayInMonth = getDaysInMonth(draft.year, draft.month);
    const start =
      draft.year === minParts.year && draft.month === minParts.month
        ? minParts.day
        : 1;
    const end =
      draft.year === maxParts.year && draft.month === maxParts.month
        ? Math.min(maxDayInMonth, maxParts.day)
        : maxDayInMonth;
    const list: WheelOption<number>[] = [];
    for (let d = start; d <= end; d += 1) {
      list.push({ value: d, label: String(d) });
    }
    return list;
  }, [draft.year, draft.month, minParts, maxParts]);

  const previewLabel = useMemo(() => {
    const dt = new Date(draft.year, draft.month, draft.day);
    const weekday = WEEKDAY_SHORT[dt.getDay()];
    return `${weekday}, ${SHORT_MONTH_LIST[draft.month]} ${String(
      draft.day,
    ).padStart(2, '0')}, ${draft.year}`;
  }, [draft]);

  const pillBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : '#F1F5F9';
  const pillBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : 'rgba(15, 23, 42, 0.06)';

  return (
    <View style={styles.container}>
      {/* Live Selected Date Readout */}
      <View
        style={[
          styles.previewPill,
          {
            backgroundColor: theme.isDark
              ? 'rgba(63, 118, 255, 0.14)'
              : 'rgba(63, 118, 255, 0.08)',
            borderColor: theme.isDark
              ? 'rgba(63, 118, 255, 0.3)'
              : 'rgba(63, 118, 255, 0.18)',
          },
        ]}>
        <CustomText
          variant="Medium"
          weight="Semibold"
          overrideColor
          color={theme.primaryColour}
          style={styles.previewText}>
          {previewLabel}
        </CustomText>
      </View>

      {/* Wheel Drum */}
      <View style={styles.wheelWrap}>
        {/* Spanning Center Selection Highlight */}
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
            options={yearOptions}
            selectedValue={draft.year}
            onValueChange={nextYear =>
              setDraft(prev =>
                clampDateParts(
                  { ...prev, year: nextYear },
                  minParts,
                  maxParts,
                ),
              )
            }
            width={88}
            align="center"
            accessibilityLabel="Year"
          />
          <WheelPickerColumn<number>
            options={monthOptions}
            selectedValue={draft.month}
            onValueChange={nextMonth =>
              setDraft(prev =>
                clampDateParts(
                  { ...prev, month: nextMonth },
                  minParts,
                  maxParts,
                ),
              )
            }
            flex={1.55}
            align="center"
            accessibilityLabel="Month"
          />
          <WheelPickerColumn<number>
            options={dayOptions}
            selectedValue={draft.day}
            onValueChange={nextDay =>
              setDraft(prev =>
                clampDateParts({ ...prev, day: nextDay }, minParts, maxParts),
              )
            }
            width={68}
            align="center"
            accessibilityLabel="Day"
          />
        </View>
      </View>

      {/* Footer Actions */}
      <View style={styles.footer}>
        <SheetFooterActions
          secondaryLabel="Cancel"
          onSecondaryPress={onCancel}
          primaryLabel="Confirm"
          onPrimaryPress={() => onConfirm(formatIsoDateParts(draft))}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 4,
    paddingBottom: 4,
  },
  previewPill: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 14,
  },
  previewText: {
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.1,
  },
  wheelWrap: {
    height: WHEEL_HEIGHT,
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 20,
  },
  selectionHighlight: {
    position: 'absolute',
    left: 2,
    right: 2,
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
  footer: {
    paddingTop: 4,
  },
});
