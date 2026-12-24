import { createContext, useContext, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import {
  font,
  minHitArea,
  palettes,
  radius,
  roomPalettes,
  shadow,
  size,
  space,
  type ColorScheme,
} from './tokens';

/** What the user picked in Account: light (the default), dark, or follow the phone. */
export type ThemePreference = ColorScheme | 'system';

const buildTheme = (scheme: ColorScheme) => ({
  scheme,
  colors: palettes[scheme],
  roomColors: roomPalettes[scheme],
  font,
  space,
  radius,
  size,
  minHitArea,
  shadow,
});

export type Theme = ReturnType<typeof buildTheme>;

const themes: Readonly<Record<ColorScheme, Theme>> = {
  light: buildTheme('light'),
  dark: buildTheme('dark'),
};

type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  // Kept in memory for now; it is persisted once the Account screen exists.
  const [preference, setPreference] = useState<ThemePreference>('light');
  const systemScheme = useColorScheme();
  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  return (
    <ThemeContext.Provider value={{ theme: themes[scheme], preference, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
};

const useThemeContext = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (context === null) {
    throw new Error('useTheme must be used inside <ThemeProvider>');
  }
  return context;
};

/** The current theme: colours of the active palette plus every size token. */
export const useTheme = (): Theme => useThemeContext().theme;

/** The user's theme choice and its setter, for the Account screen. */
export const useThemePreference = () => {
  const { preference, setPreference } = useThemeContext();
  return { preference, setPreference };
};
