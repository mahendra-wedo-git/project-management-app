/**
 * Color palette sourced directly from timely-fronted/src/styles/globals.css.
 * Do not introduce unrelated brand colors here.
 */

export const PrimaryScale = {
  10: 'rgba(236, 241, 255, 1)', // #ECF1FF
  20: 'rgba(217, 228, 255, 1)', // #D9E4FF
  30: 'rgba(197, 214, 255, 1)', // #C5D6FF
  40: 'rgba(178, 200, 255, 1)', // #B2C8FF
  50: 'rgba(159, 187, 255, 1)', // #9FBBFF
  60: 'rgba(140, 173, 255, 1)', // #8CADFF
  70: 'rgba(121, 159, 255, 1)', // #799FFF
  80: 'rgba(101, 145, 255, 1)', // #6591FF
  90: 'rgba(82, 132, 255, 1)', // #5284FF
  100: 'rgba(63, 118, 255, 1)', // #3F76FF
  200: 'rgba(57, 106, 230, 1)', // #396AE6
  300: 'rgba(50, 94, 204, 1)', // #325ECC
  400: 'rgba(44, 83, 179, 1)', // #2C53B3
  500: 'rgba(38, 71, 153, 1)', // #264799
  600: 'rgba(32, 59, 128, 1)', // #203B80
  700: 'rgba(25, 47, 102, 1)', // #192F66
  800: 'rgba(19, 35, 76, 1)', // #13234C
  900: 'rgba(13, 24, 51, 1)', // #0D1833
} as const;

export const ErrorScale = {
  10: 'rgba(255, 252, 252, 1)', // #FFFCFC
  20: 'rgba(255, 247, 247, 1)', // #FFF7F7
  30: 'rgba(255, 219, 220, 1)', // #FFDBDC
  100: 'rgba(244, 170, 170, 1)', // #F4AAAA
  200: 'rgba(220, 62, 62, 1)', // #DC3E3E
  500: 'rgba(140, 51, 58, 1)', // #8C333A
} as const;

