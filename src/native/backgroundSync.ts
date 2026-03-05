import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';
import { schedulePrayerNotifications, isNotificationsEnabled } from './notifications';
import { detectPrayerTimeChanges, getLastKnownTimes, checkTomorrowTimes } from './prayerChangeDetector';
import { prefetchMonthlyPrayerTimes, getOfflinePrayerData } from '../utils/offlineCache';

const BACKGROUND_FETCH_TASK = 'ADHAN_ZEN_BACKGROUND_SYNC';
const LAST_BG_SYNC_KEY = 'adhan_zen_last_bg_sync';
const SELECTED_MOSQUE_NAME_KEY = 'selectedMosqueName';

/**
 * Get current month name and date range for a given date
 */
function getMonthAndRange(date: Date): { month: string; dateRange: string; day: number } {
    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const month = monthNames[date.getMonth()];
    const day = date.getDate();

    let dateRange = '1-5';
    if (day <= 5) dateRange = '1-5';
    else if (day <= 11) dateRange = '6-11';
    else if (day <= 17) dateRange = '12-17';
    else if (day <= 23) dateRange = '18-23';
    else dateRange = `24-${new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()}`;

    return { month, dateRange, day };
}

/**
 * Fetch prayer times for a specific date
 */
async function fetchPrayerTimesForDate(locationId: string, date: Date) {
    const { month, dateRange } = getMonthAndRange(date);

    // Try network first
    try {
        const { data, error } = await supabase
            .from('prayer_times')
            .select('*')
            .eq('location_id', locationId)
            .eq('month', month)
            .eq('date_range', dateRange)
            .single();

        if (!error && data) return data;
    } catch { /* network failure — fall through */ }

    // Fallback to offline cache
    const offlineData = await getOfflinePrayerData(locationId, month, dateRange);
    if (offlineData) {
        console.log('📦 Using offline cache for prayer times');
        return offlineData;
    }

    return null;
}

/**
 * Build prayer list with Ramadan-awareness
 */
async function buildPrayerList(data: any, date: Date): Promise<Array<{ name: string; adhan: string; iqamah: string; type: string }>> {
    const isRamadanStr = await AsyncStorage.getItem('app_settings_is_ramadan');
    const isRamadan = isRamadanStr === 'true';
    const prayers = [
        {
            name: 'Fajr', type: 'fajr',
            adhan: data.fajr_adhan,
            iqamah: isRamadan && data.fajr_ramadan_iqamah ? data.fajr_ramadan_iqamah : data.fajr_iqamah,
        },
        {
            name: 'Zuhr', type: 'dhuhr',
            adhan: data.dhuhr_adhan,
            iqamah: data.dhuhr_iqamah,
        },
        {
            name: 'Jummah', type: 'jummah',
            adhan: data.jummah_adhan || data.dhuhr_adhan,
            iqamah: data.jummah_iqamah || data.dhuhr_iqamah,
        },
        {
            name: 'Asr', type: 'asr',
            adhan: data.asr_adhan,
            iqamah: data.asr_iqamah,
        },
        {
            name: 'Maghrib', type: 'maghrib',
            adhan: isRamadan && data.maghrib_ramadan_adhan ? data.maghrib_ramadan_adhan : data.maghrib_adhan,
            iqamah: isRamadan && data.maghrib_ramadan_iqamah ? data.maghrib_ramadan_iqamah : data.maghrib_iqamah,
        },
        {
            name: 'Isha', type: 'isha',
            adhan: data.isha_adhan,
            iqamah: isRamadan && data.isha_ramadan_iqamah ? data.isha_ramadan_iqamah : data.isha_iqamah,
        },
    ].filter(p => p.adhan);

    return prayers;
}

/**
 * Define the background sync task
 * Runs periodically even when app is backgrounded or after device restart
 */
