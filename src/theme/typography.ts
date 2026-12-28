import { Platform } from 'react-native';
import type { FontWeightName, TextVariant } from '../types/enums';

/**
 * Typography system matching timely-fronted:
 * - packages/propel/src/styles/fonts/index.css (Inter)
 * - packages/tailwind-config/tailwind.config.js (h1-h6, body-md/sm/xs/2xs, caption-md/sm/xs)
 */

export const FONT_FAMILY = Platform.select({
  ios: 'Inter',
  android: 'Inter',
  default: 'Inter',
});

export const FONT_SIZE: Record<TextVariant, number> = {
  H1: 32, // 2rem
  H2: 28, // 1.75rem
  H3: 24, // 1.5rem
  H4: 20, // 1.25rem
  H5: 18, // 1.125rem
  H6: 16, // 1rem
  Large: 16, // body-md: 1rem
  Medium: 14, // body-sm: 0.875rem
  Small: 13, // body-xs: 0.8125rem
  XSmall: 12, // body-2xs / caption-md: 0.75rem
  overline: 11, // caption-sm: 0.6875rem
};

export const LINE_HEIGHT_RATIO: Record<TextVariant, number> = {
  H1: 1.2,
  H2: 1.2,
  H3: 1.2,
  H4: 1.2,
  H5: 1.2,
  H6: 1.3,
  Large: 1.54,
  Medium: 1.54,
  Small: 1.54,
  XSmall: 1.54,
  overline: 1.2,
};

export const LETTER_SPACING: Record<TextVariant, number> = {
  H1: 0,
  H2: 0,
  H3: 0,
  H4: 0,
  H5: 0,
  H6: 0,
  Large: 0,
  Medium: 0,
  Small: 0,
  XSmall: 0,
  overline: 0.11, // 0.01em at 11px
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
