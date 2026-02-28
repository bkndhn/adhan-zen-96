import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { formatTime12h } from '../utils/formatTime';

const NOTIF_ENABLED_KEY = 'adhan_notifications_enabled';
const NOTIF_SCHEDULED_KEY = 'adhan_notifications_scheduled_date';
const DND_PRAYERS_KEY = 'dndPrayers';
const SELECTED_MOSQUE_NAME_KEY = 'selectedMosqueName';
const TONE_PREF_ADHAN_KEY = 'tonePrefAdhan'; // 'custom' | 'default' | 'user'
const TONE_PREF_IQAMAH_KEY = 'tonePrefIqamah'; // 'custom' | 'default' | 'user'
const USER_TONE_ADHAN_URI_KEY = 'userToneAdhanUri';
const USER_TONE_IQAMAH_URI_KEY = 'userToneIqamahUri';
const USER_TONE_ADHAN_NAME_KEY = 'userToneAdhanName';
const USER_TONE_IQAMAH_NAME_KEY = 'userToneIqamahName';

// Configure notification handler
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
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
        // Main prayer alarms (Custom Sound)
        await Notifications.setNotificationChannelAsync('prayer-alarms-custom', {
            name: 'Prayer Alarms (Custom)',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#059669',
            sound: 'hayya_lasala.wav',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Main prayer alarms (Default Sound)
        await Notifications.setNotificationChannelAsync('prayer-alarms-default', {
            name: 'Prayer Alarms (Default)',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#059669',
            sound: 'default',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Iqamah reminders 5 min before (Custom Sound)
        await Notifications.setNotificationChannelAsync('prayer-reminders-custom', {
            name: 'Iqamah Reminders (Custom)',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 200, 200, 200],
            lightColor: '#059669',
            sound: 'hayya_lalfalah.wav',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Iqamah reminders 5 min before (Default Sound)
        await Notifications.setNotificationChannelAsync('prayer-reminders-default', {
            name: 'Iqamah Reminders (Default)',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 200, 200, 200],
            lightColor: '#059669',
            sound: 'default',
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });

        // Sticky persistent notification
        await Notifications.setNotificationChannelAsync('prayer-sticky', {
            name: 'Current Prayer',
            importance: Notifications.AndroidImportance.LOW,
            enableVibrate: false,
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
 * Get per-prayer DND settings
 */
async function getDndPrayers(): Promise<Record<string, boolean>> {
    try {
        const saved = await AsyncStorage.getItem(DND_PRAYERS_KEY);
        if (saved) return JSON.parse(saved);
    } catch { }
    return {};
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
            ? require('../../assets/sounds/hayya_lasala.wav')
            : require('../../assets/sounds/hayya_lalfalah.wav');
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
        // Fire a local notification with default sound, then dismiss it
        const id = await Notifications.scheduleNotificationAsync({
            content: {
                title: '🔔 Sound Preview',
                body: 'This is the device default notification sound',
                sound: 'default',
            },
            trigger: null,
        });
        // Auto dismiss after 3 seconds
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
 * Schedule Way2Masjid-style notifications for all prayer times
 * Schedules TWO notifications per prayer:
 *   1. Adhan alert at exact adhan time
 *   2. Iqamah reminder 5 minutes before iqamah
 * Plus Jummah Khutbah reminder on Fridays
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

    // Check if already scheduled today
    const today = new Date().toDateString();
    const lastScheduled = await AsyncStorage.getItem(NOTIF_SCHEDULED_KEY);
    if (lastScheduled === today) return 0;

    await cancelAllPrayerNotifications();

    const dndPrayers = await getDndPrayers();
    const mosqueNameDisplay = mosqueName || await getMosqueName();
    const tonePrefs = await getTonePreferences();

    let scheduledCount = 0;
    const now = new Date();
    const isFriday = now.getDay() === 5;

    for (const prayer of prayers) {
        if (prayer.type === 'tarawih' || prayer.type === 'sahar_end' || prayer.type === 'iftar') continue;
        if (!prayer.adhan) continue;

        // Check per-prayer DND
        const dndKey = prayer.type === 'jummah' ? 'dhuhr' : prayer.type;
        if (dndPrayers[dndKey] === false) continue;

        const [hours, minutes] = prayer.adhan.split(':').map(Number);
        if (isNaN(hours) || isNaN(minutes)) continue;

        const adhanTime = new Date(
            now.getFullYear(), now.getMonth(), now.getDate(),
            hours, minutes, 0
        );

        // 1. Adhan Alert — at exact adhan time
        if (adhanTime > now) {
            const secondsUntilAdhan = Math.floor((adhanTime.getTime() - now.getTime()) / 1000);
            try {
                const prayerLabel = prayer.type === 'jummah' ? 'Jummah' : prayer.name;
                await Notifications.scheduleNotificationAsync({
                    content: {
                        title: `${getPrayerEmoji(prayer.type)} ${prayerLabel} Azan`,
                        body: `Azan Started at ${mosqueNameDisplay}`,
                        sound: tonePrefs.adhan === 'custom' ? 'hayya_lasala.wav' : 'default',
                        priority: Notifications.AndroidNotificationPriority.MAX,
                        ...(Platform.OS === 'android' && { channelId: tonePrefs.adhan === 'custom' ? 'prayer-alarms-custom' : 'prayer-alarms-default' }),
                        data: {
                            type: 'adhan_alert',
                            prayerName: prayer.name,
                            prayerType: prayer.type,
                        },
                    },
                    trigger: {
                        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                        seconds: secondsUntilAdhan,
                    },
                });
                scheduledCount++;
            } catch (err) {
                console.error(`Failed to schedule ${prayer.name} adhan:`, err);
            }
        }

        // 2. Iqamah Reminder — 5 minutes before iqamah
        if (prayer.iqamah) {
            const [iqH, iqM] = prayer.iqamah.split(':').map(Number);
            if (!isNaN(iqH) && !isNaN(iqM)) {
                const iqamahTime = new Date(
                    now.getFullYear(), now.getMonth(), now.getDate(),
                    iqH, iqM, 0
                );
                const reminderTime = new Date(iqamahTime.getTime() - 5 * 60 * 1000);

                if (reminderTime > now) {
                    const secondsUntilReminder = Math.floor((reminderTime.getTime() - now.getTime()) / 1000);
                    try {
                        const prayerLabel = prayer.type === 'jummah' ? 'Jummah' : prayer.name;
                        await Notifications.scheduleNotificationAsync({
                            content: {
                                title: `${getPrayerEmoji(prayer.type)} ${prayerLabel} Iqamah Reminder`,
                                body: `Iqamah for ${prayerLabel} will start in 5 minutes at ${mosqueNameDisplay}`,
                                sound: tonePrefs.iqamah === 'custom' ? 'hayya_lalfalah.wav' : 'default',
                                priority: Notifications.AndroidNotificationPriority.HIGH,
                                ...(Platform.OS === 'android' && { channelId: tonePrefs.iqamah === 'custom' ? 'prayer-reminders-custom' : 'prayer-reminders-default' }),
                                data: {
                                    type: 'iqamah_reminder',
                                    prayerName: prayer.name,
                                    prayerType: prayer.type,
                                },
                            },
                            trigger: {
                                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                                seconds: secondsUntilReminder,
                            },
                        });
                        scheduledCount++;
                    } catch (err) {
                        console.error(`Failed to schedule ${prayer.name} iqamah reminder:`, err);
                    }
                }
            }
        }

        // 3. Jummah Khutbah Reminder (35 min before Jummah adhan on Fridays)
        if (isFriday && prayer.type === 'jummah' && adhanTime > now) {
            const khutbahReminder = new Date(adhanTime.getTime() - 35 * 60 * 1000);
            if (khutbahReminder > now) {
                const secondsUntil = Math.floor((khutbahReminder.getTime() - now.getTime()) / 1000);
                try {
                    await Notifications.scheduleNotificationAsync({
                        content: {
                            title: '🕌 Jummah Khutbah Reminder',
                            body: `Khutbah for Jummah will start in 35 minutes at ${mosqueNameDisplay}`,
                            sound: tonePrefs.iqamah === 'custom' ? 'hayya_lalfalah.wav' : 'default',
                            priority: Notifications.AndroidNotificationPriority.HIGH,
                            ...(Platform.OS === 'android' && { channelId: tonePrefs.iqamah === 'custom' ? 'prayer-reminders-custom' : 'prayer-reminders-default' }),
                            data: { type: 'khutbah_reminder' },
                        },
                        trigger: {
                            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                            seconds: secondsUntil,
                        },
                    });
                    scheduledCount++;
                } catch (err) {
                    console.error('Failed to schedule Jummah Khutbah reminder:', err);
                }
            }
        }
    }

    await AsyncStorage.setItem(NOTIF_SCHEDULED_KEY, today);
    console.log(`⏰ Scheduled ${scheduledCount} notifications (adhan + iqamah reminders)`);
    return scheduledCount;
}

/**
 * Show persistent sticky notification with current/next prayer + countdown
 */
export async function showPersistentNotification(
    currentOrNext: { name: string; time: string; label: string; countdown?: string } | null,
    mosqueName?: string
): Promise<void> {
    const enabled = await isNotificationsEnabled();
    if (!enabled || !currentOrNext) return;

    const mosqueNameDisplay = mosqueName || await getMosqueName();
    const countdownText = currentOrNext.countdown ? ` • ${currentOrNext.countdown} left` : '';

    try {
        // Cancel existing sticky
        try { await Notifications.dismissNotificationAsync('prayer-sticky'); } catch { }

        await Notifications.scheduleNotificationAsync({
            identifier: 'prayer-sticky',
            content: {
                title: `☪ ${currentOrNext.label}: ${currentOrNext.name}`,
                body: `${formatTime12h(currentOrNext.time)}${countdownText} • ${mosqueNameDisplay}`,
                sound: undefined,
                sticky: true,
                autoDismiss: false,
                priority: Notifications.AndroidNotificationPriority.LOW,
                ...(Platform.OS === 'android' && { channelId: 'prayer-sticky' }),
                data: { type: 'sticky' },
            },
            trigger: null,
        });
    } catch (err) {
        console.error('Failed to show persistent notification:', err);
    }
}

export async function cancelAllPrayerNotifications(): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await AsyncStorage.removeItem(NOTIF_SCHEDULED_KEY);
    try {
        await Notifications.dismissNotificationAsync('prayer-sticky');
    } catch { }
    console.log('🚫 Cancelled all prayer notifications');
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
