/**
 * Offline-First Prayer Cache — Bulk pre-fetches 1 month of prayer data
 * Stores all date ranges for current + next month per mosque
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';

const OFFLINE_PREFIX = 'offline_prayer_';
const OFFLINE_META_KEY = 'offline_cache_meta';
const CACHE_EXPIRY_HOURS = 24; // Refresh daily

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

interface OfflineCacheMeta {
    locationId: string;
    lastFetched: number;
    months: string[];
}

/**
 * Bulk-fetch ALL prayer time rows for current + next month for a location
 * and store them in AsyncStorage for fully offline access
 */
export async function prefetchMonthlyPrayerTimes(locationId: string): Promise<boolean> {
    try {
        // Check if we already cached recently
        const metaStr = await AsyncStorage.getItem(OFFLINE_META_KEY);
        if (metaStr) {
            const meta: OfflineCacheMeta = JSON.parse(metaStr);
            if (
                meta.locationId === locationId &&
                Date.now() - meta.lastFetched < CACHE_EXPIRY_HOURS * 60 * 60 * 1000
            ) {
                return true; // Already cached and fresh
            }
        }

        const now = new Date();
        const currentMonth = MONTH_NAMES[now.getMonth()];
        const nextMonthIdx = (now.getMonth() + 1) % 12;
        const nextMonth = MONTH_NAMES[nextMonthIdx];
        const prevMonthIdx = (now.getMonth() + 11) % 12;
        const prevMonth = MONTH_NAMES[prevMonthIdx];

        // Fetch all prayer time rows for previous, current, and next month in one query
        const { data, error } = await supabase
            .from('prayer_times')
            .select('*')
            .eq('location_id', locationId)
            .in('month', [prevMonth, currentMonth, nextMonth]);

        if (error || !data) {
            console.warn('⚠️ Offline prefetch failed:', error?.message);
            return false;
        }

        // Store each row keyed by location_id + month + date_range
        const keys: string[] = [];
        for (const row of data) {
            const key = `${OFFLINE_PREFIX}${locationId}_${row.month}_${row.date_range}`;
            await AsyncStorage.setItem(key, JSON.stringify(row));
            keys.push(key);
        }

        // Store metadata
        const meta: OfflineCacheMeta = {
            locationId,
            lastFetched: Date.now(),
            months: [prevMonth, currentMonth, nextMonth],
        };
        await AsyncStorage.setItem(OFFLINE_META_KEY, JSON.stringify(meta));

        console.log(`📦 Offline cache: stored ${data.length} prayer time rows for ${currentMonth}/${nextMonth}`);
        return true;
    } catch (err) {
        console.warn('⚠️ Offline prefetch error:', err);
        return false;
    }
}

/**
 * Retrieve prayer times from offline cache
 */
export async function getOfflinePrayerData(
    locationId: string,
    month: string,
    dateRange: string
): Promise<any | null> {
    try {
        const key = `${OFFLINE_PREFIX}${locationId}_${month}_${dateRange}`;
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch (err) {
        console.warn('⚠️ Offline cache read error:', err);
    }
    return null;
}

/**
 * Get all cached prayer data for a location and month
 */
export async function getAllOfflineDataForMonth(
    locationId: string,
    month: string
): Promise<any[]> {
    try {
        const allKeys = await AsyncStorage.getAllKeys();
        const prefix = `${OFFLINE_PREFIX}${locationId}_${month}_`;
        const matchingKeys = allKeys.filter(k => k.startsWith(prefix));

        if (matchingKeys.length === 0) return [];

        const pairs = await AsyncStorage.multiGet(matchingKeys);
        return pairs
            .filter(([_, val]) => val !== null)
            .map(([_, val]) => JSON.parse(val!));
    } catch (err) {
        console.warn('⚠️ Offline batch read error:', err);
        return [];
    }
}

/**
 * Clear offline cache for a specific location
 */
export async function clearOfflineCache(locationId?: string): Promise<void> {
    try {
        const allKeys = await AsyncStorage.getAllKeys();
        const keysToRemove = allKeys.filter(k =>
            k.startsWith(OFFLINE_PREFIX) &&
            (!locationId || k.includes(locationId))
        );
        if (keysToRemove.length > 0) {
            await AsyncStorage.multiRemove(keysToRemove);
        }
        if (!locationId) {
            await AsyncStorage.removeItem(OFFLINE_META_KEY);
        }
    } catch (err) {
        console.warn('⚠️ Offline cache clear error:', err);
    }
}
