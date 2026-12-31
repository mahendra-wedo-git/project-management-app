import { ThemeModeOption } from '../types/enums';
import type { CustomThemeColors } from '../types/models';
import { Colors, PrimaryScale } from './colors';

export const THEME_KEYS = {
  LIGHT: 'light',
  DARK: 'dark',
  LIGHT_CONTRAST: 'light-contrast',
  DARK_CONTRAST: 'dark-contrast',
  CUSTOM: 'custom',
  SYSTEM: 'system',
} as const;

export const DEFAULT_CUSTOM_THEME: CustomThemeColors = {
  theme: 'custom',
  primary: '#3F76FF',
  background: '#FFFFFF',
  text: '#171717',
  sidebarBackground: '#F5F5F5',
  sidebarText: '#171717',
};

function parseRgbOrHex(color: string): { r: number; g: number; b: number } {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map(c => c + c)
        .join('');
    }
    if (hex.length === 8) {
      hex = hex.slice(2);
    }
    const num = parseInt(hex, 16);
    if (!Number.isNaN(num)) {
      return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
      };
    }
  }
  const match = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (match) {
    return {
      r: Number(match[1]),
      g: Number(match[2]),
      b: Number(match[3]),
    };
  }
  return { r: 255, g: 255, b: 255 };
}

export function convertHexToSpecificShade(shade: number, color: string): string {
  const { r, g, b } = parseRgbOrHex(color);
  if (shade <= 100) {
    const decimalValue = (100 - shade) / 100;
    const newR = Math.floor(r + (255 - r) * decimalValue);
    const newG = Math.floor(g + (255 - g) * decimalValue);
    const newB = Math.floor(b + (255 - b) * decimalValue);
    return `rgba(${newR}, ${newG}, ${newB}, 1)`;
  }
  const decimalValue = 1 - Math.ceil((shade - 100) / 100) / 10;
  const newR = Math.ceil(r * decimalValue);
  const newG = Math.ceil(g * decimalValue);
  const newB = Math.ceil(b * decimalValue);
  return `rgba(${newR}, ${newG}, ${newB}, 1)`;
}

export function parseThemeMode(
  themeKey: string | undefined | null,
  systemIsDark = false,
): ThemeModeOption {
  switch (themeKey) {
    case THEME_KEYS.LIGHT:
      return ThemeModeOption.light;
    case THEME_KEYS.DARK:
      return ThemeModeOption.dark;
    case THEME_KEYS.LIGHT_CONTRAST:
      return ThemeModeOption.lightHighContrast;
    case THEME_KEYS.DARK_CONTRAST:
      return ThemeModeOption.darkHighContrast;
    case THEME_KEYS.CUSTOM:
      return ThemeModeOption.custom;
    case THEME_KEYS.SYSTEM:
      return systemIsDark ? ThemeModeOption.dark : ThemeModeOption.light;
    default:
      return ThemeModeOption.light;
  }
}

export function serializeThemeMode(mode: ThemeModeOption): string {
  switch (mode) {
    case ThemeModeOption.light:
      return THEME_KEYS.LIGHT;
    case ThemeModeOption.dark:
      return THEME_KEYS.DARK;
    case ThemeModeOption.lightHighContrast:
      return THEME_KEYS.LIGHT_CONTRAST;
    case ThemeModeOption.darkHighContrast:
      return THEME_KEYS.DARK_CONTRAST;
    case ThemeModeOption.custom:
      return THEME_KEYS.CUSTOM;
    case ThemeModeOption.systemPreferences:
      return THEME_KEYS.SYSTEM;
    default:
      return THEME_KEYS.LIGHT;
  }
}

