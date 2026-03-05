import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

const SUPABASE_URL = "https://lhufqnokmdqkvzcxqwkl.supabase.co";
const CACHE_KEY_PREFIX = 'app_settings_';

interface AppSettings {
    hijriAdjustment: number;
    isRamadan: boolean;
}

const DEFAULTS: AppSettings = {
    hijriAdjustment: -1,
    isRamadan: false,
};

export const useAppSettings = () => {
    const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    const refetch = useCallback(() => {
        setRefreshTrigger(prev => prev + 1);
    }, []);

    useEffect(() => {
        const loadSettings = async () => {
            setIsLoading(true);
            try {
                // Try to load from cache first for instant display
                const cachedHijri = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}hijri_adjustment`);
                const cachedRamadan = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}is_ramadan`);
                if (cachedHijri !== null || cachedRamadan !== null) {
                    setSettings({
                        hijriAdjustment: cachedHijri !== null ? parseInt(cachedHijri) : DEFAULTS.hijriAdjustment,
                        isRamadan: cachedRamadan !== null ? cachedRamadan === 'true' : DEFAULTS.isRamadan,
                    });
                }

                // Fetch from Supabase
                const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'get_app_settings' }),
                });

                if (res.ok) {
                    const data = await res.json();
                    const settingsMap: Record<string, string> = {};
                    if (data.settings && Array.isArray(data.settings)) {
                        for (const row of data.settings) {
                            settingsMap[row.key] = row.value;
                        }
                    }

                    const newSettings: AppSettings = {
                        hijriAdjustment: settingsMap['hijri_adjustment']
                            ? parseInt(settingsMap['hijri_adjustment'])
                            : DEFAULTS.hijriAdjustment,
                        isRamadan: settingsMap['is_ramadan'] === 'true',
                    };

                    setSettings(newSettings);

                    // Cache for offline use
                    await AsyncStorage.setItem(
                        `${CACHE_KEY_PREFIX}hijri_adjustment`,
                        newSettings.hijriAdjustment.toString()
                    );
                    await AsyncStorage.setItem(
                        `${CACHE_KEY_PREFIX}is_ramadan`,
                        newSettings.isRamadan.toString()
                    );

                    // Also sync to legacy keys for backward compatibility with other hooks
                    await AsyncStorage.setItem('hijriAdjustment', newSettings.hijriAdjustment.toString());
                    await AsyncStorage.setItem('isRamadan', newSettings.isRamadan.toString());
                }
            } catch (err) {
                console.error('Failed to load app settings:', err);
                // Keep cached/default values on error
            } finally {
                setIsLoading(false);
            }
        };

        loadSettings();
    }, [refreshTrigger]);

    // Periodic refresh every 30 seconds for near-instant Ramadan/Hijri/Sahar propagation
    useEffect(() => {
        const interval = setInterval(() => {
            refetch();
        }, 30 * 1000);
        return () => clearInterval(interval);
    }, [refetch]);

    // Refresh when app comes to foreground
    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') refetch();
        });
        return () => sub.remove();
    }, [refetch]);

    return { ...settings, isLoading, refetch };
};

/**
 * Update a setting via the edge function (super admin only)
 */
export const updateAppSetting = async (
    superPassword: string,
    key: string,
    value: string
): Promise<void> => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'super_update_app_settings',
            super_password: superPassword,
            data: { key, value },
        }),
    });

    if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to update setting');
    }
};
