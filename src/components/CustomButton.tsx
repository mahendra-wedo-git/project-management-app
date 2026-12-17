import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../store/hooks';
import { Colors } from '../theme/colors';
import { CustomText } from './CustomText';

export interface CustomButtonProps {
  text: string;
  onPress?: () => void;
  filled?: boolean;
  disabled?: boolean;
  loading?: boolean;
  removeStroke?: boolean;
  color?: string;
  textColor?: string;
  borderColor?: string;
  leftIcon?: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export const CustomButton: React.FC<CustomButtonProps> = ({
  text,
  onPress,
  filled = true,
  disabled = false,
  loading = false,
  removeStroke = false,
  color,
  textColor,
  borderColor,
  leftIcon,
  style,
  testID,
}) => {
  const theme = useTheme();
  const isDisabled = disabled || loading;

  const backgroundColor =
    color ??
    (filled && !isDisabled
      ? theme.primaryColour
      : isDisabled && filled
      ? Colors.lightGreeyColor
      : 'transparent');

  const resolvedTextColor =
    textColor ??
    (filled && !isDisabled
      ? '#FFFFFF'
      : isDisabled && filled
      ? theme.textOnColorDisabled
      : theme.primaryTextColor);

  const borderStyle: ViewStyle =
    filled || removeStroke
      ? {}
      : {
          borderWidth: 1,
          borderColor: borderColor ?? theme.borderSubtle01Color,
        };

  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.75}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor },
        borderStyle,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={filled ? '#FFFFFF' : theme.primaryColour}
        />
      ) : (
        <View style={styles.row}>
          {leftIcon ? <View style={styles.iconWrap}>{leftIcon}</View> : null}
          <CustomText
            variant="Medium"
            weight="Semibold"
            overrideColor
            color={resolvedTextColor}>
            {text}
          </CustomText>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 48,
    width: '100%',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: 10,
  },
});
