import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors, ThemeColors } from '../constants/theme';
import { useAuthStore } from '../store/authStore';
import { userApi } from '../services/user.service';


type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  colors: ThemeColors;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const BASE_THEME_STORAGE_KEY = 'user-theme-preference';


export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const user = useAuthStore(state => state.user);
  const role = user?.role || 'passenger';
  const backendTheme = user?.theme;

  const THEME_STORAGE_KEY = `${BASE_THEME_STORAGE_KEY}-${role}`;

  useEffect(() => {
    loadThemePreference();
  }, [role]);

  // Sync with backend value when /users/me returns a theme setting
  useEffect(() => {
    if (backendTheme && backendTheme !== themeMode) {
      setThemeModeState(backendTheme);
      AsyncStorage.setItem(THEME_STORAGE_KEY, backendTheme).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendTheme]);


  const loadThemePreference = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
        setThemeModeState(savedTheme);
      } else {
        setThemeModeState('system');
      }
    } catch (error) {
      console.error('Error loading theme preference:', error);
      setThemeModeState('system');
    }
  };

  const setThemeMode = async (mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (error) {
      console.error('Error saving theme preference:', error);
    }
    // Best-effort backend sync — ignore failures (offline, not logged in, etc.)
    if (useAuthStore.getState().isAuthenticated) {
      try {
        await userApi.updatePreferences({ theme: mode });
      } catch {}
    }
  };

  const isDark = themeMode === 'system'
    ? systemColorScheme === 'dark'
    : themeMode === 'dark';

  const toggleTheme = async () => {
    const newMode = isDark ? 'light' : 'dark';
    await setThemeMode(newMode);
  };

  const colors = React.useMemo(() => (
    isDark ? { ...darkColors } : { ...lightColors }
  ), [isDark]);

  return (
    <ThemeContext.Provider value={{ colors, isDark, themeMode, setThemeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
