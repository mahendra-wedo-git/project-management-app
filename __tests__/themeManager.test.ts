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
    expect(parseThemeMode(undefined, false)).toBe(ThemeModeOption.dark);
    expect(parseThemeMode(null, false)).toBe(ThemeModeOption.dark);
    expect(serializeThemeMode(ThemeModeOption.lightHighContrast)).toBe(
      THEME_KEYS.LIGHT_CONTRAST,
    );
  });

  it('produces valid color tokens for custom theme overrides', () => {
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
    expect(tokens.primaryTextColor).toBe('#F5F5F5');
    expect(tokens.navBarBackgroundColor).toBe('#181818');
  });
});
