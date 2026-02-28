import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, ThemeColors } from './colors';

type ThemeMode = 'light' | 'dark';

interface ThemeContextType {
    mode: ThemeMode;
    colors: ThemeColors;
    toggleTheme: () => void;
    setThemeMode: (mode: ThemeMode) => void;
    isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
    mode: 'light',
    colors: Colors.light,
    toggleTheme: () => { },
    setThemeMode: () => { },
    isDark: false,
});

const THEME_KEY = 'adhan_zen_theme_mode';

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const [mode, setMode] = useState<ThemeMode>('light');

    useEffect(() => {
        AsyncStorage.getItem(THEME_KEY).then((stored) => {
            if (stored === 'dark' || stored === 'light') {
                setMode(stored);
            }
        });
    }, []);

    const toggleTheme = () => {
        const next = mode === 'light' ? 'dark' : 'light';
        setMode(next);
        AsyncStorage.setItem(THEME_KEY, next);
    };

    const setThemeMode = (m: ThemeMode) => {
        setMode(m);
        AsyncStorage.setItem(THEME_KEY, m);
    };

    return (
        <ThemeContext.Provider
            value={{
                mode,
                colors: Colors[mode],
                toggleTheme,
                setThemeMode,
                isDark: mode === 'dark',
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);
