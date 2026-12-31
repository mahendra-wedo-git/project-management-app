import React from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  // LayoutList,
  // Table2,
} from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { BorderRadius } from '../../theme/tokens';
import type {
  WorklogDisplayProperties,
  WorklogLayoutType,
  WorklogSpreadsheetProperty,
} from '../../types/models';
import {
  WORKLOG_SPREADSHEET_PROPERTY_DETAILS,
  WORKLOG_SPREADSHEET_PROPERTY_LIST,
} from '../../utils/worklogHelper';
import { AppBottomSheet } from '../AppBottomSheet';
import {
  SheetSectionLabel,
  getSheetCardSurface,
} from '../BottomSheetPrimitives';
import { CustomText } from '../CustomText';

interface WorklogDisplaySheetProps {
  visible: boolean;
  onClose: () => void;
  displayProperties: WorklogDisplayProperties;
  orderBy: string;
  activeLayout: WorklogLayoutType;
  onToggleProperty: (property: WorklogSpreadsheetProperty) => void;
  onChangeOrderBy: (orderBy: string) => void;
  onChangeLayout: (layout: WorklogLayoutType) => void;
}

export const WorklogDisplaySheet: React.FC<WorklogDisplaySheetProps> = ({
  visible,
  onClose,
  displayProperties,
  orderBy,
  // activeLayout,
  onToggleProperty,
  onChangeOrderBy,
  // onChangeLayout,
}) => {
  const theme = useTheme();

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Display & Sort"
      subtitle="Customize columns and sorting."
      snapPoints={['76%']}>
      {/* Layout Toggle (temporarily hidden)
      <SheetSectionLabel>Layout</SheetSectionLabel>
      <View style={styles.layoutRow}>
        {(
          [
            { key: 'list', label: 'Cards', Icon: LayoutList },
            { key: 'spreadsheet', label: 'Table', Icon: Table2 },
          ] as const
        ).map(opt => {
          const active = activeLayout === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              activeOpacity={0.78}
              onPress={() => onChangeLayout(opt.key)}
              style={[
                styles.layoutBtn,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.08)',
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.04)'
                    : '#FFFFFF',
                },
              ]}>
              <opt.Icon
                size={16}
                color={active ? '#FFFFFF' : theme.secondaryTextColor}
              />
              <CustomText
                variant="Small"
                weight="Semibold"
                overrideColor
                color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>
      */}

      {/* Display Properties */}
      <SheetSectionLabel>
        Display Properties
      </SheetSectionLabel>
      <View style={styles.chipsWrap}>
        {WORKLOG_SPREADSHEET_PROPERTY_LIST.map(prop => {
          const detail = WORKLOG_SPREADSHEET_PROPERTY_DETAILS[prop];
          const active = displayProperties[prop] !== false;
          return (
            <TouchableOpacity
              key={prop}
              activeOpacity={0.75}
              onPress={() => onToggleProperty(prop)}
              style={[
                styles.propChip,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.09)',
                  backgroundColor: active
                    ? theme.primaryColour
                    : theme.isDark
                    ? 'rgba(255, 255, 255, 0.04)'
                    : '#FFFFFF',
                },
              ]}>
              <CustomText
                variant="Small"
                weight="Medium"
                overrideColor
                color={active ? '#FFFFFF' : theme.primaryTextColor}>
                {detail.title}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Sort By */}
      <SheetSectionLabel style={styles.sectionGap}>Sort By</SheetSectionLabel>
      <View
        style={[
          styles.sortCard,
          getSheetCardSurface({ isDark: theme.isDark }),
        ]}>
        {WORKLOG_SPREADSHEET_PROPERTY_LIST.map((prop, idx) => {
          const detail = WORKLOG_SPREADSHEET_PROPERTY_DETAILS[prop];
          const isAsc = orderBy === detail.ascendingOrderKey;
          const isDesc = orderBy === detail.descendingOrderKey;
          const isLast = idx === WORKLOG_SPREADSHEET_PROPERTY_LIST.length - 1;
          return (
            <View
              key={prop}
              style={[
                styles.sortRow,
                !isLast && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.borderSubtle01Color,
                },
              ]}>
              <CustomText
                variant="Small"
                weight={isAsc || isDesc ? 'Semibold' : 'Medium'}
                color={theme.primaryTextColor}>
                {detail.title}
              </CustomText>
              <View style={styles.sortBtns}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => onChangeOrderBy(detail.ascendingOrderKey)}
                  style={[
                    styles.sortBtn,
                    {
                      borderColor: isAsc
                        ? theme.primaryColour
                        : theme.isDark
                        ? 'rgba(255, 255, 255, 0.1)'
                        : 'rgba(15, 23, 42, 0.08)',
                      backgroundColor: isAsc
                        ? theme.primaryColour
                        : theme.isDark
                        ? 'rgba(255, 255, 255, 0.06)'
                        : '#F8FAFC',
                    },
                  ]}>
                  <ArrowUpNarrowWide
                    size={13}
                    color={isAsc ? '#FFFFFF' : theme.secondaryTextColor}
                  />
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    overrideColor
                    color={isAsc ? '#FFFFFF' : theme.secondaryTextColor}>
                    {detail.ascendingOrderTitle}
                  </CustomText>
                  {isAsc ? <Check size={12} strokeWidth={2.8} color="#FFFFFF" /> : null}
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => onChangeOrderBy(detail.descendingOrderKey)}
                  style={[
                    styles.sortBtn,
                    {
                      borderColor: isDesc
                        ? theme.primaryColour
                        : theme.isDark
                        ? 'rgba(255, 255, 255, 0.1)'
                        : 'rgba(15, 23, 42, 0.08)',
                      backgroundColor: isDesc
                        ? theme.primaryColour
                        : theme.isDark
                        ? 'rgba(255, 255, 255, 0.06)'
                        : '#F8FAFC',
                    },
                  ]}>
                  <ArrowDownWideNarrow
                    size={13}
                    color={isDesc ? '#FFFFFF' : theme.secondaryTextColor}
                  />
                  <CustomText
                    variant="XSmall"
                    weight="Medium"
                    overrideColor
                    color={isDesc ? '#FFFFFF' : theme.secondaryTextColor}>
                    {detail.descendingOrderTitle}
                  </CustomText>
                  {isDesc ? <Check size={12} strokeWidth={2.8} color="#FFFFFF" /> : null}
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </View>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  sectionGap: {
    marginTop: 18,
  },
  layoutRow: {
    flexDirection: 'row',
    gap: 10,
  },
  layoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: BorderRadius.sheetControl,
    height: 46,
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  propChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  sortCard: {
    borderRadius: BorderRadius.sheetInner,
    paddingHorizontal: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        borderCurve: 'continuous',
      },
      default: {},
    }),
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  sortBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
});
