import { Platform, ViewStyle } from 'react-native';

/**
 * Design tokens derived directly from timely-fronted
 * (packages/tailwind-config/tailwind.config.js & src/styles/globals.css).
 */

export const Spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  11: 44,
  12: 48,
  pageX: 20, // matches .px-page-x mobile (1.25rem)
  pageY: 20,
} as const;

export const BorderRadius = {
  none: 0,
  xs: 3, // Checkbox radius (rounded-[3px])
  sm: 4, // Badges & compact chips (rounded)
  md: 6, // Buttons, inputs, small controls (rounded-md)
  lg: 8, // Cards, modals, tab lists (rounded-lg)
  xl: 12,
  xxl: 14,
  sheet: 30, // Premium floating bottom sheet outer radius
  sheetInner: 16, // Card rows & grouped sections inside sheets
  sheetControl: 14, // Buttons & search inputs inside sheets
  full: 9999, // Avatars, toggles, pills
} as const;

export const BorderWidth = {
  none: 0,
  hairline: 0.5, // Card, Input, TextArea (border-[0.5px])
  default: 1, // Buttons, dividers, modals (border)
} as const;

export const ControlHeight = {
  buttonSm: 28, // h-7
  buttonMd: 32, // h-8
  buttonLg: 40, // h-10
  buttonXl: 44, // h-11
  buttonTouch: 48, // Mobile comfortable primary touch target
  inputTouch: 44, // Mobile comfortable input height (matches oauth h-[42px]/h-11)
  appBar: 52,
} as const;

export const Shadows: Record<
  'none' | 'raised100' | 'xs2' | 'xs' | 'sm' | 'md' | 'sheet' | 'onboardingSm',
  ViewStyle
> = {
  none: {},
  // Frontend: 0px 1px 6px -1px #292f3d08, 0px 1px 4px 0px #292f3d0a
  raised100: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#292F3D',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
    },
    android: {
      elevation: 1,
    },
    default: {},
  })!,
  // Frontend: --color-shadow-2xs
  xs2: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#171717',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 2,
    },
    android: {
      elevation: 1,
    },
    default: {},
  })!,
  // Frontend: --color-shadow-xs
  xs: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 4,
    },
    android: {
      elevation: 2,
    },
    default: {},
  })!,
  // Frontend: --color-shadow-sm
  sm: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
    },
    android: {
      elevation: 4,
    },
    default: {},
  })!,
  // Frontend: --color-shadow-md
  md: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 12,
    },
    android: {
      elevation: 6,
    },
    default: {},
  })!,
  // Floating elevated bottom sheet shadow
  sheet: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.16,
      shadowRadius: 32,
    },
    android: {
      elevation: 18,
    },
    default: {},
  })!,
  // Frontend: --color-onboarding-shadow-sm
  onboardingSm: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#7E8BAB',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 16,
    },
    android: {
      elevation: 3,
    },
    default: {},
  })!,
};
