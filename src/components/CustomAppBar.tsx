import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { ArrowLeft, ChevronLeft, X } from 'lucide-react-native';
import { useTheme } from '../store/hooks';
import { BorderWidth, ControlHeight, Spacing } from '../theme/tokens';
import { CustomText } from './CustomText';

interface CustomAppBarProps {
  title: string;
  onLeftPress?: () => void;
  leftIcon?: 'back' | 'chevron' | 'close' | 'none';
  centerTitle?: boolean;
  actions?: React.ReactNode;
  elevation?: boolean;
  backgroundColor?: string;
}

export const CustomAppBar: React.FC<CustomAppBarProps> = ({
  title,
  onLeftPress,
  leftIcon = 'back',
  centerTitle = true,
  actions,
  elevation = true,
  backgroundColor,
}) => {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: backgroundColor ?? theme.primaryBackgroundDefaultColor,
          borderBottomColor: theme.borderSubtle01Color,
          borderBottomWidth: elevation ? BorderWidth.default : 0,
        },
      ]}>
      <View style={styles.leftSlot}>
        {leftIcon !== 'none' && onLeftPress ? (
          <TouchableOpacity
            onPress={onLeftPress}
            accessibilityRole="button"
            accessibilityLabel={leftIcon === 'close' ? 'Close' : 'Back'}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.iconBtn}>
            {leftIcon === 'close' ? (
              <X size={22} color={theme.primaryTextColor} />
            ) : leftIcon === 'chevron' ? (
              <ChevronLeft size={24} color={theme.primaryTextColor} />
            ) : (
              <ArrowLeft size={22} color={theme.primaryTextColor} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={[styles.titleSlot, centerTitle && styles.titleCenter]}>
        <CustomText
          variant="H6"
          weight="Semibold"
          numberOfLines={1}
          color={theme.primaryTextColor}>
          {title}
        </CustomText>
      </View>

      <View style={styles.rightSlot}>{actions}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    height: ControlHeight.appBar,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing[3],
  },
  leftSlot: {
    minWidth: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  iconBtn: {
    padding: 4,
  },
  titleSlot: {
    flex: 1,
    justifyContent: 'center',
  },
  titleCenter: {
    alignItems: 'center',
  },
  rightSlot: {
    minWidth: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
});
