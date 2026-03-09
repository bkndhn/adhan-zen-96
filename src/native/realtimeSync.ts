/**
 * Realtime Sync Service
 * 
 * Subscribes to Supabase Realtime channels for:
 * 1. Prayer time changes — instant notification when admin updates times
 * 2. Mosque announcements — push when a new announcement is posted
 * 
 * These supplement the background polling fallback in backgroundSync.ts.
 * Realtime only works while the app is alive (foreground or background with connection).
 */

import { supabase } from '../integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { detectPrayerTimeChanges, getLastKnownTimes } from './prayerChangeDetector';
import { schedulePrayerNotifications, isNotificationsEnabled } from './notifications';
import { formatTime12h } from '../utils/formatTime';

let prayerChannel: RealtimeChannel | null = null;
let announcementChannel: RealtimeChannel | null = null;

/**
 * Subscribe to prayer_times table changes for a specific location.
 * Fires a notification and re-schedules alarms when the admin updates prayer times.
 */
export function subscribeToPrayerChanges(
    locationId: string,
    onChangeCallback?: () => void
): void {
    // Unsubscribe from previous
    unsubscribePrayerChanges();

    prayerChannel = supabase
        .channel(`prayer-times-${locationId}`)
        .on(
            'postgres_changes',
            {
                event: '*', // INSERT, UPDATE, DELETE
                schema: 'public',
                table: 'prayer_times',
                filter: `location_id=eq.${locationId}`,
            },
            async (payload) => {
                console.log('⚡ Realtime prayer change detected:', payload.eventType);

                try {
                    const mosqueName = await AsyncStorage.getItem('selectedMosqueName') || 'Your Mosque';

                    // Compare with last known times to detect actual changes
                    if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
                        const newData = payload.new;
                        const lastKnown = await getLastKnownTimes();
                        const hasChanges = await detectPrayerTimeChanges(lastKnown, newData, mosqueName);

                        if (hasChanges) {
                            // Re-schedule notifications with updated times
                            const isRamadanStr = await AsyncStorage.getItem('app_settings_is_ramadan');
                            const isRamadan = isRamadanStr === 'true';

                            const prayers = [
                                { name: 'Fajr', type: 'fajr', adhan: newData.fajr_adhan, iqamah: isRamadan && newData.fajr_ramadan_iqamah ? newData.fajr_ramadan_iqamah : newData.fajr_iqamah },
                                { name: 'Zuhr', type: 'dhuhr', adhan: newData.dhuhr_adhan, iqamah: newData.dhuhr_iqamah },
                                { name: 'Jummah', type: 'jummah', adhan: newData.jummah_adhan || newData.dhuhr_adhan, iqamah: newData.jummah_iqamah || newData.dhuhr_iqamah },
                                { name: 'Asr', type: 'asr', adhan: newData.asr_adhan, iqamah: newData.asr_iqamah },
                                { name: 'Maghrib', type: 'maghrib', adhan: isRamadan && newData.maghrib_ramadan_adhan ? newData.maghrib_ramadan_adhan : newData.maghrib_adhan, iqamah: isRamadan && newData.maghrib_ramadan_iqamah ? newData.maghrib_ramadan_iqamah : newData.maghrib_iqamah },
                                { name: 'Isha', type: 'isha', adhan: newData.isha_adhan, iqamah: isRamadan && newData.isha_ramadan_iqamah ? newData.isha_ramadan_iqamah : newData.isha_iqamah },
                            ].filter(p => p.adhan);

                            const notifEnabled = await isNotificationsEnabled();
                            if (notifEnabled && prayers.length > 0) {
                                await schedulePrayerNotifications(prayers, mosqueName);
                                console.log('🔄 Notifications re-scheduled via realtime update');
                            }

                            // Update local cache
                            await AsyncStorage.setItem(`prayer_cache_${locationId}`, JSON.stringify(newData));
                        }
                    }

                    // Notify the UI to refresh
                    onChangeCallback?.();
                } catch (err) {
                    console.error('Error handling realtime prayer change:', err);
                }
            }
        )
        .subscribe((status) => {
            console.log(`📡 Prayer realtime channel status: ${status}`);
        });
}

/**
 * Subscribe to mosque_announcements table for a specific location.
 * Shows a local notification when a new announcement is posted.
 */
export function subscribeToAnnouncements(
    locationId: string,
    onNewAnnouncement?: (announcement: any) => void
): void {
    // Unsubscribe from previous
    unsubscribeAnnouncements();

    announcementChannel = supabase
        .channel(`announcements-${locationId}`)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'mosque_announcements',
                filter: `location_id=eq.${locationId}`,
            },
            async (payload) => {
                console.log('📢 Realtime announcement received:', payload.new);

                try {
                    const ann = payload.new;
                    const mosqueName = await AsyncStorage.getItem('selectedMosqueName') || 'Your Mosque';

                    // Fire local notification
                    await Notifications.scheduleNotificationAsync({
                        content: {
                            title: `📢 ${mosqueName} — ${ann.title || 'New Announcement'}`,
                            body: ann.body || 'Tap to read more',
                            sound: 'default',
                            priority: Notifications.AndroidNotificationPriority.HIGH,
                            ...(Platform.OS === 'android' && { channelId: 'prayer-changes' }),
                            data: {
                                type: 'announcement',
                                announcementId: ann.id,
                                locationId: ann.location_id,
                            },
                        },
                        trigger: null, // Immediately
                    });

                    // Notify the UI
                    onNewAnnouncement?.(ann);
                } catch (err) {
                    console.error('Error handling realtime announcement:', err);
                }
            }
        )
        .subscribe((status) => {
            console.log(`📡 Announcement realtime channel status: ${status}`);
        });
}

/**
 * Unsubscribe from prayer time changes
 */
export function unsubscribePrayerChanges(): void {
    if (prayerChannel) {
        supabase.removeChannel(prayerChannel);
        prayerChannel = null;
        console.log('🔌 Prayer realtime channel removed');
    }
}

/**
 * Unsubscribe from announcements
 */
export function unsubscribeAnnouncements(): void {
    if (announcementChannel) {
        supabase.removeChannel(announcementChannel);
        announcementChannel = null;
        console.log('🔌 Announcement realtime channel removed');
    }
}

/**
 * Unsubscribe all realtime channels
 */
export function unsubscribeAll(): void {
    unsubscribePrayerChanges();
    unsubscribeAnnouncements();
}
