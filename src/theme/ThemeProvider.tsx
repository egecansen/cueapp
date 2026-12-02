import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { useStore } from '../store/store';
import { applyNativeScheme, paintRoot, useSystemScheme } from './systemScheme';
import { themeFor, type Theme } from './tokens';

const ThemeContext = createContext<Theme>(themeFor('light', 'terracotta'));

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useStore((s) => s.settings.theme);
  const accent = useStore((s) => s.settings.accent);
  const system = useSystemScheme();
  const theme = themeFor(preference === 'system' ? system : preference, accent);

  useEffect(() => {
    applyNativeScheme(preference);
  }, [preference]);

  useEffect(() => {
    paintRoot(theme.color.bg);
    if (Platform.OS !== 'web') {
      // The native window behind the React tree: avoids a white flash in dark mode.
      SystemUI.setBackgroundColorAsync(theme.color.bg).catch(() => {});
    }
  }, [theme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

type NamedStyles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * Build a StyleSheet from the current theme, rebuilt only when the theme changes.
 * Pass a factory declared at module scope so its identity is stable.
 */
export function useStyles<T extends NamedStyles<T>>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)) as T, [factory, theme]);
}
