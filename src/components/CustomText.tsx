import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { useTheme } from '../store/hooks';
import {
  FONT_FAMILY,
  FONT_SIZE,
  FONT_WEIGHT_MAP,
  LETTER_SPACING,
  LINE_HEIGHT_RATIO,
} from '../theme/typography';
import type { FontWeightName, TextVariant } from '../types/enums';

export interface CustomTextProps extends TextProps {
  variant?: TextVariant;
  weight?: FontWeightName;
  fontSize?: number;
  color?: string;
  overrideColor?: boolean;
  lineHeight?: number;
  letterSpacing?: number;
  textAlign?: TextStyle['textAlign'];
}

export const CustomText: React.FC<CustomTextProps> = ({
  variant = 'Medium',
  weight = 'Regular',
  fontSize,
  color,
  overrideColor = false,
  lineHeight,
  letterSpacing,
  textAlign,
  style,
  children,
  ...rest
}) => {
  const theme = useTheme();
  const resolvedSize = fontSize ?? FONT_SIZE[variant];
  const resolvedLineHeight =
    lineHeight ?? Math.round(resolvedSize * LINE_HEIGHT_RATIO[variant]);
  const resolvedLetterSpacing =
    letterSpacing ?? (variant ? LETTER_SPACING[variant] : 0);

  const computedStyle: TextStyle = {
    fontFamily: FONT_FAMILY,
    fontSize: resolvedSize,
    lineHeight: resolvedLineHeight,
    letterSpacing: resolvedLetterSpacing,
    fontWeight: FONT_WEIGHT_MAP[weight],
    color: overrideColor && color ? color : color ?? theme.primaryTextColor,
    textAlign,
  };

  return (
    <Text style={[computedStyle, style]} {...rest}>
      {children}
    </Text>
  );
};
