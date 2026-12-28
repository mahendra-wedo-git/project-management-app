import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../store/hooks';
import { BorderRadius, BorderWidth, ControlHeight, Shadows } from '../theme/tokens';
import { CustomText } from './CustomText';

export type ButtonVariant =
  | 'primary'
  | 'accent-primary'
  | 'outline-primary'
  | 'neutral-primary'
  | 'danger'
  | 'outline-danger'
  | 'link-primary'
  | 'link-neutral';

export interface CustomButtonProps {
  text: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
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

const SIZE_MAP: Record<
  NonNullable<CustomButtonProps['size']>,
  { height: number; paddingHorizontal: number; textVariant: 'Small' | 'Medium' }
> = {
  sm: { height: ControlHeight.buttonSm, paddingHorizontal: 12, textVariant: 'Small' },
  md: { height: ControlHeight.buttonMd, paddingHorizontal: 16, textVariant: 'Medium' },
  lg: { height: ControlHeight.buttonLg, paddingHorizontal: 20, textVariant: 'Medium' },
  xl: { height: ControlHeight.buttonTouch, paddingHorizontal: 20, textVariant: 'Medium' },
};

export const CustomButton: React.FC<CustomButtonProps> = ({
  text,
  onPress,
  variant,
  size = 'xl',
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
  const resolvedVariant: ButtonVariant =
    variant ?? (filled ? 'primary' : 'neutral-primary');
  const sizeTokens = SIZE_MAP[size];

  let backgroundColor: string = 'transparent';
  let resolvedTextColor: string = theme.primaryTextColor;
  let resolvedBorderColor: string | undefined;
  let applyShadow = false;

  switch (resolvedVariant) {
    case 'primary':
      backgroundColor = isDisabled
        ? theme.primaryDisabledColor
        : theme.primaryColour;
      resolvedTextColor = theme.textOnColor;
      break;
    case 'accent-primary':
      backgroundColor = theme.primaryAccentBgColor;
      resolvedTextColor = isDisabled
        ? theme.primaryDisabledColor
        : theme.primaryColour;
      break;
    case 'outline-primary':
      backgroundColor = 'transparent';
      resolvedTextColor = isDisabled
        ? theme.primaryDisabledColor
        : theme.primaryColour;
      resolvedBorderColor = isDisabled
        ? theme.primaryDisabledColor
        : theme.primaryColour;
      break;
    case 'neutral-primary':
      backgroundColor = theme.primaryBackgroundDefaultColor;
      resolvedTextColor = isDisabled
        ? theme.placeholderTextColor
        : theme.secondaryTextColor;
      resolvedBorderColor = theme.borderSubtle01Color;
      applyShadow = !isDisabled;
      break;
    case 'danger':
      backgroundColor = isDisabled
        ? theme.borderErrorColor
        : theme.textErrorColor;
      resolvedTextColor = theme.textOnColor;
      break;
    case 'outline-danger':
      backgroundColor = 'transparent';
      resolvedTextColor = isDisabled
        ? theme.borderErrorColor
        : theme.textErrorColor;
      resolvedBorderColor = isDisabled
        ? theme.borderErrorColor
        : theme.textErrorColor;
      break;
    case 'link-primary':
      backgroundColor = 'transparent';
      resolvedTextColor = isDisabled
        ? theme.primaryDisabledColor
        : theme.primaryColour;
      break;
    case 'link-neutral':
      backgroundColor = 'transparent';
      resolvedTextColor = isDisabled
        ? theme.placeholderTextColor
        : theme.tertiaryTextColor;
      break;
  }

  if (color) {
    backgroundColor = color;
  }
  if (textColor) {
    resolvedTextColor = textColor;
  }

  const borderStyle: ViewStyle =
    removeStroke || (!resolvedBorderColor && !borderColor)
      ? {}
      : {
          borderWidth: BorderWidth.default,
          borderColor: borderColor ?? resolvedBorderColor,
        };

  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.78}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.button,
        {
          height: sizeTokens.height,
          paddingHorizontal: sizeTokens.paddingHorizontal,
          backgroundColor,
        },
        borderStyle,
        applyShadow && !removeStroke ? Shadows.raised100 : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            resolvedVariant === 'primary' || resolvedVariant === 'danger'
              ? theme.textOnColor
              : theme.primaryColour
          }
        />
      ) : (
        <View style={styles.row}>
          {leftIcon ? <View style={styles.iconWrap}>{leftIcon}</View> : null}
          <CustomText
            variant={sizeTokens.textVariant}
            weight="Medium"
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
    width: '100%',
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: 8,
  },
});