export interface ThemeTokens {
  theme: ThemeModeOption;
  isDark: boolean;
  primaryTextColor: string;
  secondaryTextColor: string;
  tertiaryTextColor: string;
  text350Color: string;
  placeholderTextColor: string;
  textPrimaryAccentColor: string;
  textOnColor: string;
  textOnColorDisabled: string;
  textErrorColor: string;
  dangerPrimaryColor: string;
  dangerSecondaryColor: string;
  textWarningColor: string;
  textSuccessColor: string;
  textDisabledColor: string;
  disabledButtonColor: string;
  primaryColour: string;
  primaryHoverColor: string;
  primary300Color: string;
  primary500Color: string;
  primaryDisabledColor: string;
  primaryAccentBgColor: string;
  primaryBackgroundDefaultColor: string;
  secondaryBackgroundDefaultColor: string;
  tertiaryBackgroundDefaultColor: string;
  canvasBackgroundColor: string;
  layer2BackgroundColor: string;
  errorBackgroundColor: string;
  ghostHoverColor: string;
  ghostActiveColor: string;
  ghostSelectedColor: string;
  borderSubtle00Color: string;
  borderSubtle01Color: string;
  borderStrong01Color: string;
  borderStrong02Color: string;
  borderPrimaryColor: string;
  borderErrorColor: string;
  borderDisabledColor: string;
  secondaryIcon: string;
  primaryBackgroundSelectedColour: string;
  secondaryBackgroundSelectedColor: string;
  secondaryBackgroundActiveColor: string;
  primaryToastBackgroundColor: string;
  successBackgroundColor: string;
  toastDefaultColor: string;
  toastSuccessColor: string;
  toastWarningColor: string;
  toastErrorColor: string;
  toastDefaultBorderColor: string;
  toastSuccessBorderColor: string;
  toastWarningBorderColor: string;
  toastErrorBorderColor: string;
  toastDefaultTextColor: string;
  toastSuccessTextColor: string;
  toastWarningTextColor: string;
  toastErrorTextColor: string;
  toastLoadingTextColor: string;
  onboardingBackground100: string;
  onboardingBackground200: string;
  onboardingBackground300: string;
  onboardingText100: string;
  onboardingText200: string;
  onboardingText300: string;
  onboardingText400: string;
  onboardingBorder100: string;
  onboardingBorder200: string;
  onboardingBorder300: string;
  shadowColorXS: string;
  navBarBackgroundColor: string;
  navBarTextColor: string;
}

