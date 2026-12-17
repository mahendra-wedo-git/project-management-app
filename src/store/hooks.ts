import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from './store';
import { buildThemeTokens, type ThemeTokens } from '../theme/themeManager';
import { useMemo } from 'react';

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

export function useTheme(): ThemeTokens {
  const { mode, customColors, systemIsDark } = useAppSelector(s => s.theme);
  return useMemo(
    () => buildThemeTokens(mode, customColors, systemIsDark),
    [mode, customColors, systemIsDark],
  );
}
