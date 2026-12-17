import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppWindow, List, ListFilter, Plus } from 'lucide-react-native';
import { useTheme } from '../../store/hooks';
import { CustomText } from '../CustomText';

interface IssuesControlBarProps {
  canCreate?: boolean;
  showDisplay?: boolean;
  activeFilterCount?: number;
  bottomInset?: number;
  onCreatePress: () => void;
  onLayoutPress: () => void;
  onDisplayPress: () => void;
  onFilterPress: () => void;
}

/** Shared bottom action bar (`+ Issue | Layout | Display | Filters`) for issue lists. */
export const IssuesControlBar: React.FC<IssuesControlBarProps> = ({
  canCreate = true,
  showDisplay = true,
  activeFilterCount = 0,
  bottomInset = 0,
  onCreatePress,
  onLayoutPress,
  onDisplayPress,
  onFilterPress,
}) => {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.primaryBackgroundDefaultColor,
          borderTopColor: theme.borderSubtle01Color,
          paddingBottom: bottomInset,
          height: 50 + bottomInset,
        },
      ]}>
      {canCreate ? (
        <>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onCreatePress}
            style={styles.btn}>
            <Plus size={18} color={theme.primaryTextColor} />
            <CustomText variant="Medium" style={styles.label}>
              Issue
            </CustomText>
          </TouchableOpacity>
          <View
            style={[
              styles.divider,
              { backgroundColor: theme.borderSubtle01Color },
            ]}
          />
        </>
      ) : null}

      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onLayoutPress}
        style={styles.btn}>
        <List size={18} color={theme.primaryTextColor} />
        <CustomText variant="Medium" style={styles.label}>
          Layout
        </CustomText>
      </TouchableOpacity>

      {showDisplay ? (
        <>
          <View
            style={[
              styles.divider,
              { backgroundColor: theme.borderSubtle01Color },
            ]}
          />
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onDisplayPress}
            style={styles.btn}>
            <AppWindow size={18} color={theme.primaryTextColor} />
            <CustomText variant="Medium" style={styles.label}>
              Display
            </CustomText>
          </TouchableOpacity>
        </>
      ) : null}

      <View
        style={[styles.divider, { backgroundColor: theme.borderSubtle01Color }]}
      />
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onFilterPress}
        style={styles.btn}>
        <ListFilter
          size={18}
          color={
            activeFilterCount > 0 ? theme.primaryColour : theme.primaryTextColor
          }
        />
        <CustomText
          variant="Medium"
          color={
            activeFilterCount > 0 ? theme.primaryColour : theme.primaryTextColor
          }
          style={styles.label}>
          {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
        </CustomText>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
  },
  btn: {
    flex: 1,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginLeft: 6,
  },
  divider: {
    width: 1,
    height: 28,
  },
});
