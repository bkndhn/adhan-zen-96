/**
 * Prayer Time Change Detector
 * Compares newly fetched prayer times against cached version
 * and fires notifications when changes are detected.
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { formatTime12h, formatTimeDiff } from '../utils/formatTime';

const LAST_KNOWN_TIMES_KEY = 'adhan_last_known_prayer_times';
const TOMORROW_CHECK_KEY = 'adhan_tomorrow_check_date';

interface PrayerTimeFields {
    fajr_adhan?: string;
    fajr_iqamah?: string;
    dhuhr_adhan?: string;
    dhuhr_iqamah?: string;
    asr_adhan?: string;
    asr_iqamah?: string;
    maghrib_adhan?: string;
    maghrib_iqamah?: string;
    isha_adhan?: string;
    isha_iqamah?: string;
    tharaweeh?: string;
    sahar_end?: string;
    ifthar_time?: string;
    jummah_adhan?: string;
    jummah_iqamah?: string;
    [key: string]: any;
}

const TRACKED_FIELDS = [
    { key: 'fajr_adhan', label: 'Fajr', sub: 'Azaan' },
    { key: 'fajr_iqamah', label: 'Fajr', sub: 'Iqamah' },
    { key: 'dhuhr_adhan', label: 'Zuhr', sub: 'Azaan' },
    { key: 'dhuhr_iqamah', label: 'Zuhr', sub: 'Iqamah' },
    { key: 'asr_adhan', label: 'Asr', sub: 'Azaan' },
    { key: 'asr_iqamah', label: 'Asr', sub: 'Iqamah' },
    { key: 'maghrib_adhan', label: 'Maghrib', sub: 'Azaan' },
    { key: 'maghrib_iqamah', label: 'Maghrib', sub: 'Iqamah' },
    { key: 'isha_adhan', label: 'Isha', sub: 'Azaan' },
    { key: 'isha_iqamah', label: 'Isha', sub: 'Iqamah' },
    { key: 'tharaweeh', label: 'Tharaweeh', sub: 'Iqamah' },
    { key: 'sahar_end', label: 'Sahr End', sub: '' },
    { key: 'ifthar_time', label: 'Iftar', sub: '' },
];

/**
 * Compare old and new prayer data and fire notification if changed
 */
export async function detectPrayerTimeChanges(
    oldData: PrayerTimeFields | null,
    newData: PrayerTimeFields,
    mosqueName: string
): Promise<boolean> {
    if (!oldData) {
        // First time — just save, no notification
        await saveLastKnownTimes(newData);
        return false;
    }

    const changes: string[] = [];

    for (const field of TRACKED_FIELDS) {
        const oldVal = oldData[field.key]?.toString().trim() || '';
        const newVal = newData[field.key]?.toString().trim() || '';

        if (oldVal && newVal && oldVal !== newVal) {
            const subLabel = field.sub ? `${field.sub}: ` : '';
            changes.push(`${field.label}: ${subLabel}${formatTimeDiff(oldVal, newVal)}`);
        }
    }

    if (changes.length > 0) {
        await firePrayerChangeNotification(mosqueName, changes);
        await saveLastKnownTimes(newData);
        return true;
    }

    return false;
}

/**
 * Fire a rich notification showing prayer time changes
 */
async function firePrayerChangeNotification(mosqueName: string, changes: string[]): Promise<void> {
    try {
        const body = `At ${mosqueName}:\n${changes.join('\n')}`;

        await Notifications.scheduleNotificationAsync({
            content: {
                title: '🕌 Prayer Times Changed',
                body,
                sound: 'default',
                priority: Notifications.AndroidNotificationPriority.HIGH,
                ...(Platform.OS === 'android' && { channelId: 'prayer-changes' }),
                data: { type: 'prayer_change', mosqueName },
            },
            trigger: null, // Immediately
        });

        console.log('📢 Prayer change notification sent:', changes.length, 'changes');
    } catch (err) {
        console.error('Failed to send prayer change notification:', err);
    }
}

/**
 * Save current prayer times as "last known" for future comparison
 */
async function saveLastKnownTimes(data: PrayerTimeFields): Promise<void> {
    const fingerprint: Record<string, string> = {};
    for (const field of TRACKED_FIELDS) {
        if (data[field.key]) {
            fingerprint[field.key] = data[field.key].toString().trim();
        }
    }
    await AsyncStorage.setItem(LAST_KNOWN_TIMES_KEY, JSON.stringify(fingerprint));
}

/**
 * Load last known prayer times for comparison
 */
export async function getLastKnownTimes(): Promise<PrayerTimeFields | null> {
    try {
        const stored = await AsyncStorage.getItem(LAST_KNOWN_TIMES_KEY);
        if (stored) return JSON.parse(stored);
    } catch { }
    return null;
}

/**
 * Check if tomorrow's prayer times differ from today's
 * and send an advance notification if they do
 */
export async function checkTomorrowTimes(
    tomorrowData: PrayerTimeFields | null,
    todayData: PrayerTimeFields | null,
    mosqueName: string
): Promise<void> {
    if (!tomorrowData || !todayData) return;

    // Only check once per day
    const today = new Date().toDateString();
    const lastCheck = await AsyncStorage.getItem(TOMORROW_CHECK_KEY);
    if (lastCheck === today) return;

    const changes: string[] = [];
    const summaryFields = [
        { key: 'fajr_adhan', label: 'Fajr' },
        { key: 'dhuhr_adhan', label: 'Zuhr' },
        { key: 'asr_adhan', label: 'Asr' },
        { key: 'maghrib_adhan', label: 'Maghrib' },
        { key: 'isha_adhan', label: 'Isha' },
    ];

    let hasChanges = false;
    for (const field of summaryFields) {
        const adhanKey = field.key;
        const iqamahKey = field.key.replace('_adhan', '_iqamah');
        const todayAdhan = todayData[adhanKey]?.toString().trim() || '';
        const tomorrowAdhan = tomorrowData[adhanKey]?.toString().trim() || '';
        const todayIqamah = todayData[iqamahKey]?.toString().trim() || '';
        const tomorrowIqamah = tomorrowData[iqamahKey]?.toString().trim() || '';

        if (todayAdhan !== tomorrowAdhan || todayIqamah !== tomorrowIqamah) {
            hasChanges = true;
        }
        if (tomorrowAdhan) {
            changes.push(`${field.label}: ${formatTime12h(tomorrowAdhan)}${tomorrowIqamah ? ` / ${formatTime12h(tomorrowIqamah)}` : ''}`);
        }
    }

    if (hasChanges && changes.length > 0) {
        try {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: `🕌 Tomorrow's Prayer Times`,
                    body: `At ${mosqueName}:\n${changes.join('\n')}`,
                    sound: 'default',
                    priority: Notifications.AndroidNotificationPriority.HIGH,
                    ...(Platform.OS === 'android' && { channelId: 'prayer-changes' }),
                    data: { type: 'tomorrow_times', mosqueName },
                },
                trigger: null,
            });
            console.log('📢 Tomorrow times notification sent');
        } catch (err) {
            console.error('Failed to send tomorrow notification:', err);
        }
    }

    await AsyncStorage.setItem(TOMORROW_CHECK_KEY, today);
}
