import { PrimaryScale } from '../src/theme/colors';
import {
  buildThemeTokens,
  parseThemeMode,
  serializeThemeMode,
  THEME_KEYS,
} from '../src/theme/themeManager';
import { ThemeModeOption } from '../src/types/enums';

describe('themeManager', () => {
  it('parses and serializes all 5 theme modes and system preference', () => {
    expect(parseThemeMode(THEME_KEYS.LIGHT, false)).toBe(ThemeModeOption.light);
    expect(parseThemeMode(THEME_KEYS.DARK, false)).toBe(ThemeModeOption.dark);
    expect(parseThemeMode(THEME_KEYS.LIGHT_CONTRAST, false)).toBe(
      ThemeModeOption.lightHighContrast,
    );
    expect(parseThemeMode(THEME_KEYS.DARK_CONTRAST, false)).toBe(
      ThemeModeOption.darkHighContrast,
    );
    expect(parseThemeMode(THEME_KEYS.CUSTOM, false)).toBe(ThemeModeOption.custom);
    expect(parseThemeMode(THEME_KEYS.SYSTEM, true)).toBe(ThemeModeOption.dark);
    expect(parseThemeMode(undefined, false)).toBe(ThemeModeOption.light);
    expect(parseThemeMode(null, false)).toBe(ThemeModeOption.light);
    expect(serializeThemeMode(ThemeModeOption.lightHighContrast)).toBe(
      THEME_KEYS.LIGHT_CONTRAST,
    );
  });

  it('matches timely-fronted primary color scale and semantic tokens', () => {
    expect(PrimaryScale[10]).toBe('rgba(236, 241, 255, 1)');
    expect(PrimaryScale[60]).toBe('rgba(140, 173, 255, 1)');
    expect(PrimaryScale[100]).toBe('rgba(63, 118, 255, 1)');
    expect(PrimaryScale[200]).toBe('rgba(57, 106, 230, 1)');
    expect(PrimaryScale[300]).toBe('rgba(50, 94, 204, 1)');
    expect(PrimaryScale[500]).toBe('rgba(38, 71, 153, 1)');
    expect(PrimaryScale[900]).toBe('rgba(13, 24, 51, 1)');

    const light = buildThemeTokens(ThemeModeOption.light);
    expect(light.primaryColour).toBe('rgba(63, 118, 255, 1)');
    expect(light.primaryHoverColor).toBe('rgba(57, 106, 230, 1)');
    expect(light.primary300Color).toBe('rgba(50, 94, 204, 1)');
    expect(light.primary500Color).toBe('rgba(38, 71, 153, 1)');
    expect(light.primaryBackgroundDefaultColor).toBe('rgba(255, 255, 255, 1)');
    expect(light.secondaryBackgroundDefaultColor).toBe('rgba(245, 245, 245, 1)');
    expect(light.tertiaryBackgroundDefaultColor).toBe('rgba(232, 232, 232, 1)');
    expect(light.secondaryBackgroundActiveColor).toBe('rgba(236, 241, 255, 1)');
    expect(light.canvasBackgroundColor).toBe('rgba(240, 240, 240, 1)');
    expect(light.textErrorColor).toBe('rgba(220, 62, 62, 1)');

    const dark = buildThemeTokens(ThemeModeOption.dark);
    expect(dark.primaryColour).toBe('rgba(63, 118, 255, 1)');
    expect(dark.primary300Color).toBe('rgba(50, 94, 204, 1)');
    expect(dark.primary500Color).toBe('rgba(38, 71, 153, 1)');
    expect(dark.primaryBackgroundDefaultColor).toBe('rgba(21, 20, 20, 1)');
    expect(dark.secondaryBackgroundDefaultColor).toBe('rgba(27, 25, 26, 1)');
    expect(dark.tertiaryBackgroundDefaultColor).toBe('rgba(44, 44, 44, 1)');
    expect(dark.canvasBackgroundColor).toBe('rgba(16, 15, 15, 1)');
    expect(dark.layer2BackgroundColor).toBe('rgba(32, 30, 31, 1)');
    expect(dark.textErrorColor).toBe('rgba(244, 170, 170, 1)');
  });

  it('produces valid color tokens and derived primary shades for custom theme overrides', () => {
    const tokens = buildThemeTokens(
      ThemeModeOption.custom,
      {
        primary: '#FF5500',
        background: '#121212',
        text: '#F5F5F5',
        sidebarBackground: '#181818',
        sidebarText: '#FFFFFF',
      },
      false,
    );
    expect(tokens.primaryColour).toBe('#FF5500');
    expect(tokens.primary300Color).not.toBe(PrimaryScale[300]);
    expect(tokens.primary500Color).not.toBe(PrimaryScale[500]);
    expect(tokens.primaryTextColor).toBe('#F5F5F5');
    expect(tokens.navBarBackgroundColor).toBe('#181818');
  });
});
