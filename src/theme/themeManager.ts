import { ThemeModeOption } from '../types/enums';
import type { CustomThemeColors } from '../types/models';
import { Colors } from './colors';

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
  sidebarBackground: '#FAFAFA',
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
  const decimalValue = 1 - (shade - 100) / 100 / 10;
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
  placeholderTextColor: string;
  textOnColor: string;
  textOnColorDisabled: string;
  textErrorColor: string;
  textWarningColor: string;
  textSuccessColor: string;
  textDisabledColor: string;
  disabledButtonColor: string;
  primaryColour: string;
  primaryBackgroundDefaultColor: string;
  secondaryBackgroundDefaultColor: string;
  tertiaryBackgroundDefaultColor: string;
  borderSubtle00Color: string;
  borderSubtle01Color: string;
  borderStrong01Color: string;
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
      : theme === ThemeModeOption.lightHighContrast ||
        theme === ThemeModeOption.darkHighContrast
      ? Colors.lightContrastPlaceholderTextColor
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

  const borderSubtle00Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderSubtle00Color
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderSubtle00Color
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.darkBorderSubtle00Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.lightBorderSubtle00Color
      : convertHexToSpecificShade(100, custom.background);

  const borderSubtle01Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderSubtle01Color
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderSubtle01Color
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.darkBorderSubtle01Color
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.lightBorderSubtle01Color
      : convertHexToSpecificShade(200, custom.background);

  const borderStrong01Color =
    theme === ThemeModeOption.light
      ? Colors.lightBorderStrongColor
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderStrongColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.lightContrastBorderStrongColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.darkContrastBorderStrongColor
      : convertHexToSpecificShade(300, custom.background);

  const borderDisabledColor =
    theme === ThemeModeOption.light
      ? Colors.lightBorderDisabledColor
      : theme === ThemeModeOption.dark
      ? Colors.darkBorderDisabledColor
      : theme === ThemeModeOption.lightHighContrast
      ? Colors.darkBorderDisabledColor
      : theme === ThemeModeOption.darkHighContrast
      ? Colors.lightBorderDisabledColor
      : convertHexToSpecificShade(150, custom.background);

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

  return {
    theme,
    isDark,
    primaryTextColor,
    secondaryTextColor,
    tertiaryTextColor,
    placeholderTextColor,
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
    primaryBackgroundDefaultColor,
    secondaryBackgroundDefaultColor,
    tertiaryBackgroundDefaultColor,
    borderSubtle00Color,
    borderSubtle01Color,
    borderStrong01Color,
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
    toastDefaultBorderColor: Colors.toastDefaultBorderColor,
    toastSuccessBorderColor: Colors.toastSuccessBorderColor,
    toastWarningBorderColor: Colors.toastWarningBorderColor,
    toastErrorBorderColor: Colors.toastErrorBorderColor,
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
