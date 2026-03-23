import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';
import { NativeModules, Platform } from 'react-native';

const { DndModule } = NativeModules;
import { scheduleDndForPrayer, cancelAllDndAlarms } from './dndService';

const NOTIF_ENABLED_KEY = 'adhan_notifications_enabled';
const DND_PRAYERS_KEY = 'dndPrayers';
const DND_ENABLED_KEY = 'dndEnabled';
const SELECTED_MOSQUE_NAME_KEY = 'selectedMosqueName';
const TONE_PREF_ADHAN_KEY = 'tonePrefAdhan'; // 'custom' | 'default' | 'user'
const TONE_PREF_IQAMAH_KEY = 'tonePrefIqamah'; // 'custom' | 'default' | 'user'
const USER_TONE_ADHAN_URI_KEY = 'userToneAdhanUri';
const USER_TONE_IQAMAH_URI_KEY = 'userToneIqamahUri';
const USER_TONE_ADHAN_NAME_KEY = 'userToneAdhanName';
const USER_TONE_IQAMAH_NAME_KEY = 'userToneIqamahName';

/**
 * NOTIFICATION ARCHITECTURE (Android)
 * 
 * How notifications work:
 *   - Adhan/Iqamah notifications use expo-notifications with DATE triggers
 *   - Tone playback is handled by the foreground listener in App.tsx
 *   - For 'default' tone preference, the notification channel plays system sound
 *   - DND is handled entirely by native AlarmManager + BroadcastReceiver (not notifications)
 * 
 * Why the old background task approach didn't work:
 *   - Notifications.registerTaskAsync() is iOS-only
 *   - On Android, scheduled notifications can only show alerts — they cannot run JS code
 *   - The solution is to use native AlarmManager for system-level actions like DND
 */

// Configure notification handler — controls how notifications display in foreground
Notifications.setNotificationHandler({
    handleNotification: async (_notification) => {
        // Always allow sound — the notification channel handles which sound file plays.
        // In foreground, App.tsx listener may dismiss & replay with custom audio for 'custom'/'user'.
        // In background/killed, the channel sound plays automatically (azaan_default.mp3 or system default).
        return {
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
        };
    },
});

/**
 * Request notification permissions and set up Android channels
 */
