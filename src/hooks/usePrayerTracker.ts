import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TRACKER_KEY = 'prayer_tracker_data';

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
type PrayerKey = typeof PRAYERS[number];

export interface DayRecord {
    [key: string]: boolean; // fajr, dhuhr, asr, maghrib, isha
}

export interface TrackerData {
    [dateKey: string]: DayRecord; // '2026-02-27' => { fajr: true, dhuhr: false, ... }
}

function getDateKey(date: Date = new Date()): string {
    return date.toISOString().split('T')[0];
}

function getMonthDates(year: number, month: number): string[] {
    const dates: string[] = [];
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, month, d);
        dates.push(getDateKey(dt));
    }
    return dates;
}

export function usePrayerTracker() {
    const [data, setData] = useState<TrackerData>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const stored = await AsyncStorage.getItem(TRACKER_KEY);
            if (stored) setData(JSON.parse(stored));
        } catch (err) {
            console.error('Failed to load tracker data:', err);
        }
        setLoading(false);
    };

    const saveData = async (newData: TrackerData) => {
        setData(newData);
        await AsyncStorage.setItem(TRACKER_KEY, JSON.stringify(newData));
    };

    const markPrayed = useCallback(async (dateKey: string, prayer: PrayerKey, value: boolean) => {
        const updated = { ...data };
        if (!updated[dateKey]) {
            updated[dateKey] = { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
        }
        updated[dateKey][prayer] = value;
        await saveData(updated);
    }, [data]);

    const getDayRecord = useCallback((dateKey: string): DayRecord => {
        return data[dateKey] || { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
    }, [data]);

    const getDayCompletion = useCallback((dateKey: string): number => {
        const rec = getDayRecord(dateKey);
        const completed = PRAYERS.filter(p => rec[p]).length;
        return completed;
    }, [getDayRecord]);

    const getStreak = useCallback((): number => {
        let streak = 0;
        const today = new Date();
        for (let i = 0; i < 365; i++) {
            const dt = new Date(today);
            dt.setDate(dt.getDate() - i);
            const key = getDateKey(dt);
            const completed = getDayCompletion(key);
            if (completed === 5) {
                streak++;
            } else if (i > 0) {
                break; // Streak broken
            }
        }
        return streak;
    }, [getDayCompletion]);

    const getMonthStats = useCallback((year: number, month: number) => {
        const dates = getMonthDates(year, month);
        let totalPrayed = 0;
        let totalPossible = 0;
        const dayCompletions: { date: string; count: number }[] = [];

        for (const dateKey of dates) {
            const count = getDayCompletion(dateKey);
            totalPrayed += count;
            totalPossible += 5;
            dayCompletions.push({ date: dateKey, count });
        }

        return {
            dates,
            dayCompletions,
            totalPrayed,
            totalPossible,
            percentage: totalPossible > 0 ? Math.round((totalPrayed / totalPossible) * 100) : 0,
        };
    }, [getDayCompletion]);

    return {
        data,
        loading,
        markPrayed,
        getDayRecord,
        getDayCompletion,
        getStreak,
        getMonthStats,
        todayKey: getDateKey(),
        PRAYERS,
    };
}