TaskManager.defineTask(BACKGROUND_FETCH_TASK, async () => {
    try {
        console.log('🔄 Background sync started');

        // Prefetch monthly prayer data for offline use
        const locationIdForPrefetch = await AsyncStorage.getItem('selectedLocationId');
        if (locationIdForPrefetch) {
            prefetchMonthlyPrayerTimes(locationIdForPrefetch).catch(() => { });
        }

        const locationId = await AsyncStorage.getItem('selectedLocationId');
        if (!locationId) {
            console.log('⚠️ No selected location for background sync');
            return BackgroundFetch.BackgroundFetchResult.NoData;
        }

        const mosqueName = await AsyncStorage.getItem(SELECTED_MOSQUE_NAME_KEY) || 'Your Mosque';
        const now = new Date();

        // Fetch today's prayer times (with offline fallback)
        let data = await fetchPrayerTimesForDate(locationId, now);
        if (!data) {
            // Offline fallback: load from cache
            try {
                const cached = await AsyncStorage.getItem(`prayer_cache_${locationId}`);
                if (cached) {
                    data = JSON.parse(cached);
                    console.log('📦 Using cached prayer times (offline mode)');
                }
            } catch { }
        }
        if (!data) {
            console.log('⚠️ No prayer times found for background sync (online or cache)');
            return BackgroundFetch.BackgroundFetchResult.NoData;
        }

        // --- Prayer Time Change Detection ---
        const lastKnown = await getLastKnownTimes();
        await detectPrayerTimeChanges(lastKnown, data, mosqueName);

        // --- Build prayer list (Ramadan-aware) and schedule notifications ---
        const prayers = await buildPrayerList(data, now);

        const notifEnabled = await isNotificationsEnabled();
        if (notifEnabled && prayers.length > 0) {
            await schedulePrayerNotifications(prayers, mosqueName);
        }

        // --- Tomorrow's Times Check (always, not just after 9 PM) ---
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowData = await fetchPrayerTimesForDate(locationId, tomorrow);
        if (tomorrowData) {
            await checkTomorrowTimes(tomorrowData, data, mosqueName);
        }

        // --- Cache ---
        await AsyncStorage.setItem(`prayer_cache_${locationId}`, JSON.stringify(data));
        await AsyncStorage.setItem(LAST_BG_SYNC_KEY, now.toISOString());

        console.log(`✅ Background sync complete - ${prayers.length} prayers synced`);
        return BackgroundFetch.BackgroundFetchResult.NewData;
    } catch (error) {
        console.error('❌ Background sync error:', error);
        return BackgroundFetch.BackgroundFetchResult.Failed;
    }
});

/**
 * Register the background fetch task — called once on app startup
 * stopOnTerminate: false → keeps running after app kill
 * startOnBoot: true → restarts after device reboot
 */
export async function registerBackgroundSync(): Promise<boolean> {
    try {
        const status = await BackgroundFetch.getStatusAsync();

        if (status === BackgroundFetch.BackgroundFetchStatus.Restricted ||
            status === BackgroundFetch.BackgroundFetchStatus.Denied) {
            console.log('⚠️ Background fetch is restricted or denied');
            return false;
        }

        const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_FETCH_TASK);
        if (isRegistered) {
            console.log('✅ Background sync already registered');
            return true;
        }

        await BackgroundFetch.registerTaskAsync(BACKGROUND_FETCH_TASK, {
            minimumInterval: 30 * 60, // Every 30 minutes
            stopOnTerminate: false,
            startOnBoot: true,
        });

        console.log('✅ Background sync registered');
        return true;
    } catch (error) {
        console.error('❌ Failed to register background sync:', error);
        return false;
    }
}

export async function unregisterBackgroundSync(): Promise<void> {
    try {
        const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_FETCH_TASK);
        if (isRegistered) {
            await BackgroundFetch.unregisterTaskAsync(BACKGROUND_FETCH_TASK);
            console.log('🚫 Background sync unregistered');
        }
    } catch (error) {
        console.error('❌ Failed to unregister background sync:', error);
    }
}

export async function getLastSyncTime(): Promise<string | null> {
    return await AsyncStorage.getItem(LAST_BG_SYNC_KEY);
}

/**
 * Manually trigger a sync (for testing or UI refresh)
 */
export async function manualSync(): Promise<boolean> {
    try {
        const locationId = await AsyncStorage.getItem('selectedLocationId');
        if (!locationId) return false;

        const now = new Date();
        let data = await fetchPrayerTimesForDate(locationId, now);

        // Offline fallback: use cached data if fetch fails
        if (!data) {
            try {
                const cached = await AsyncStorage.getItem(`prayer_cache_${locationId}`);
                if (cached) {
                    data = JSON.parse(cached);
                    console.log('📦 manualSync using cached prayer times (offline)');
                }
            } catch { }
        }
        if (!data) return false;

        // Change detection
        const mosqueName = await AsyncStorage.getItem(SELECTED_MOSQUE_NAME_KEY) || 'Your Mosque';
        const lastKnown = await getLastKnownTimes();
        await detectPrayerTimeChanges(lastKnown, data, mosqueName);

        // Build Ramadan-aware prayer list and schedule notifications
        const prayers = await buildPrayerList(data, now);
        const notifEnabled = await isNotificationsEnabled();
        if (notifEnabled && prayers.length > 0) {
            await schedulePrayerNotifications(prayers, mosqueName);
        }

        // Tomorrow's times check (always run, not just after 9 PM)
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowData = await fetchPrayerTimesForDate(locationId, tomorrow);
        if (tomorrowData) {
            await checkTomorrowTimes(tomorrowData, data, mosqueName);
        }

        await AsyncStorage.setItem(`prayer_cache_${locationId}`, JSON.stringify(data));
        await AsyncStorage.setItem(LAST_BG_SYNC_KEY, now.toISOString());

        return true;
    } catch {
        return false;
    }
}
