import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { HijriDate } from '../types/prayer.types';
import { useAppSettings } from './useAppSettings';

const HIJRI_CACHE_PREFIX = 'hijri_date_cache_';
const HIJRI_CACHE_VERSION = 'v2';

export const useHijriDate = (selectedDate?: Date) => {
    const [data, setData] = useState<HijriDate | undefined>(undefined);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);
    const { hijriAdjustment } = useAppSettings();
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    // Manual refresh function — call when needed
    const refetch = useCallback(() => {
        setRefreshTrigger(prev => prev + 1);
    }, []);

    useEffect(() => {
        const fetchHijriDate = async () => {
            setIsLoading(true);
            try {
                const baseDate = selectedDate || new Date();
                const adj = hijriAdjustment;
                const adjustedGregorian = new Date(baseDate);
                adjustedGregorian.setDate(adjustedGregorian.getDate() + adj);

                const dd = String(adjustedGregorian.getDate()).padStart(2, '0');
                const mm = String(adjustedGregorian.getMonth() + 1).padStart(2, '0');
                const yyyy = adjustedGregorian.getFullYear();
                const dateStr = `${dd}-${mm}-${yyyy}`;
                const cacheKey = `${HIJRI_CACHE_PREFIX}${dateStr}_adj${adj}_${HIJRI_CACHE_VERSION}`;

                // Check cache
                const cached = await AsyncStorage.getItem(cacheKey);
                if (cached) {
                    const parsed = JSON.parse(cached);
                    const maxAge = 30 * 24 * 60 * 60 * 1000;
                    if (Date.now() - parsed.timestamp < maxAge) {
                        setData(parsed.data);
                        setIsLoading(false);
                        return;
                    }
                }

                // Fetch from API
                let response = await fetch(`https://api.aladhan.com/v1/gToH/${dateStr}`);
                let apiData = await response.json();

                if (apiData.code !== 200) {
                    response = await fetch(`https://api.aladhan.com/v1/gToH?date=${dateStr}`);
                    apiData = await response.json();
                }

                if (apiData.code === 200 && apiData.data) {
                    const hijri = apiData.data.hijri;
                    const result: HijriDate = {
                        date: hijri.day,
                        month: hijri.month.en,
                        year: hijri.year,
                        designation: hijri.designation.abbreviated,
                        adjustedDate: `${hijri.day} ${hijri.month.en} ${hijri.year}`,
                        monthNumber: hijri.month.number
                    };

                    // Cache
                    await AsyncStorage.setItem(cacheKey, JSON.stringify({
                        data: result, timestamp: Date.now(), version: HIJRI_CACHE_VERSION
                    }));

                    setData(result);
                } else {
                    throw new Error('Failed to fetch Hijri date');
                }
            } catch (err: any) {
                console.error('Hijri date error:', err);
                setError(err);

                // Fallback
                const baseDate = selectedDate || new Date();
                const adjustedGregorian = new Date(baseDate);
                adjustedGregorian.setDate(adjustedGregorian.getDate() + hijriAdjustment);

                setData({
                    date: adjustedGregorian.getDate().toString(),
                    month: 'Rabi al-Awwal',
                    year: '1447',
                    designation: 'AH',
                    adjustedDate: `${adjustedGregorian.getDate()} Rabi al-Awwal 1447`,
                    monthNumber: 3
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchHijriDate();
    }, [selectedDate?.toISOString(), hijriAdjustment, refreshTrigger]);

    return { data, isLoading, error, refetch };
};
