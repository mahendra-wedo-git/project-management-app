import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Appearance } from 'react-native';
import { APIs } from '../../api/endpoints';
import { apiRequest, extractErrorMessage } from '../../api/httpClient';
import { HttpMethod, ThemeModeOption } from '../../types/enums';
import type { CustomThemeColors } from '../../types/models';
import {
  DEFAULT_CUSTOM_THEME,
  parseThemeMode,
  serializeThemeMode,
  THEME_KEYS,
} from '../../theme/themeManager';
import { StorageService } from '../../utils/storage';

interface ThemeState {
  mode: ThemeModeOption;
  rawThemeKey: string;
  customColors: CustomThemeColors;
  systemIsDark: boolean;
}

const initialState: ThemeState = {
  mode: ThemeModeOption.light,
  rawThemeKey: THEME_KEYS.LIGHT,
  customColors: DEFAULT_CUSTOM_THEME,
  systemIsDark: Appearance.getColorScheme() === 'dark',
};

export const loadStoredTheme = createAsyncThunk(
  'theme/loadStoredTheme',
  async () => {
    const stored = await StorageService.loadTheme();
    const systemIsDark = Appearance.getColorScheme() === 'dark';
    return {
      themeKey: stored.themeKey,
      customColors: stored.customColors,
      systemIsDark,
    };
  },
);

export const updateAppTheme = createAsyncThunk<
  {
    themeKey: string;
    mode: ThemeModeOption;
    customColors: CustomThemeColors;
  },
  {
    themeData: Record<string, any>;
    syncServer?: boolean;
  }
>(
  'theme/updateAppTheme',
  async ({ themeData, syncServer = true }, { getState, rejectWithValue }) => {
    try {
      const state = getState() as { theme: ThemeState };
      const inner =
        themeData.theme && typeof themeData.theme === 'object'
          ? themeData.theme
          : themeData;
      const requestedKey = String(inner.theme ?? THEME_KEYS.LIGHT);
      const customColors: CustomThemeColors = {
        theme: THEME_KEYS.CUSTOM,
        primary: String(inner.primary ?? state.theme.customColors.primary),
        background: String(
          inner.background ?? state.theme.customColors.background,
        ),
        text: String(inner.text ?? state.theme.customColors.text),
        sidebarBackground: String(
          inner.sidebarBackground ?? state.theme.customColors.sidebarBackground,
        ),
        sidebarText: String(
          inner.sidebarText ?? state.theme.customColors.sidebarText,
        ),
      };

      const systemIsDark = Appearance.getColorScheme() === 'dark';
      const parsedMode =
        requestedKey === THEME_KEYS.SYSTEM
          ? ThemeModeOption.systemPreferences
          : parseThemeMode(requestedKey, systemIsDark);

      await StorageService.saveTheme(requestedKey, customColors);

      if (syncServer) {
        await apiRequest({
          url: APIs.profile,
          method: HttpMethod.patch,
          hasAuth: true,
          data: themeData,
        });
      }

      return {
        themeKey: requestedKey,
        mode: parsedMode,
        customColors,
      };
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setSystemIsDark(state, action: PayloadAction<boolean>) {
      state.systemIsDark = action.payload;
    },
    setThemeModeLocal(
      state,
      action: PayloadAction<{
        mode: ThemeModeOption;
        customColors?: CustomThemeColors;
      }>,
    ) {
      state.mode = action.payload.mode;
      state.rawThemeKey = serializeThemeMode(action.payload.mode);
      if (action.payload.customColors) {
        state.customColors = action.payload.customColors;
      }
    },
  },
  extraReducers: builder => {
    builder
      .addCase(loadStoredTheme.fulfilled, (state, action) => {
        const { themeKey, customColors, systemIsDark } = action.payload;
        state.rawThemeKey = themeKey;
        state.systemIsDark = systemIsDark;
        state.customColors = customColors;
        state.mode =
          themeKey === THEME_KEYS.SYSTEM
            ? ThemeModeOption.systemPreferences
            : parseThemeMode(themeKey, systemIsDark);
      })
      .addCase(updateAppTheme.fulfilled, (state, action) => {
        state.rawThemeKey = action.payload.themeKey;
        state.mode = action.payload.mode;
        state.customColors = action.payload.customColors;
      });
  },
});

export const { setSystemIsDark, setThemeModeLocal } = themeSlice.actions;
export default themeSlice.reducer;