export const Colors = {
  primaryColor: PrimaryScale[100],
  primaryHoverColor: PrimaryScale[200],
  primaryDisabledColor: PrimaryScale[60],
  primaryLightColor: 'rgba(63, 118, 255, 0.1)',
  primaryAccentBackground: 'rgba(63, 118, 255, 0.2)',
  greyColor: 'rgba(130, 130, 130, 1)', // --color-text-350
  lightGreeyColor: 'rgba(232, 232, 232, 1)', // --color-background-80
  lightYellowColor: 'rgba(255, 186, 24, 0.16)',
  strokeColor: '#E5E5E5', // --color-border-200
  lightGreyTextColor: '#A3A3A3', // --color-text-400
  greenWithOpacity: 'rgba(62, 155, 79, 0.1)',
  greenHighLight: '#3E9B4F', // --color-toast-success-text
  lightGreyBoxColor: '#F5F5F5', // --color-background-90

  lightStrokeColor: 'rgba(185, 185, 185, 1)', // --color-border-400
  lightBackgroundColor: '#FFFFFF',
  lightSecondaryBackgroundColor: '#F5F5F5',
  bottomNavTextColor: '#A3A3A3',

  darkStrokeColor: 'rgba(58, 58, 58, 1)', // --color-border-400 dark
  darkBackgroundColor: 'rgba(21, 20, 20, 1)', // #151414
  darkSecondaryBGC: 'rgba(27, 25, 26, 1)', // #1B191A
  darkCircleAvatarColor: 'rgba(34, 34, 34, 1)',
  darkThemeBorder: 'rgba(38, 38, 38, 1)', // --color-border-200 dark
  textFieldFilledColor: '#F5F5F5',

  // Canvas & Layer surfaces (--bg-canvas, --bg-layer-2, --bg-layer-ghost-*)
  lightCanvasBackgroundColor: 'rgba(240, 240, 240, 1)', // #F0F0F0
  darkCanvasBackgroundColor: 'rgba(16, 15, 15, 1)', // #100F0F
  lightLayer2BackgroundColor: 'rgba(255, 255, 255, 1)', // #FFFFFF
  darkLayer2BackgroundColor: 'rgba(32, 30, 31, 1)', // #201E1F
  lightGhostSelectedColor: 'rgba(12, 10, 11, 0.15)',
  darkGhostSelectedColor: 'rgba(239, 239, 239, 0.15)',
  lightGhostActiveColor: 'rgba(12, 10, 11, 0.06)',
  darkGhostActiveColor: 'rgba(255, 255, 255, 0.07)',
  lightGhostHoverColor: 'rgba(0, 0, 0, 0.05)',
  darkGhostHoverColor: 'rgba(255, 255, 255, 0.05)',

  // Backgrounds (--color-background-100 / 90 / 80)
  lightPrimaryBackgroundDefaultColor: 'rgba(255, 255, 255, 1)', // #FFFFFF
  darkPrimaryBackgroundDefaultColor: 'rgba(21, 20, 20, 1)', // #151414
  lightPrimaryBackgroundHoverColor: 'rgba(245, 245, 245, 1)', // #F5F5F5
  darkPrimaryBackgroundHoverColor: 'rgba(27, 25, 26, 1)', // #1B191A
  lightPrimaryBackgroundSelectedColor: 'rgba(232, 232, 232, 1)', // #E8E8E8
  darkPrimaryBackgroundSelectedColor: 'rgba(44, 44, 44, 1)', // #2C2C2C
  lightPrimaryBackgroundActiveColor: PrimaryScale[10], // #ECF1FF
  darkPrimaryBackgroundActiveColor: PrimaryScale[900], // #0D1833

  lightSecondaryBackgroundDefaultColor: 'rgba(245, 245, 245, 1)', // #F5F5F5
  darkSecondaryBackgroundDefaultColor: 'rgba(27, 25, 26, 1)', // #1B191A
  lightSecondaryBackgroundSelectedColor: 'rgba(229, 229, 229, 1)', // #E5E5E5
  darkSecondaryBackgroundSelectedColor: 'rgba(38, 38, 38, 1)', // #262626
  lightSecondaryBackgroundActiveColor: PrimaryScale[10], // #ECF1FF
  darkSecondaryBackgroundActiveColor: PrimaryScale[900], // #0D1833

  lightTertiaryBackgroundDefaultColor: 'rgba(232, 232, 232, 1)', // #E8E8E8
  darkTertiaryBackgroundDefaultColor: 'rgba(44, 44, 44, 1)', // #2C2C2C
  lightTertiaryBackgroundSelectedColor: 'rgba(229, 229, 229, 1)',
  darkTertiaryBackgroundSelectedColor: 'rgba(46, 46, 46, 1)',

  // Text (--color-text-100 / 200 / 300 / 350 / 400)
  lightPrimaryTextColor: 'rgba(23, 23, 23, 1)', // #171717
  darkPrimaryTextColor: 'rgba(229, 229, 229, 1)', // #E5E5E5
  lightContrastPrimaryTextColor: 'rgba(11, 11, 11, 1)', // #0B0B0B
  darkContrastPrimaryTextColor: 'rgba(250, 250, 250, 1)', // #FAFAFA

  lightSecondaryTextColor: 'rgba(58, 58, 58, 1)', // #3A3A3A
  darkSecondaryTextColor: 'rgba(163, 163, 163, 1)', // #A3A3A3
  lightContrastSecondaryTextColor: 'rgba(38, 38, 38, 1)', // #262626
  darkContrastSecondaryTextColor: 'rgba(241, 241, 241, 1)', // #F1F1F1

  lightTertiaryTextColor: 'rgba(85, 80, 82, 1)', // #555052
  darkTertiaryTextColor: 'rgba(206, 203, 204, 1)', // #CECBCC
  lightContrastTertiaryTextColor: 'rgba(85, 80, 82, 1)', // #555052
  darkContrastTertiaryTextColor: 'rgba(206, 203, 204, 1)', // #CECBCC

  lightText350Color: 'rgba(130, 130, 130, 1)',
  darkText350Color: 'rgba(130, 130, 130, 1)',
  lightContrastText350Color: 'rgba(80, 80, 80, 1)',
  darkContrastText350Color: 'rgba(190, 190, 190, 1)',

  lightPlaceholderTextColor: 'rgba(163, 163, 163, 1)', // #A3A3A3
  darkPlaceholderTextColor: 'rgba(82, 82, 82, 1)', // #525252
  lightContrastPlaceholderTextColor: 'rgba(115, 115, 115, 1)', // #737373
  darkContrastPlaceholderTextColor: 'rgba(115, 115, 115, 1)', // #737373

  lightTextPrimaryAccentColor: PrimaryScale[100], // --color-text-primary light
  darkTextPrimaryAccentColor: PrimaryScale[40], // --color-text-primary dark

  lightTextOnColorColor: 'rgba(255, 255, 255, 1)',
  lightTextOnColorDisabledColor: 'rgba(241, 241, 241, 1)',
  darkContrastTextOnColorDisabledColor: 'rgba(38, 38, 38, 1)',

  // Semantic error / danger tokens (from oklch conversions in globals.css)
  lightTextErrorColor: ErrorScale[200], // rgb(220, 62, 62)
  darkTextErrorColor: ErrorScale[100], // rgb(244, 170, 170)
  lightDangerPrimaryColor: '#A5261D', // --red-800 light
  lightDangerSecondaryColor: '#BF2C22', // --red-700 light
  darkDangerPrimaryColor: '#EEA5A0', // --red-800 dark
  darkDangerSecondaryColor: '#E8847D', // --red-700 dark
  lightErrorBackgroundColor: ErrorScale[20], // --color-background-error light
  darkErrorBackgroundColor: 'rgba(27, 25, 26, 1)', // --color-background-error dark

  lightTextWarningColor: 'rgba(255, 186, 24, 1)', // --color-toast-warning-text
  darkTextWarningColor: 'rgba(255, 186, 24, 1)',
  lightTextSuccessColor: 'rgba(62, 155, 79, 1)', // --color-toast-success-text light
  darkTextSuccessColor: 'rgba(178, 221, 181, 1)', // --color-toast-success-text dark
  lightTextDisabledColor: 'rgba(163, 163, 163, 1)',
  darkTextDisabledColor: 'rgba(82, 82, 82, 1)',

  // Borders (--color-border-100 / 200 / 300 / 400)
  lightBorderSubtle00Color: 'rgba(245, 245, 245, 1)', // #F5F5F5
  darkBorderSubtle00Color: 'rgba(34, 34, 34, 1)', // #222222
  lightContrastBorderSubtle00Color: 'rgba(34, 34, 34, 1)',
  darkContrastBorderSubtle00Color: 'rgba(245, 245, 245, 1)',

  lightBorderSubtle01Color: 'rgba(229, 229, 229, 1)', // #E5E5E5
  darkBorderSubtle01Color: 'rgba(38, 38, 38, 1)', // #262626
  lightContrastBorderSubtle01Color: 'rgba(38, 38, 38, 1)',
  darkContrastBorderSubtle01Color: 'rgba(229, 229, 229, 1)',

  lightBorderStrongColor: 'rgba(212, 212, 212, 1)', // #D4D4D4
  darkBorderStrongColor: 'rgba(46, 46, 46, 1)', // #2E2E2E
  lightContrastBorderStrongColor: 'rgba(46, 46, 46, 1)',
  darkContrastBorderStrongColor: 'rgba(212, 212, 212, 1)',

  lightBorderStrong02Color: 'rgba(185, 185, 185, 1)', // #B9B9B9
  darkBorderStrong02Color: 'rgba(58, 58, 58, 1)', // #3A3A3A
  lightContrastBorderStrong02Color: 'rgba(58, 58, 58, 1)',
  darkContrastBorderStrong02Color: 'rgba(185, 185, 185, 1)',

  lightBorderPrimaryColor: PrimaryScale[40],
  darkBorderPrimaryColor: PrimaryScale[200],
  lightBorderErrorColor: ErrorScale[100],
  darkBorderErrorColor: ErrorScale[500],

  lightBorderDisabledColor: 'rgba(241, 241, 241, 1)',
  darkBorderDisabledColor: 'rgba(27, 25, 26, 1)',

  // Icons & Buttons
  lightSecondaryIconColor: 'rgba(85, 80, 82, 1)',
  darkSecondaryIconColor: 'rgba(206, 203, 204, 1)',
  lightDisabledButtonColor: 'rgba(229, 229, 229, 1)',
  darkDisabledButtonColor: 'rgba(38, 38, 38, 1)',
  lightPrimaryButtonDangerColor: ErrorScale[200],

  // Toasts (exact from globals.css --color-toast-*)
  lightToastBackgroundColor: 'rgba(253, 253, 254, 1)',
  darkToastBackgroundColor: 'rgba(46, 46, 46, 1)',
  lightSuccessBackground: 'rgba(253, 253, 254, 1)',
  darkSuccessBackground: 'rgba(42, 126, 59, 0.16)',

  toastDefaultColorLight: 'rgba(253, 253, 254, 1)',
  toastSuccessColorLight: 'rgba(253, 253, 254, 1)',
  toastWarningColorLight: 'rgba(254, 253, 251, 1)',
  toastErrorColorLight: ErrorScale[10], // rgb(255, 252, 252)

  toastDefaultColorDark: 'rgba(46, 46, 46, 1)',
  toastSuccessColorDark: 'rgba(46, 46, 46, 1)',
  toastWarningColorDark: 'rgba(46, 46, 46, 1)',
  toastErrorColorDark: 'rgba(46, 46, 46, 1)',

  toastDefaultBorderColorLight: 'rgba(210, 222, 255, 1)',
  toastSuccessBorderColorLight: 'rgba(218, 241, 219, 1)',
  toastWarningBorderColorLight: 'rgba(255, 247, 194, 1)',
  toastErrorBorderColorLight: ErrorScale[30], // rgb(255, 219, 220)

  toastDefaultBorderColorDark: 'rgba(58, 91, 199, 1)',
  toastSuccessBorderColorDark: 'rgba(42, 126, 59, 1)',
  toastWarningBorderColorDark: 'rgba(79, 52, 34, 1)',
  toastErrorBorderColorDark: 'rgba(100, 23, 35, 1)',

  toastDefaultTextColorLight: 'rgba(51, 88, 212, 1)',
  toastSuccessTextColorLight: 'rgba(62, 155, 79, 1)',
  toastWarningTextColorLight: 'rgba(255, 186, 24, 1)',
  toastErrorTextColorLight: ErrorScale[200],
  toastLoadingTextColorLight: 'rgba(28, 32, 36, 1)',

  toastDefaultTextColorDark: 'rgba(141, 164, 239, 1)',
  toastSuccessTextColorDark: 'rgba(178, 221, 181, 1)',
  toastWarningTextColorDark: 'rgba(255, 186, 24, 1)',
  toastErrorTextColorDark: 'rgba(206, 44, 49, 1)',
  toastLoadingTextColorDark: 'rgba(255, 255, 255, 1)',

  // Backwards-compatible aliases
  toastDefaultBorderColor: 'rgba(210, 222, 255, 1)',
  toastSuccessBorderColor: 'rgba(218, 241, 219, 1)',
  toastWarningBorderColor: 'rgba(255, 247, 194, 1)',
  toastErrorBorderColor: ErrorScale[30],

  // Onboarding surfaces (from globals.css --color-onboarding-*)
  lightOnboardingBackground100: 'rgba(236, 241, 255, 1)',
  lightOnboardingBackground200: 'rgba(255, 255, 255, 1)',
  lightOnboardingBackground300: 'rgba(236, 241, 255, 1)',
  lightOnboardingBackground400: 'rgba(177, 206, 250, 1)',
  lightOnboardingText100: 'rgba(23, 23, 23, 1)',
  lightOnboardingText200: 'rgba(58, 58, 58, 1)',
  lightOnboardingText300: 'rgba(82, 82, 82, 1)',
  lightOnboardingText400: 'rgba(163, 163, 163, 1)',
  lightOnboardingBorder100: 'rgba(229, 229, 229, 1)',
  lightOnboardingBorder200: 'rgba(217, 228, 255, 1)',
  lightOnboardingBorder300: 'rgba(229, 229, 229, 0.5)',

  darkOnboardingBackground100: 'rgba(54, 58, 64, 1)',
  darkOnboardingBackground200: 'rgba(40, 42, 45, 1)',
  darkOnboardingBackground300: 'rgba(40, 42, 45, 1)',
  darkOnboardingBackground400: 'rgba(67, 72, 79, 1)',
  darkOnboardingText100: 'rgba(237, 238, 240, 1)',
  darkOnboardingText200: 'rgba(176, 180, 187, 1)',
  darkOnboardingText300: 'rgba(118, 123, 132, 1)',
  darkOnboardingText400: 'rgba(105, 110, 119, 1)',
  darkOnboardingBorder100: 'rgba(54, 58, 64, 1)',
  darkOnboardingBorder200: 'rgba(54, 58, 64, 1)',
  darkOnboardingBorder300: 'rgba(34, 35, 38, 0.5)',

  lightShadowColorXS: 'rgba(0, 0, 0, 0.16)',
  darkShadowColorXS: 'rgba(0, 0, 0, 0.2)',
  splashBackground: '#100F0F', // --bg-canvas dark
} as const;

export const LABEL_COLORS = [
  '#FF6900',
  '#FCB900',
  '#7BDCB5',
  '#00D084',
  '#8ED1FC',
  '#0693E3',
  '#ABB8C3',
  '#EB144C',
  '#F78DA7',
  '#9900EF',
];

export const AVATAR_PALETTE = [
  'rgba(99, 88, 236, 1)',
  'rgba(105, 26, 188, 1)',
  'rgba(174, 63, 202, 1)',
  'rgba(82, 171, 159, 1)',
  'rgba(60, 118, 105, 1)',
  'rgba(134, 123, 98, 1)',
  'rgba(162, 103, 101, 1)',
  'rgba(195, 79, 93, 1)',
  'rgba(218, 136, 74, 1)',
];

export function getPaletteColor(index: number): string {
  return AVATAR_PALETTE[Math.abs(index) % AVATAR_PALETTE.length];
}
