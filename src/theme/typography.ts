import { Platform } from 'react-native';
import type { FontWeightName, TextVariant } from '../types/enums';

export const FONT_FAMILY = Platform.select({
  ios: 'Inter',
  android: 'Inter',
  default: 'Inter',
});

export const FONT_SIZE: Record<TextVariant, number> = {
  H1: 36,
  H2: 32,
  H3: 28,
  H4: 24,
  H5: 20,
  H6: 18,
  Large: 18,
  Medium: 16,
  Small: 14,
  XSmall: 12,
  overline: 12,
};

export const LINE_HEIGHT_RATIO: Record<TextVariant, number> = {
  H1: 1.222,
  H2: 1.25,
  H3: 1.285,
  H4: 1.333,
  H5: 1.4,
  H6: 1.333,
  Large: 1.444,
  Medium: 1.5,
  Small: 1.42,
  XSmall: 1.66,
  overline: 1,
};

export const FONT_WEIGHT_MAP: Record<
  FontWeightName,
  '400' | '500' | '600' | '700' | '800'
> = {
  Regular: '400',
  Medium: '500',
  Semibold: '600',
  Bold: '700',
  ExtraBold: '800',
};