export async function requestNotificationPermission(): Promise<boolean> {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        console.log('❌ Notification permission not granted');
        return false;
    }

    // Android channels
    if (Platform.OS === 'android') {
        // Delete and recreate custom channels to ensure sound settings take effect
        // (Android notification channels are immutable once created, so we must
        // delete them first if we want to change the sound.)
        try { await Notifications.deleteNotificationChannelAsync('prayer-alarms-custom'); } catch { }
        try { await Notifications.deleteNotificationChannelAsync('prayer-reminders-custom'); } catch { }

        // Azaan alerts channel — uses system default sound
        await Notifications.setNotificationChannelAsync('prayer-alarms', {
            name: 'Azaan Alerts',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#059669',
            sound: 'default',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Azaan alerts channel — uses custom bundled sound
        await Notifications.setNotificationChannelAsync('prayer-alarms-custom', {
            name: 'Azaan Alerts (App Default)',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#059669',
            sound: 'azaan_default.mp3',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Iqamah reminders channel — uses system default sound
        await Notifications.setNotificationChannelAsync('prayer-reminders', {
            name: 'Iqamah Reminders',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 200, 200, 200],
            lightColor: '#059669',
            sound: 'default',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Iqamah reminders channel — uses custom bundled sound
        await Notifications.setNotificationChannelAsync('prayer-reminders-custom', {
            name: 'Iqamah Reminders (App Default)',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 200, 200, 200],
            lightColor: '#059669',
            sound: 'azaan_default.mp3',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Prayer change alerts
        await Notifications.setNotificationChannelAsync('prayer-changes', {
            name: 'Prayer Time Changes',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 300, 200, 300],
            lightColor: '#f59e0b',
            sound: 'default',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // DND-silent channel (visual only when DND is active)
        await Notifications.setNotificationChannelAsync('prayer-dnd-silent', {
            name: 'Prayer Alerts (Silent - DND)',
            importance: Notifications.AndroidImportance.LOW,
            enableVibrate: false,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
    }

    return true;
}

export async function isNotificationsEnabled(): Promise<boolean> {
    const saved = await AsyncStorage.getItem(NOTIF_ENABLED_KEY);
    return saved === 'true';
}

export async function setNotificationsEnabled(enabled: boolean): Promise<boolean> {
    if (enabled) {
        const granted = await requestNotificationPermission();
        if (!granted) return false;
    }
    await AsyncStorage.setItem(NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
    if (!enabled) {
        await cancelAllPrayerNotifications();
    }
    return true;
}

/**
 * Get per-prayer DND settings + overall DND toggle
 */
async function getDndSettings(): Promise<{ overall: boolean; prayers: Record<string, boolean> }> {
    let overall = false;
    let prayers: Record<string, boolean> = {};
    try {
        const dndStr = await AsyncStorage.getItem(DND_ENABLED_KEY);
        overall = dndStr === 'true';
        const saved = await AsyncStorage.getItem(DND_PRAYERS_KEY);
        if (saved) prayers = JSON.parse(saved);
    } catch { }
    return { overall, prayers };
}

/**
 * Get Tone Preferences
 */
export async function getTonePreferences(): Promise<{ adhan: string, iqamah: string, adhanUri: string | null, iqamahUri: string | null, adhanName: string | null, iqamahName: string | null }> {
    const adhan = await AsyncStorage.getItem(TONE_PREF_ADHAN_KEY) || 'custom';
    const iqamah = await AsyncStorage.getItem(TONE_PREF_IQAMAH_KEY) || 'custom';
    const adhanUri = await AsyncStorage.getItem(USER_TONE_ADHAN_URI_KEY);
    const iqamahUri = await AsyncStorage.getItem(USER_TONE_IQAMAH_URI_KEY);
    const adhanName = await AsyncStorage.getItem(USER_TONE_ADHAN_NAME_KEY);
    const iqamahName = await AsyncStorage.getItem(USER_TONE_IQAMAH_NAME_KEY);
    return { adhan, iqamah, adhanUri, iqamahUri, adhanName, iqamahName };
}

export async function setTonePreference(type: 'adhan' | 'iqamah', value: 'custom' | 'default' | 'user') {
    if (type === 'adhan') await AsyncStorage.setItem(TONE_PREF_ADHAN_KEY, value);
    if (type === 'iqamah') await AsyncStorage.setItem(TONE_PREF_IQAMAH_KEY, value);
}

export async function setCustomToneUri(type: 'adhan' | 'iqamah', uri: string, name: string) {
    if (type === 'adhan') {
        await AsyncStorage.setItem(USER_TONE_ADHAN_URI_KEY, uri);
        await AsyncStorage.setItem(USER_TONE_ADHAN_NAME_KEY, name);
    } else {
        await AsyncStorage.setItem(USER_TONE_IQAMAH_URI_KEY, uri);
        await AsyncStorage.setItem(USER_TONE_IQAMAH_NAME_KEY, name);
    }
}

// Active preview sound reference for stopping
let _activePreviewSound: any = null;

/**
 * Stop any currently playing preview
 */
export async function stopTonePreview(): Promise<void> {
    if (_activePreviewSound) {
        try { await _activePreviewSound.stopAsync(); await _activePreviewSound.unloadAsync(); } catch { }
        _activePreviewSound = null;
    }
}

/**
 * Play a tone preview using expo-av (user-picked URI)
 */
export async function playTonePreview(uri: string): Promise<void> {
    try {
        await stopTonePreview();
        const { Audio } = require('expo-av');
        const { sound } = await Audio.Sound.createAsync({ uri });
        _activePreviewSound = sound;
        await sound.playAsync();
        setTimeout(async () => {
            try { await sound.stopAsync(); await sound.unloadAsync(); } catch { }
            if (_activePreviewSound === sound) _activePreviewSound = null;
        }, 5000);
    } catch (err) {
        console.error('Failed to play tone preview:', err);
    }
}

/**
 * Play bundled app default tone preview
 */
export async function playBundledTonePreview(type: 'adhan' | 'iqamah'): Promise<void> {
    try {
        await stopTonePreview();
        const { Audio } = require('expo-av');
        const asset = type === 'adhan'
            ? require('../../assets/sounds/azaan_default.mp3')
            : require('../../assets/sounds/azaan_default.mp3');
        const { sound } = await Audio.Sound.createAsync(asset);
        _activePreviewSound = sound;
        await sound.playAsync();
        setTimeout(async () => {
            try { await sound.stopAsync(); await sound.unloadAsync(); } catch { }
            if (_activePreviewSound === sound) _activePreviewSound = null;
        }, 5000);
    } catch (err) {
        console.error('Failed to play bundled tone preview:', err);
    }
}

/**
 * Play system default notification sound preview
 */
export async function playDefaultTonePreview(): Promise<void> {
    try {
        await stopTonePreview();
        const id = await Notifications.scheduleNotificationAsync({
            content: {
                title: '🔔 Sound Preview',
                body: 'This is the device default notification sound',
                sound: 'default',
            },
            trigger: null,
        });
        setTimeout(async () => {
            try { await Notifications.dismissNotificationAsync(id); } catch { }
        }, 3000);
    } catch (err) {
        console.error('Failed to play default tone preview:', err);
    }
}

/**
 * Get the saved mosque name
 */
async function getMosqueName(): Promise<string> {
    const name = await AsyncStorage.getItem(SELECTED_MOSQUE_NAME_KEY);
    return name || 'Your Mosque';
}

/**
 * Helper: build a Date object for a given hour:minute today + offsetDays.
 */
function buildTriggerDate(hour: number, minute: number, offsetDays: number = 0): Date {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    if (offsetDays > 0) {
        d.setDate(d.getDate() + offsetDays);
    }
    return d;
}

/**
 * Helper: subtract minutes from hour:minute, wrapping around midnight
 */
function subtractMinutes(hour: number, minute: number, mins: number): { hour: number; minute: number } {
    let totalMins = hour * 60 + minute - mins;
    if (totalMins < 0) totalMins += 24 * 60;
    return { hour: Math.floor(totalMins / 60) % 24, minute: totalMins % 60 };
}

/**
 * Cancel only prayer-related notifications (adhan + iqamah), NOT DND alarms.
 */
async function cancelPrayerNotificationsOnly(): Promise<void> {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const prayerIds = scheduled
        .filter(n => {
            const id = n.identifier;
            return id.startsWith('adhan-') || id.startsWith('iqamah-');
        })
        .map(n => n.identifier);

    for (const id of prayerIds) {
        await Notifications.cancelScheduledNotificationAsync(id);
    }
    console.log(`🚫 Cancelled ${prayerIds.length} prayer notifications`);
}

/**
 * Schedule notifications for all prayer times using DATE triggers.
 * 
 * Architecture:
 *   - Adhan/Iqamah notifications: expo-notifications with DATE triggers
 *   - Tone playback: handled by foreground listener in App.tsx (for 'custom'/'user')
 *   - DND scheduling: handled by NATIVE AlarmManager (separate from notifications)
 *   - For 'default' tone preference, the notification plays system default sound via channel
 *
 * Schedules for both today (if time hasn't passed) and tomorrow.
 * DND is scheduled separately for each prayer via scheduleDndForPrayer().
 */
export async function schedulePrayerNotifications(
    prayers: Array<{
        name: string;
        adhan: string;
        iqamah: string;
        type: string;
    }>,
    mosqueName?: string
): Promise<number> {
    const enabled = await isNotificationsEnabled();
    if (!enabled) return 0;

    // Cancel old prayer notifications AND DND alarms before re-scheduling
    await cancelPrayerNotificationsOnly();
    await cancelAllDndAlarms();

    const dnd = await getDndSettings();
    const mosqueNameDisplay = mosqueName || await getMosqueName();
    const tonePrefs = await getTonePreferences();

    // Kick off the "Unlimited Days" native alarm. This tells Android to wake
    // the app natively exactly 1:00 AM tomorrow to compute the *next* 5 days.
    if (Platform.OS === 'android' && DndModule?.registerDailySyncAlarm) {
        try {
            await DndModule.registerDailySyncAlarm();
            console.log('🔄 Registered Native Daily Sync Alarm for tomorrow at 1:00 AM');
        } catch (e) {
            console.warn('Failed to register native daily sync alarm', e);
        }
    }

    let scheduledCount = 0;
    const now = new Date();

    for (const prayer of prayers) {
        if (prayer.type === 'tarawih' || prayer.type === 'tharaweeh' || prayer.type === 'sahar_end' || prayer.type === 'iftar') continue;
        if (!prayer.adhan) continue;

        // DND check: overall ON + per-prayer ON = silent notification
        const dndKey = prayer.type === 'jummah' ? 'dhuhr' : prayer.type;
        const isDndActive = dnd.overall && dnd.prayers[dndKey] !== false;

        const [hours, minutes] = prayer.adhan.split(':').map(Number);
        if (isNaN(hours) || isNaN(minutes)) continue;

        // Schedule for today plus the next 4 days (5 days total)
        for (let offsetDays = 0; offsetDays <= 4; offsetDays++) {
            const daySuffix = offsetDays === 0 ? '-today' : `-day${offsetDays}`;

            // 1. Adhan Alert — at exact adhan time
            try {
                const triggerDate = buildTriggerDate(hours, minutes, offsetDays);
                const isFriday = triggerDate.getDay() === 5;

                // Skip Zuhr on Fridays, and skip Jummah on non-Fridays
                if (prayer.type === 'dhuhr' && isFriday) continue;
                if (prayer.type === 'jummah' && !isFriday) continue;

                // Skip if the time is in the past (but don't skip the whole prayer)
                if (triggerDate.getTime() <= now.getTime()) {
                    // Don't schedule this specific adhan, but continue to iqamah below
                } else {
                    const prayerLabel = prayer.type === 'jummah' ? 'Jummah' : prayer.name;

                    // Channel selection: 'custom'/'user' → custom channel (azaan_default.mp3), 'default' → system default
                    let channelId = (tonePrefs.adhan === 'custom' || tonePrefs.adhan === 'user')
                        ? 'prayer-alarms-custom' : 'prayer-alarms';
                    // Sound payload: always set so notification plays sound in background/killed
                    // 'custom'/'user' → bundled azaan file (foreground listener plays user-picked URI when available)
                    // 'default' → system default notification sound
                    let soundPayload: string | undefined = (tonePrefs.adhan === 'custom' || tonePrefs.adhan === 'user')
                        ? 'azaan_default.mp3' : 'default';
                    let priority = Notifications.AndroidNotificationPriority.MAX;

                    if (isDndActive) {
                        channelId = 'prayer-dnd-silent';
                        priority = Notifications.AndroidNotificationPriority.LOW;
                        soundPayload = undefined;
                    }

                    await Notifications.scheduleNotificationAsync({
                        identifier: `adhan-${prayer.type}${daySuffix}`,
                        content: {
                            title: `${getPrayerEmoji(prayer.type)} ${prayerLabel} Azaan`,
                            body: `Azaan time at ${mosqueNameDisplay}`,
                            sound: soundPayload,
                            priority: priority,
                            ...(Platform.OS === 'android' && { channelId }),
                            data: {
                                type: 'adhan_alert',
                                prayerName: prayer.name,
                                prayerType: prayer.type,
                                dndActive: isDndActive,
                                toneType: tonePrefs.adhan,
                            },
                        },
                        trigger: {
                            type: Notifications.SchedulableTriggerInputTypes.DATE,
                            date: triggerDate,
                        },
                    });
                    scheduledCount++;
                }
            } catch (err) {
                console.error(`Failed to schedule ${prayer.name} adhan:`, err);
            }

            // 2. Iqamah Reminder — 5 minutes before iqamah
            if (prayer.iqamah) {
                const [iqH, iqM] = prayer.iqamah.split(':').map(Number);
                if (!isNaN(iqH) && !isNaN(iqM)) {
                    const reminder = subtractMinutes(iqH, iqM, 5);
                    try {
                        const triggerDate = buildTriggerDate(reminder.hour, reminder.minute, offsetDays);

                        if (triggerDate.getTime() <= now.getTime()) {
                            // Skip only this specific iqamah, don't skip DND scheduling
                        } else {
                            const prayerLabel = prayer.type === 'jummah' ? 'Jummah' : prayer.name;

                            // Channel selection: 'custom'/'user' → custom channel, 'default' → system default
                            let channelId = (tonePrefs.iqamah === 'custom' || tonePrefs.iqamah === 'user')
                                ? 'prayer-reminders-custom' : 'prayer-reminders';
                            let soundPayload: string | undefined = (tonePrefs.iqamah === 'custom' || tonePrefs.iqamah === 'user')
                                ? 'azaan_default.mp3' : 'default';
                            let priority = Notifications.AndroidNotificationPriority.HIGH;

                            if (isDndActive) {
                                channelId = 'prayer-dnd-silent';
                                priority = Notifications.AndroidNotificationPriority.LOW;
                                soundPayload = undefined;
                            }

                            await Notifications.scheduleNotificationAsync({
                                identifier: `iqamah-${prayer.type}${daySuffix}`,
                                content: {
                                    title: `${getPrayerEmoji(prayer.type)} ${prayerLabel} Iqamah in 5 min`,
                                    body: `Iqamah starting soon at ${mosqueNameDisplay}`,
                                    sound: soundPayload,
                                    priority: priority,
                                    ...(Platform.OS === 'android' && { channelId }),
                                    data: {
                                        type: 'iqamah_reminder',
                                        prayerName: prayer.name,
                                        prayerType: prayer.type,
                                        dndActive: isDndActive,
                                        toneType: tonePrefs.iqamah,
                                    },
                                },
                                trigger: {
                                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                                    date: triggerDate,
                                },
                            });
                            scheduledCount++;
                        }
                    } catch (err) {
                        console.error(`Failed to schedule ${prayer.name} iqamah reminder:`, err);
                    }
                }
            }
        }

        // Schedule DND via NATIVE AlarmManager (outside the 5-day notification loop)
        if (prayer.iqamah) {
            const [dndIqH, dndIqM] = prayer.iqamah.split(':').map(Number);
            if (!isNaN(dndIqH) && !isNaN(dndIqM)) {
                // Schedule DND for 5 days
                for (let offsetDays = 0; offsetDays <= 4; offsetDays++) {
                    const targetDate = new Date();
                    targetDate.setDate(targetDate.getDate() + offsetDays);
                    const isFriday = targetDate.getDay() === 5;
                    const skipDay = (prayer.type === 'dhuhr' && isFriday) || (prayer.type === 'jummah' && !isFriday);

                    if (!skipDay) {
                        scheduleDndForPrayer(dndIqH, dndIqM, prayer.type, offsetDays).catch(err => {
                            console.error(`Failed to schedule DND for ${prayer.name} day+${offsetDays}:`, err);
                        });
                    }
                }
            }
        }
    }

    console.log(`⏰ Scheduled ${scheduledCount} notifications (5 days ahead)`);
    return scheduledCount;
}

/**
 * Cancel all prayer AND DND notifications (full cleanup)
 */
export async function cancelAllPrayerNotifications(): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await cancelAllDndAlarms();
    console.log('🚫 Cancelled all notifications and DND alarms');
}

export async function getScheduledNotifications() {
    return await Notifications.getAllScheduledNotificationsAsync();
}

function getPrayerEmoji(type: string): string {
    const emojis: Record<string, string> = {
        fajr: '🌅', dhuhr: '☀️', asr: '🌤️', maghrib: '🌇', isha: '🌙', jummah: '🕌',
        tahajjud: '🌌', ishraq: '🌄',
    };
    return emojis[type] || '🕐';
}
