/**
 * Prayer Times Cache Manager for React Native
 * Uses AsyncStorage + memory cache for offline-first access
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_VERSION = 'v1';
const CACHE_TTL_HOURS = 168; // 7 days
const CACHE_PREFIX = 'prayer_cache_';

interface CachedPrayerData {
    data: any[];
    timestamp: number;
    locationId: string;
    month: string;
    version: string;
}

const memoryCache = new Map<string, CachedPrayerData>();

export function getCacheKey(locationId: string, month: string): string {
    return `${CACHE_PREFIX}${locationId}_${month}_${CACHE_VERSION}`;
}

function isCacheValid(cached: CachedPrayerData): boolean {
    if (cached.version !== CACHE_VERSION) return false;
    const cacheAge = Date.now() - cached.timestamp;
    const maxAge = CACHE_TTL_HOURS * 60 * 60 * 1000;
    return cacheAge < maxAge;
}

export async function getPrayerDataFromCache(locationId: string, month: string, allowExpired: boolean = false): Promise<any[] | null> {
    const key = getCacheKey(locationId, month);

    // Memory cache first
    const memCached = memoryCache.get(key);
    if (memCached && isCacheValid(memCached)) {
        return memCached.data;
    }

    // AsyncStorage
    try {
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
            const cached: CachedPrayerData = JSON.parse(stored);
            if (isCacheValid(cached)) {
                memoryCache.set(key, cached);
                return cached.data;
            } else if (allowExpired && cached.data && cached.data.length > 0) {
                return cached.data;
            }
        }
    } catch (e) {
        console.warn('Cache read error:', e);
    }

    return null;
}

export async function setPrayerDataInCache(locationId: string, month: string, data: any[]): Promise<void> {
    const key = getCacheKey(locationId, month);
    const cacheEntry: CachedPrayerData = {
        data,
        timestamp: Date.now(),
        locationId,
        month,
        version: CACHE_VERSION,
    };

    memoryCache.set(key, cacheEntry);

    try {
        await AsyncStorage.setItem(key, JSON.stringify(cacheEntry));
    } catch (e) {
        console.warn('Cache write error:', e);
        await cleanOldCache();
        try {
            await AsyncStorage.setItem(key, JSON.stringify(cacheEntry));
        } catch { }
    }
}

export async function clearCacheForLocation(locationId: string): Promise<void> {
    // Clear memory cache
    for (const key of memoryCache.keys()) {
        if (key.includes(locationId)) {
            memoryCache.delete(key);
        }
    }

    // Clear AsyncStorage cache
    try {
        const allKeys = await AsyncStorage.getAllKeys();
        const keysToRemove = allKeys.filter(key =>
            (key.startsWith(CACHE_PREFIX) && key.includes(locationId)) ||
            (key.startsWith('pt:') && key.includes(locationId))
        );
        if (keysToRemove.length > 0) {
            await AsyncStorage.multiRemove(keysToRemove);
        }
    } catch (e) {
        console.warn('Cache clear error:', e);
    }
}

export async function clearAllPrayerCache(): Promise<void> {
    memoryCache.clear();
    try {
        const allKeys = await AsyncStorage.getAllKeys();
        const keysToRemove = allKeys.filter(key =>
            key.startsWith(CACHE_PREFIX) || key.startsWith('pt:')
        );
        if (keysToRemove.length > 0) {
            await AsyncStorage.multiRemove(keysToRemove);
        }
    } catch (e) {
        console.warn('Cache clear all error:', e);
    }
}

export async function cleanOldCache(): Promise<void> {
    try {
        const allKeys = await AsyncStorage.getAllKeys();
        const cacheKeys = allKeys.filter(key => key.startsWith(CACHE_PREFIX));
        const keysToRemove: string[] = [];

        for (const key of cacheKeys) {
            try {
                const stored = await AsyncStorage.getItem(key);
                if (stored) {
                    const cached: CachedPrayerData = JSON.parse(stored);
                    if (!isCacheValid(cached)) {
                        keysToRemove.push(key);
                    }
                }
            } catch {
                keysToRemove.push(key);
            }
        }

        if (keysToRemove.length > 0) {
            await AsyncStorage.multiRemove(keysToRemove);
        }
    } catch (e) {
        console.warn('Cache cleanup error:', e);
    }
}
