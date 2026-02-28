export const Colors = {
    light: {
        primary: '#059669',
        primaryDark: '#047857',
        primaryLight: '#10b981',
        primarySurface: '#ecfdf5',
        primaryMuted: '#d1fae5',

        background: '#f0fdf4',
        surface: '#ffffff',
        surfaceElevated: '#ffffff',

        text: '#1f2937',
        textSecondary: '#6b7280',
        textMuted: '#9ca3af',
        textOnPrimary: '#ffffff',

        border: '#e5e7eb',
        borderLight: '#f3f4f6',
        divider: '#e5e7eb',

        danger: '#ef4444',
        dangerSurface: '#fef2f2',
        warning: '#f59e0b',
        warningSurface: '#fffbeb',
        success: '#059669',
        successSurface: '#ecfdf5',
        info: '#3b82f6',
        infoSurface: '#eff6ff',

        shadow: '#000000',
        overlay: 'rgba(0, 0, 0, 0.5)',

        tabBarBg: '#ffffff',
        tabBarActive: '#059669',
        tabBarInactive: '#9ca3af',

        headerBg: '#059669',
        headerText: '#ffffff',
        headerSubtext: '#d1fae5',

        cardBg: '#ffffff',
        inputBg: '#ffffff',
        inputText: '#1f2937',
        inputPlaceholder: '#9ca3af',
        inputBorder: '#e5e7eb',
    },
    dark: {
        primary: '#10b981',
        primaryDark: '#059669',
        primaryLight: '#34d399',
        primarySurface: '#064e3b',
        primaryMuted: '#065f46',

        background: '#0f172a',
        surface: '#1e293b',
        surfaceElevated: '#334155',

        text: '#f1f5f9',
        textSecondary: '#94a3b8',
        textMuted: '#64748b',
        textOnPrimary: '#ffffff',

        border: '#334155',
        borderLight: '#1e293b',
        divider: '#334155',

        danger: '#f87171',
        dangerSurface: '#451a1a',
        warning: '#fbbf24',
        warningSurface: '#451a03',
        success: '#34d399',
        successSurface: '#064e3b',
        info: '#60a5fa',
        infoSurface: '#1e3a5f',

        shadow: '#000000',
        overlay: 'rgba(0, 0, 0, 0.7)',

        tabBarBg: '#1e293b',
        tabBarActive: '#10b981',
        tabBarInactive: '#64748b',

        headerBg: '#1e293b',
        headerText: '#f1f5f9',
        headerSubtext: '#94a3b8',

        cardBg: '#1e293b',
        inputBg: '#334155',
        inputText: '#f1f5f9',
        inputPlaceholder: '#64748b',
        inputBorder: '#475569',
    },
};

export type ThemeColors = typeof Colors.light;
