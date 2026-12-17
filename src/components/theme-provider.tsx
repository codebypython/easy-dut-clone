'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loadAccentTheme,
  loadTheme,
  saveAccentTheme,
  saveTheme,
} from '@/lib/storage';
import type { AccentTheme } from '@/lib/types';

export type Theme = 'dark' | 'light';

export interface ThemeContextValue {
  theme: Theme;
  accent: AccentTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setAccent: (accent: AccentTheme) => void;
}

interface ThemeProviderProps {
  children: ReactNode;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme, accent: AccentTheme): void {
  const root = document.documentElement;

  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  root.dataset.accent = accent;
  root.style.colorScheme = theme;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>('dark');
  const [accent, setAccentState] = useState<AccentTheme>('blue');
  const [initialized, setInitialized] = useState(false);

  const loadStoredPreferences = useCallback((): void => {
    let nextTheme: Theme = 'dark';
    let nextAccent: AccentTheme = 'blue';

    try {
      const storedTheme = loadTheme();
      const storedAccent = loadAccentTheme();

      if (storedTheme === 'light' || storedTheme === 'dark') {
        nextTheme = storedTheme;
      }

      nextAccent = storedAccent;
    } catch {
      nextTheme = 'dark';
      nextAccent = 'blue';
    }

    applyTheme(nextTheme, nextAccent);
    setThemeState(nextTheme);
    setAccentState(nextAccent);
    setInitialized(true);
  }, []);

  useEffect(() => {
    loadStoredPreferences();

    const handleStorageUpdated = (): void => {
      loadStoredPreferences();
    };

    window.addEventListener(
      'easy-dut-storage-updated',
      handleStorageUpdated,
    );

    return () => {
      window.removeEventListener(
        'easy-dut-storage-updated',
        handleStorageUpdated,
      );
    };
  }, [loadStoredPreferences]);

  useEffect(() => {
    if (!initialized) return;

    applyTheme(theme, accent);

    try {
      saveTheme(theme);
      saveAccentTheme(accent);
    } catch {
      return;
    }
  }, [accent, initialized, theme]);

  const setTheme = useCallback((nextTheme: Theme) => {
    setThemeState(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  const setAccent = useCallback((nextAccent: AccentTheme) => {
    setAccentState(nextAccent);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, accent, setTheme, toggleTheme, setAccent }),
    [accent, setAccent, setTheme, theme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (context === null) {
    throw new Error('useTheme must be used within a ThemeProvider.');
  }

  return context;
}

export default ThemeProvider;
