import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { contrast, dark, light } from '../theme/tokens';

const ThemeContext = createContext(null);
const themeKey = 'cuportal.theme';
export const themeOptions = ['system', 'light', 'dark', 'contrast'];

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setMode] = useState('system');
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(themeKey).then((saved) => {
      if (active && themeOptions.includes(saved)) setMode(saved);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const theme = mode === 'contrast' ? contrast : (mode === 'dark' || (mode === 'system' && system === 'dark')) ? dark : light;
  async function changeTheme(value) {
    if (!themeOptions.includes(value)) return;
    await AsyncStorage.setItem(themeKey, value);
    setMode(value);
  }
  return <ThemeContext.Provider value={{ theme, mode, changeTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
