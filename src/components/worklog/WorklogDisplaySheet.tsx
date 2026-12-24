import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  LayoutList,
  Table2,
} from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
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
  activeLayout,
  onToggleProperty,
  onChangeOrderBy,
  onChangeLayout,
}) => {
  const theme = useTheme();

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Display & Sort"
      snapPoints={['80%']}>
      {/* Layout Toggle */}
      <CustomText
        variant="XSmall"
        weight="Semibold"
        color={theme.secondaryTextColor}
        style={styles.sectionLabel}>
        Layout
      </CustomText>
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
              activeOpacity={0.75}
              onPress={() => onChangeLayout(opt.key)}
              style={[
                styles.layoutBtn,
                {
                  borderColor: active
                    ? theme.primaryColour
                    : theme.borderSubtle01Color,
                  backgroundColor: active
                    ? theme.primaryBackgroundSelectedColour
                    : theme.secondaryBackgroundDefaultColor,
                },
              ]}>
              <opt.Icon
                size={16}
                color={active ? theme.primaryColour : theme.tertiaryTextColor}
              />
              <CustomText
                variant="Small"
                weight={active ? 'Semibold' : 'Medium'}
                color={active ? theme.primaryColour : theme.primaryTextColor}>
                {opt.label}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Display Properties */}
      <CustomText
        variant="XSmall"
        weight="Semibold"
        color={theme.secondaryTextColor}
        style={styles.sectionLabel}>
        Display properties
      </CustomText>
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
                    : theme.borderSubtle01Color,
                  backgroundColor: active
                    ? theme.primaryBackgroundSelectedColour
                    : theme.primaryBackgroundDefaultColor,
                },
              ]}>
              <CustomText
                variant="XSmall"
                weight="Medium"
                color={active ? theme.primaryColour : theme.secondaryTextColor}>
                {detail.title}
              </CustomText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Sort By */}
      <CustomText
        variant="XSmall"
        weight="Semibold"
        color={theme.secondaryTextColor}
        style={styles.sectionLabel}>
        Sort by
      </CustomText>
      {WORKLOG_SPREADSHEET_PROPERTY_LIST.map(prop => {
        const detail = WORKLOG_SPREADSHEET_PROPERTY_DETAILS[prop];
        const isAsc = orderBy === detail.ascendingOrderKey;
        const isDesc = orderBy === detail.descendingOrderKey;
        return (
          <View
            key={prop}
            style={[
              styles.sortRow,
              { borderBottomColor: theme.borderSubtle01Color },
            ]}>
            <CustomText
              variant="Small"
              weight={isAsc || isDesc ? 'Semibold' : 'Regular'}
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
                      : theme.borderSubtle01Color,
                    backgroundColor: isAsc
                      ? theme.primaryBackgroundSelectedColour
                      : theme.secondaryBackgroundDefaultColor,
                  },
                ]}>
                <ArrowUpNarrowWide
                  size={13}
                  color={isAsc ? theme.primaryColour : theme.tertiaryTextColor}
                />
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={isAsc ? theme.primaryColour : theme.secondaryTextColor}>
                  {detail.ascendingOrderTitle}
                </CustomText>
                {isAsc ? (
                  <Check size={12} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => onChangeOrderBy(detail.descendingOrderKey)}
                style={[
                  styles.sortBtn,
                  {
                    borderColor: isDesc
                      ? theme.primaryColour
                      : theme.borderSubtle01Color,
                    backgroundColor: isDesc
                      ? theme.primaryBackgroundSelectedColour
                      : theme.secondaryBackgroundDefaultColor,
                  },
                ]}>
                <ArrowDownWideNarrow
                  size={13}
                  color={isDesc ? theme.primaryColour : theme.tertiaryTextColor}
                />
                <CustomText
                  variant="XSmall"
                  weight="Medium"
                  color={
                    isDesc ? theme.primaryColour : theme.secondaryTextColor
                  }>
                  {detail.descendingOrderTitle}
                </CustomText>
                {isDesc ? (
                  <Check size={12} color={theme.primaryColour} />
                ) : null}
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  sectionLabel: {
    marginTop: 8,
    marginBottom: 8,
  },
  layoutRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  layoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  propChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
});