export function buildThemeTokens(
  rawTheme: ThemeModeOption,
  custom: CustomThemeColors = DEFAULT_CUSTOM_THEME,
  systemIsDark = false,
): ThemeTokens {
  const theme =
    rawTheme === ThemeModeOption.systemPreferences
      ? systemIsDark
        ? ThemeModeOption.dark
        : ThemeModeOption.light
      : rawTheme;

  const isDark =
    theme === ThemeModeOption.dark ||
    theme === ThemeModeOption.darkHighContrast;

  const primaryColour =
    theme === ThemeModeOption.custom ? custom.primary : Colors.primaryColor;

  const primaryHoverColor =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(200, custom.primary)
      : PrimaryScale[200];

  const primary300Color =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(300, custom.primary)
      : PrimaryScale[300];

  const primary500Color =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(500, custom.primary)
      : PrimaryScale[500];

  const primaryDisabledColor =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(60, custom.primary)
      : PrimaryScale[60];

  const primaryTextColor =
    theme === ThemeModeOption.light
      ? Colors.lightPrimaryTextColor
      : theme === ThemeModeOption.dark
      ? Colors.darkPrimaryTextColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastPrimaryTextColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastPrimaryTextColor
      : custom.text;

  const placeholderTextColor =
    theme === ThemeModeOption.light
      ? Colors.lightPlaceholderTextColor
      : theme === ThemeModeOption.dark
      ? Colors.darkPlaceholderTextColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastPlaceholderTextColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastPlaceholderTextColor
      : custom.text;

  const secondaryTextColor =
    theme === ThemeModeOption.light
      ? Colors.lightSecondaryTextColor
      : theme === ThemeModeOption.dark
      ? Colors.darkSecondaryTextColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastSecondaryTextColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastSecondaryTextColor
      : custom.text;

  const tertiaryTextColor =
    theme === ThemeModeOption.light
      ? Colors.lightTertiaryTextColor
      : theme === ThemeModeOption.dark
      ? Colors.darkTertiaryTextColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastTertiaryTextColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastTertiaryTextColor
      : custom.text;

  const text350Color =
    theme === ThemeModeOption.light
      ? Colors.lightText350Color
      : theme === ThemeModeOption.dark
      ? Colors.darkText350Color
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastText350Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastText350Color
      : custom.text;

  const borderSubtle00Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderSubtle00Color
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderSubtle00Color
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastBorderSubtle00Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastBorderSubtle00Color
      : convertHexToSpecificShade(70, custom.background);

  const borderSubtle01Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderSubtle01Color
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderSubtle01Color
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastBorderSubtle01Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastBorderSubtle01Color
      : convertHexToSpecificShade(80, custom.background);

  const borderStrong01Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderStrongColor
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderStrongColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastBorderStrongColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastBorderStrongColor
      : convertHexToSpecificShade(90, custom.background);

  const borderStrong02Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderStrong02Color
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderStrong02Color
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastBorderStrong02Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastBorderStrong02Color
      : convertHexToSpecificShade(100, custom.background);

  const borderDisabledColor =
    theme === ThemeModeOption.light
      ? Colors.lightBorderDisabledColor
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderDisabledColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastBorderSubtle00Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastBorderSubtle00Color
      : convertHexToSpecificShade(80, custom.background);

  const primaryBackgroundDefaultColor =
    theme === ThemeModeOption.light || theme === ThemeModeOption.lightHighContrast
      ? Colors.lightPrimaryBackgroundDefaultColor
      : theme === ThemeModeOption.dark ||
        theme === ThemeModeOption.darkHighContrast
      ? Colors.darkPrimaryBackgroundDefaultColor
      : convertHexToSpecificShade(100, custom.background);

  const secondaryBackgroundDefaultColor =
    theme === ThemeModeOption.light || theme === ThemeModeOption.lightHighContrast
      ? Colors.lightSecondaryBackgroundDefaultColor
      : theme === ThemeModeOption.dark ||
        theme === ThemeModeOption.darkHighContrast
      ? Colors.darkSecondaryBackgroundDefaultColor
      : convertHexToSpecificShade(90, custom.background);

  const tertiaryBackgroundDefaultColor =
    theme === ThemeModeOption.light || theme === ThemeModeOption.lightHighContrast
      ? Colors.lightTertiaryBackgroundDefaultColor
      : theme === ThemeModeOption.dark ||
        theme === ThemeModeOption.darkHighContrast
      ? Colors.darkTertiaryBackgroundDefaultColor
      : convertHexToSpecificShade(80, custom.background);

  const canvasBackgroundColor =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(90, custom.background)
      : isDark
      ? Colors.darkCanvasBackgroundColor
      : Colors.lightCanvasBackgroundColor;

  const layer2BackgroundColor =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(100, custom.background)
      : isDark
      ? Colors.darkLayer2BackgroundColor
      : Colors.lightLayer2BackgroundColor;

  const primaryBackgroundSelectedColour =
    theme === ThemeModeOption.light || theme === ThemeModeOption.lightHighContrast
      ? Colors.lightPrimaryBackgroundSelectedColor
      : theme === ThemeModeOption.dark ||
        theme === ThemeModeOption.darkHighContrast
      ? Colors.darkPrimaryBackgroundSelectedColor
      : convertHexToSpecificShade(90, custom.background);

  const secondaryBackgroundSelectedColor =
    theme === ThemeModeOption.light || theme === ThemeModeOption.lightHighContrast
      ? Colors.lightSecondaryBackgroundSelectedColor
      : Colors.darkSecondaryBackgroundSelectedColor;

  const secondaryBackgroundActiveColor =
    theme === ThemeModeOption.light || theme === ThemeModeOption.lightHighContrast
      ? Colors.lightSecondaryBackgroundActiveColor
      : theme === ThemeModeOption.dark ||
        theme === ThemeModeOption.darkHighContrast
      ? Colors.darkSecondaryBackgroundActiveColor
      : convertHexToSpecificShade(
          10,
          convertHexToSpecificShade(100, primaryColour),
        );

  const primaryAccentBgColor =
    theme === ThemeModeOption.custom
      ? convertHexToSpecificShade(10, primaryColour)
      : isDark
      ? Colors.darkSecondaryBackgroundDefaultColor
      : PrimaryScale[10];

  return {
    theme,
    isDark,
    primaryTextColor,
    secondaryTextColor,
    tertiaryTextColor,
    text350Color,
    placeholderTextColor,
    textPrimaryAccentColor:
      theme === ThemeModeOption.custom
        ? primaryColour
        : isDark
        ? Colors.darkTextPrimaryAccentColor
        : Colors.lightTextPrimaryAccentColor,
    textOnColor: Colors.lightTextOnColorColor,
    textOnColorDisabled:
      theme === ThemeModeOption.light ||
      theme === ThemeModeOption.lightHighContrast
        ? Colors.lightTextOnColorDisabledColor
        : theme === ThemeModeOption.dark ||
          theme === ThemeModeOption.darkHighContrast
        ? Colors.darkContrastTextOnColorDisabledColor
        : custom.text,
    textErrorColor:
      theme === ThemeModeOption.custom
        ? Colors.lightTextErrorColor
        : isDark
        ? Colors.darkTextErrorColor
        : Colors.lightTextErrorColor,
    dangerPrimaryColor: isDark
      ? Colors.darkDangerPrimaryColor
      : Colors.lightDangerPrimaryColor,
    dangerSecondaryColor: isDark
      ? Colors.darkDangerSecondaryColor
      : Colors.lightDangerSecondaryColor,
    textWarningColor: isDark
      ? Colors.darkTextWarningColor
      : Colors.lightTextWarningColor,
    textSuccessColor: isDark
      ? Colors.darkTextSuccessColor
      : Colors.lightTextSuccessColor,
    textDisabledColor:
      theme === ThemeModeOption.custom
        ? custom.text
        : isDark
        ? Colors.darkTextDisabledColor
        : Colors.lightTextDisabledColor,
    disabledButtonColor:
      theme === ThemeModeOption.light ||
      theme === ThemeModeOption.lightHighContrast
        ? Colors.lightDisabledButtonColor
        : Colors.darkDisabledButtonColor,
    primaryColour,
    primaryHoverColor,
    primary300Color,
    primary500Color,
    primaryDisabledColor,
    primaryAccentBgColor,
    primaryBackgroundDefaultColor,
    secondaryBackgroundDefaultColor,
    tertiaryBackgroundDefaultColor,
    canvasBackgroundColor,
    layer2BackgroundColor,
    errorBackgroundColor: isDark
      ? Colors.darkErrorBackgroundColor
      : Colors.lightErrorBackgroundColor,
    ghostHoverColor: isDark
      ? Colors.darkGhostHoverColor
      : Colors.lightGhostHoverColor,
    ghostActiveColor: isDark
      ? Colors.darkGhostActiveColor
      : Colors.lightGhostActiveColor,
    ghostSelectedColor: isDark
      ? Colors.darkGhostSelectedColor
      : Colors.lightGhostSelectedColor,
    borderSubtle00Color,
    borderSubtle01Color,
    borderStrong01Color,
    borderStrong02Color,
    borderPrimaryColor:
      theme === ThemeModeOption.custom
        ? convertHexToSpecificShade(40, primaryColour)
        : isDark
        ? Colors.darkBorderPrimaryColor
        : Colors.lightBorderPrimaryColor,
    borderErrorColor: isDark
      ? Colors.darkBorderErrorColor
      : Colors.lightBorderErrorColor,
    borderDisabledColor,
    secondaryIcon:
      theme === ThemeModeOption.light ||
      theme === ThemeModeOption.lightHighContrast
        ? Colors.lightSecondaryIconColor
        : Colors.darkSecondaryIconColor,
    primaryBackgroundSelectedColour,
    secondaryBackgroundSelectedColor,
    secondaryBackgroundActiveColor,
    primaryToastBackgroundColor:
      theme === ThemeModeOption.custom
        ? custom.background
        : isDark
        ? Colors.darkToastBackgroundColor
        : Colors.lightToastBackgroundColor,
    successBackgroundColor: isDark
      ? Colors.darkSuccessBackground
      : Colors.lightSuccessBackground,
    toastDefaultColor: isDark
      ? Colors.toastDefaultColorDark
      : Colors.toastDefaultColorLight,
    toastSuccessColor: isDark
      ? Colors.toastSuccessColorDark
      : Colors.toastSuccessColorLight,
    toastWarningColor: isDark
      ? Colors.toastWarningColorDark
      : Colors.toastWarningColorLight,
    toastErrorColor: isDark
      ? Colors.toastErrorColorDark
      : Colors.toastErrorColorLight,
    toastDefaultBorderColor: isDark
      ? Colors.toastDefaultBorderColorDark
      : Colors.toastDefaultBorderColorLight,
    toastSuccessBorderColor: isDark
      ? Colors.toastSuccessBorderColorDark
      : Colors.toastSuccessBorderColorLight,
    toastWarningBorderColor: isDark
      ? Colors.toastWarningBorderColorDark
      : Colors.toastWarningBorderColorLight,
    toastErrorBorderColor: isDark
      ? Colors.toastErrorBorderColorDark
      : Colors.toastErrorBorderColorLight,
    toastDefaultTextColor: isDark
      ? Colors.toastDefaultTextColorDark
      : Colors.toastDefaultTextColorLight,
    toastSuccessTextColor: isDark
      ? Colors.toastSuccessTextColorDark
      : Colors.toastSuccessTextColorLight,
    toastWarningTextColor: isDark
      ? Colors.toastWarningTextColorDark
      : Colors.toastWarningTextColorLight,
    toastErrorTextColor: isDark
      ? Colors.toastErrorTextColorDark
      : Colors.toastErrorTextColorLight,
    toastLoadingTextColor: isDark
      ? Colors.toastLoadingTextColorDark
      : Colors.toastLoadingTextColorLight,
    onboardingBackground100: isDark
      ? Colors.darkOnboardingBackground100
      : Colors.lightOnboardingBackground100,
    onboardingBackground200: isDark
      ? Colors.darkOnboardingBackground200
      : Colors.lightOnboardingBackground200,
    onboardingBackground300: isDark
      ? Colors.darkOnboardingBackground300
      : Colors.lightOnboardingBackground300,
    onboardingText100: isDark
      ? Colors.darkOnboardingText100
      : Colors.lightOnboardingText100,
    onboardingText200: isDark
      ? Colors.darkOnboardingText200
      : Colors.lightOnboardingText200,
    onboardingText300: isDark
      ? Colors.darkOnboardingText300
      : Colors.lightOnboardingText300,
    onboardingText400: isDark
      ? Colors.darkOnboardingText400
      : Colors.lightOnboardingText400,
    onboardingBorder100: isDark
      ? Colors.darkOnboardingBorder100
      : Colors.lightOnboardingBorder100,
    onboardingBorder200: isDark
      ? Colors.darkOnboardingBorder200
      : Colors.lightOnboardingBorder200,
    onboardingBorder300: isDark
      ? Colors.darkOnboardingBorder300
      : Colors.lightOnboardingBorder300,
    shadowColorXS: isDark ? Colors.darkShadowColorXS : Colors.lightShadowColorXS,
    navBarBackgroundColor:
      theme === ThemeModeOption.custom
        ? custom.sidebarBackground
        : primaryBackgroundDefaultColor,
    navBarTextColor:
      theme === ThemeModeOption.custom
        ? custom.sidebarText
        : placeholderTextColor,
  };
}
