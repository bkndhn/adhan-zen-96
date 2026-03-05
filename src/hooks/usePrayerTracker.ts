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

    const getTotalPrayers = useCallback((): number => {
        let total = 0;
        for (const dateKey of Object.keys(data)) {
            total += getDayCompletion(dateKey);
        }
        return total;
    }, [data, getDayCompletion]);

    const getWeeklyStats = useCallback((): { day: string; count: number }[] => {
        const today = new Date();
        const stats: { day: string; count: number }[] = [];
        const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        for (let i = 6; i >= 0; i--) {
            const dt = new Date(today);
            dt.setDate(dt.getDate() - i);
            const key = getDateKey(dt);
            stats.push({ day: dayLabels[dt.getDay()], count: getDayCompletion(key) });
        }
        return stats;
    }, [getDayCompletion]);

    const getBadges = useCallback((): Badge[] => {
        const streak = getStreak();
        const total = getTotalPrayers();
        const today = new Date();

        // Check perfect week (last 7 days all 5/5)
        let perfectWeek = true;
        for (let i = 0; i < 7; i++) {
            const dt = new Date(today);
            dt.setDate(dt.getDate() - i);
            if (getDayCompletion(getDateKey(dt)) < 5) { perfectWeek = false; break; }
        }

        // Check perfect month
        const monthStats = getMonthStats(today.getFullYear(), today.getMonth());
        const perfectMonth = monthStats.percentage === 100 && monthStats.totalPossible > 0;

        return BADGES.map(b => {
            let unlocked = false;
            switch (b.id) {
                case 'first_prayer': unlocked = total >= 1; break;
                case 'streak_3': unlocked = streak >= 3; break;
                case 'streak_7': unlocked = streak >= 7; break;
                case 'streak_30': unlocked = streak >= 30; break;
                case 'streak_100': unlocked = streak >= 100; break;
                case 'perfect_week': unlocked = perfectWeek; break;
                case 'perfect_month': unlocked = perfectMonth; break;
                case 'prayers_100': unlocked = total >= 100; break;
                case 'prayers_500': unlocked = total >= 500; break;
                case 'prayers_1000': unlocked = total >= 1000; break;
                case 'prayers_5000': unlocked = total >= 5000; break;
                case 'early_bird': unlocked = !!data[getDateKey()]?.fajr; break;
                case 'night_owl': unlocked = !!data[getDateKey()]?.isha; break;
            }
            return { ...b, unlocked };
        });
    }, [getStreak, getTotalPrayers, getDayCompletion, getMonthStats, data]);

    const getMotivationalMessage = useCallback((): string => {
        const streak = getStreak();
        const todayCount = getDayCompletion(getDateKey());
        const total = getTotalPrayers();

        if (todayCount === 5) return "Ma sha Allah! All 5 prayers completed today! 🌟";
        if (todayCount >= 3) return `Great progress! ${5 - todayCount} more to go today 💪`;
        if (streak >= 30) return `${streak}-day streak! You're an inspiration! 🔥`;
        if (streak >= 7) return `${streak} days strong! Keep the momentum! 🏃`;
        if (streak >= 3) return "Building consistency, Alhamdulillah! 📿";
        if (total >= 1000) return "Over 1000 prayers tracked! Incredible dedication! 🏆";
        if (total >= 100) return "100+ prayers and counting! Ma sha Allah! ⭐";
        if (todayCount === 0) return "Start your day right — mark your first prayer! ☀️";
        return "Every prayer counts. Keep going! 🤲";
    }, [getStreak, getDayCompletion, getTotalPrayers]);

    return {
        data,
        loading,
        markPrayed,
        getDayRecord,
        getDayCompletion,
        getStreak,
        getMonthStats,
        getWeeklyStats,
        getTotalPrayers,
        getBadges,
        getMotivationalMessage,
        todayKey: getDateKey(),
        PRAYERS,
    };
}

export interface Badge {
    id: string;
    name: string;
    emoji: string;
    description: string;
    unlocked: boolean;
}

const BADGES: Badge[] = [
    { id: 'first_prayer', name: 'First Step', emoji: '🌱', description: 'Mark your first prayer', unlocked: false },
    { id: 'streak_3', name: 'Consistent', emoji: '🔥', description: '3-day perfect streak', unlocked: false },
    { id: 'streak_7', name: 'Devoted', emoji: '⭐', description: '7-day perfect streak', unlocked: false },
    { id: 'streak_30', name: 'Steadfast', emoji: '🏅', description: '30-day perfect streak', unlocked: false },
    { id: 'streak_100', name: 'Legendary', emoji: '👑', description: '100-day perfect streak', unlocked: false },
    { id: 'perfect_week', name: 'Perfect Week', emoji: '🎯', description: 'All 35 prayers this week', unlocked: false },
    { id: 'perfect_month', name: 'Perfect Month', emoji: '🏆', description: 'All prayers this month', unlocked: false },
    { id: 'prayers_100', name: 'Century', emoji: '💯', description: '100 prayers tracked', unlocked: false },
    { id: 'prayers_500', name: 'Devoted Soul', emoji: '📿', description: '500 prayers tracked', unlocked: false },
    { id: 'prayers_1000', name: 'Thousand', emoji: '🌟', description: '1000 prayers tracked', unlocked: false },
    { id: 'prayers_5000', name: 'Master', emoji: '💎', description: '5000 prayers tracked', unlocked: false },
    { id: 'early_bird', name: 'Early Bird', emoji: '🌅', description: 'Pray Fajr today', unlocked: false },
    { id: 'night_owl', name: 'Night Devotion', emoji: '🌙', description: 'Pray Isha today', unlocked: false },
];
