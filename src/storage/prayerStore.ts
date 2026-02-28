import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Prayer } from '../types/prayer.types';

export interface StoredSchedule {
    locationId: string;
    dateISO: string;
    prayers: Prayer[];
    timestamp: number;
    locationName?: string;
}

const KEY_PREFIX = 'adhan_schedule_';
const LOCATION_KEY = 'adhan_selected_location';
const LOCATIONS_CACHE_KEY = 'adhan_locations_cache';

export async function saveDailySchedule(
    locationId: string,
    date: Date,
    prayers: Prayer[],
    locationName?: string
): Promise<void> {
    const dateISO = date.toISOString().slice(0, 10);
    const key = `${KEY_PREFIX}${locationId}_${dateISO}`;
    const payload: StoredSchedule = { locationId, dateISO, prayers, timestamp: Date.now(), locationName };
    await AsyncStorage.setItem(key, JSON.stringify(payload));
}

export async function loadDailySchedule(locationId: string, date: Date): Promise<StoredSchedule | undefined> {
    const dateISO = date.toISOString().slice(0, 10);
    const key = `${KEY_PREFIX}${locationId}_${dateISO}`;
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : undefined;
}

export async function saveSelectedLocation(location: { id: string; mosque_name: string; district: string }): Promise<void> {
    await AsyncStorage.setItem(LOCATION_KEY, JSON.stringify({ ...location, lastUsed: Date.now() }));
}

export async function loadSelectedLocation(): Promise<any | undefined> {
    const data = await AsyncStorage.getItem(LOCATION_KEY);
    return data ? JSON.parse(data) : undefined;
}

export async function cacheLocations(locations: any[]): Promise<void> {
    await AsyncStorage.setItem(LOCATIONS_CACHE_KEY, JSON.stringify({ locations, timestamp: Date.now() }));
}

export async function loadCachedLocations(): Promise<any[] | undefined> {
    const data = await AsyncStorage.getItem(LOCATIONS_CACHE_KEY);
    if (data) {
        const parsed = JSON.parse(data);
        return parsed?.locations;
    }
    return undefined;
}

export async function cleanOldSchedules(): Promise<void> {
    const allKeys = await AsyncStorage.getAllKeys();
    const scheduleKeys = allKeys.filter(k => k.startsWith(KEY_PREFIX));
    const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);

    for (const key of scheduleKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
            const parsed: StoredSchedule = JSON.parse(data);
            if (parsed.timestamp < sevenDaysAgo) {
                await AsyncStorage.removeItem(key);
            }
        }
    }
}
