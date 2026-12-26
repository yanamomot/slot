import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { font, minHitArea, palettes, radius, roomPalettes, shadow, size, space, type ColorScheme } from './tokens';
import { overlays } from './overlays';

/** What the user picked in Account: light (the default), dark, or follow the phone. */
export type ThemePreference = ColorScheme | 'system';

const buildTheme = (scheme: ColorScheme) => ({
  scheme,
  colors: palettes[scheme],
  roomColors: roomPalettes[scheme],
  overlays: overlays[scheme],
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

// The choice is kept on the phone in the plain key-value store of expo-sqlite, not in the encrypted
// database: it is not private, and it is read synchronously, so the first screen (the crash screen
// too) already draws in it.
const PREFERENCE_KEY = 'theme-preference';
const PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

const readSaved = (): string | null => {
  try {
    return Storage.getItemSync(PREFERENCE_KEY);
  } catch (error: unknown) {
    // The crash screen draws in this theme too, so a failed read must not stop it.
    console.error('Could not read the saved theme, using the light one', error);
    return null;
  }
};

const savedPreference = (): ThemePreference => {
  const saved = readSaved();
  if (saved === null) return 'light';
  const known = PREFERENCES.find((item) => item === saved);
  if (!known) {
    console.warn(`Unknown saved theme "${saved}", using the light one`);
    return 'light';
  }
  return known;
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [preference, setSaved] = useState(savedPreference);
  const setPreference = (next: ThemePreference) => {
    setSaved(next);
    try {
      Storage.setItemSync(PREFERENCE_KEY, next);
    } catch (error: unknown) {
      console.error('Could not save the theme; it holds until the app restarts', error);
    }
  };
  const systemScheme = useColorScheme();
  const scheme: ColorScheme = preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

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
