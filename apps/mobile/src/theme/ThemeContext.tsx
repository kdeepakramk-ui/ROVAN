import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

export type MobileThemeMode = 'light' | 'dark';

export interface MobileThemeColors {
  bg: string;
  surface: string;
  subtle: string;
  border: string;
  text: string;
  textSecondary: string;
  muted: string;
  accent: string;
  accentSoft: string;
  heroBg: string;
  heroSub: string;
  tabBarBg: string;
  greenBg: string;
  greenFg: string;
  amberBg: string;
  amberFg: string;
  redBg: string;
  redFg: string;
  blueBg: string;
  blueFg: string;
}

const LIGHT_COLORS: MobileThemeColors = {
  bg: '#f1f5f9',
  surface: '#ffffff',
  subtle: '#f8fafc',
  border: '#e2e8f0',
  text: '#0f172a',
  textSecondary: '#334155',
  muted: '#64748b',
  accent: '#0d9488',
  accentSoft: '#ccfbf1',
  heroBg: '#0f172a',
  heroSub: '#cbd5e1',
  tabBarBg: '#ffffff',
  greenBg: '#dcfce7',
  greenFg: '#166534',
  amberBg: '#fef3c7',
  amberFg: '#92400e',
  redBg: '#fee2e2',
  redFg: '#b91c1c',
  blueBg: '#dbeafe',
  blueFg: '#1e40af',
};

const DARK_COLORS: MobileThemeColors = {
  bg: '#090e1a',
  surface: '#111827',
  subtle: '#162033',
  border: '#1e293b',
  text: '#f8fafc',
  textSecondary: '#cbd5e1',
  muted: '#94a3b8',
  accent: '#14b8a6',
  accentSoft: '#134e4a',
  heroBg: '#0f172a',
  heroSub: '#94a3b8',
  tabBarBg: '#0d1424',
  greenBg: '#14532d',
  greenFg: '#4ade80',
  amberBg: '#451a03',
  amberFg: '#fbbf24',
  redBg: '#450a0a',
  redFg: '#f87171',
  blueBg: '#1e3a8a',
  blueFg: '#93c5fd',
};

const THEME_KEY = 'jit_campus_theme_mode';

interface ThemeContextValue {
  mode: MobileThemeMode;
  colors: MobileThemeColors;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<MobileThemeMode>('light');

  useEffect(() => {
    SecureStore.getItemAsync(THEME_KEY)
      .then((saved) => {
        if (saved === 'dark' || saved === 'light') {
          setMode(saved);
        }
      })
      .catch(() => {
        // ignore storage errors
      });
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next: MobileThemeMode = prev === 'light' ? 'dark' : 'light';
      SecureStore.setItemAsync(THEME_KEY, next).catch(() => {
        // ignore storage errors
      });
      return next;
    });
  }, []);

  const colors = mode === 'dark' ? DARK_COLORS : LIGHT_COLORS;

  return (
    <ThemeContext.Provider value={{ mode, colors, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
