/**
 * DND (Do Not Disturb) Access Service
 * 
 * Uses the native DndModule to:
 * 1. Check if DND access is granted via NotificationManager.isNotificationPolicyAccessGranted()
 * 2. Actually toggle system DND via NotificationManager.setInterruptionFilter()
 * 3. Open the correct DND access settings page
 * 4. Schedule DND activation/deactivation via NATIVE AlarmManager (works even when app is killed)
 * 
 * The key difference from the old approach: DND scheduling now uses Android's AlarmManager
 * + BroadcastReceiver directly in Java. The receiver toggles DND without needing JS execution.
 * This is the ONLY way to reliably toggle DND when the app is killed on Android.
 */

import { Platform, Alert } from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    isDndModuleAvailable,
    isNotificationPolicyAccessGranted,
    setSystemDndMode,
    openDndAccessSettingsNative,
    scheduleDndAlarmNative,
    cancelAllDndAlarmsNative,
} from './dndNativeModule';

const DND_PROMPT_DISMISSED_KEY = 'adhan_dnd_prompt_dismissed_until';

// Prayer type → unique index for AlarmManager PendingIntent request codes
// Each prayer gets two indices: one for today, one for tomorrow
const PRAYER_INDEX_MAP: Record<string, number> = {
    'fajr': 0,
    'dhuhr': 1,
    'asr': 2,
    'maghrib': 3,
    'isha': 4,
    'jummah': 5,
    'tahajjud': 6,
};

/**
 * Open Android's DND / Notification Policy Access settings page.
 * Uses native module first, falls back to expo-intent-launcher.
 */
export async function openDndAccessSettings(): Promise<void> {
    if (Platform.OS !== 'android') return;

    // Try native module first (most reliable)
    if (isDndModuleAvailable()) {
        const opened = await openDndAccessSettingsNative();
        if (opened) return;
    }

    // Fallback: expo-intent-launcher
    try {
        await IntentLauncher.startActivityAsync(
            IntentLauncher.ActivityAction.NOTIFICATION_POLICY_ACCESS_SETTINGS
        );
    } catch (err) {
        console.error('Failed to open DND access settings:', err);
        try {
            await IntentLauncher.startActivityAsync(
                'android.settings.NOTIFICATION_POLICY_ACCESS_SETTINGS' as any
            );
        } catch {
            console.error('All DND settings navigation methods failed');
        }
    }
}

/**
 * Check if DND access has been granted using REAL system check.
 */
export async function isDndAccessGranted(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;

    if (isDndModuleAvailable()) {
        return await isNotificationPolicyAccessGranted();
    }

    const granted = await AsyncStorage.getItem('adhan_dnd_access_granted');
    return granted === 'true';
}

/**
 * Activate system DND mode (INTERRUPTION_FILTER_ALARMS — only alarms ring)
 */
export async function activateDnd(): Promise<boolean> {
    if (!isDndModuleAvailable()) {
        console.warn('DND module not available, cannot activate DND');
        return false;
    }
    const hasAccess = await isNotificationPolicyAccessGranted();
    if (!hasAccess) {
        console.warn('DND access not granted, cannot activate DND');
        return false;
    }
    const result = await setSystemDndMode(true);
    if (result) {
        console.log('🔇 System DND activated');
    }
    return result;
}

/**
 * Deactivate system DND mode (INTERRUPTION_FILTER_ALL — everything rings)
 */
export async function deactivateDnd(): Promise<boolean> {
    if (!isDndModuleAvailable()) {
        console.warn('DND module not available, cannot deactivate DND');
        return false;
    }
    const hasAccess = await isNotificationPolicyAccessGranted();
    if (!hasAccess) {
        console.warn('DND access not granted, cannot deactivate DND');
        return false;
    }
    const result = await setSystemDndMode(false);
    if (result) {
        console.log('🔔 System DND deactivated');
    }
    return result;
}

/**
 * Check if the DND prompt was recently dismissed (within last hour)
 */
async function wasPromptRecentlyDismissed(): Promise<boolean> {
    try {
        const dismissedUntil = await AsyncStorage.getItem(DND_PROMPT_DISMISSED_KEY);
        if (dismissedUntil) {
            const until = parseInt(dismissedUntil, 10);
            if (Date.now() < until) return true;
        }
    } catch { }
    return false;
}

/**
 * Dismiss the prompt for 1 hour
 */
async function dismissPromptTemporarily(): Promise<void> {
    const oneHourFromNow = Date.now() + 60 * 60 * 1000;
    await AsyncStorage.setItem(DND_PROMPT_DISMISSED_KEY, oneHourFromNow.toString());
}

/**
 * Main function: Check DND access and prompt user if not enabled.
 */
export async function checkAndPromptDndAccess(): Promise<void> {
    if (Platform.OS !== 'android') return;

    const granted = await isDndAccessGranted();
    if (granted) return;

    const recentlyDismissed = await wasPromptRecentlyDismissed();
    if (recentlyDismissed) return;

    Alert.alert(
        '🔕 DND Access Required',
        'Adhan Zen needs Do Not Disturb access to manage sound during prayer times.\n\nPlease enable DND access for Adhan Zen in the next screen.',
        [
            {
                text: 'Open DND Settings',
                onPress: async () => {
                    await openDndAccessSettings();
                },
            },
            {
                text: 'Later',
                style: 'cancel',
                onPress: () => dismissPromptTemporarily(),
            },
        ],
        { cancelable: false }
    );
}

/**
 * Handle incoming DND trigger notification (foreground listener backup).
 * Called from App.tsx when notification is received while app is in foreground.
 * 
 * NOTE: This is a BACKUP for the foreground case only. The primary mechanism
 * is the native AlarmManager + BroadcastReceiver which works when app is killed.
 */
export async function handleDndNotification(data: any): Promise<void> {
    if (!data) return;

    if (data.type === 'dnd_activate') {
        console.log(`🔇 DND trigger received (foreground): ACTIVATE for ${data.prayerType}`);
        const hasAccess = await isDndAccessGranted();
        if (hasAccess) {
            await activateDnd();
        } else {
            console.warn('DND access not granted when trigger fired');
        }
    } else if (data.type === 'dnd_deactivate') {
        console.log(`🔔 DND trigger received (foreground): DEACTIVATE for ${data.prayerType}`);
        const hasAccess = await isDndAccessGranted();
        if (hasAccess) {
            await deactivateDnd();
        } else {
            console.warn('DND access not granted when trigger fired');
        }
    }
}

/**
 * Schedule DND activation and deactivation via NATIVE AlarmManager.
 * 
 * This uses Android's AlarmManager + BroadcastReceiver to toggle DND
 * directly in Java. Works even when the app is killed because:
 * 
 * 1. AlarmManager.setExactAndAllowWhileIdle() fires at the exact time
 * 2. DndAlarmReceiver (Java BroadcastReceiver) receives the alarm
 * 3. BroadcastReceiver calls NotificationManager.setInterruptionFilter() directly
 * 4. No JS bridge, no React Native, no app process needed
 * 
 * @param iqamahHour - Iqamah time hour (24h format)
 * @param iqamahMinute - Iqamah time minute
 * @param prayerType - Prayer type identifier (fajr, dhuhr, asr, etc.)
 * @param forTomorrow - Whether this is for tomorrow
 */
export async function scheduleDndForPrayer(
    iqamahHour: number,
    iqamahMinute: number,
    prayerType: string,
    offsetDays: number = 0
): Promise<void> {
    // Read DND settings
    const dndEnabledStr = await AsyncStorage.getItem('dndEnabled');
    if (dndEnabledStr !== 'true') return;

    // Read per-prayer DND setting
    let dndPrayers: Record<string, boolean> = {};
    try {
        const saved = await AsyncStorage.getItem('dndPrayers');
        if (saved) dndPrayers = JSON.parse(saved);
    } catch { }

    const dndKey = prayerType === 'jummah' ? 'dhuhr' : prayerType;
    if (dndPrayers[dndKey] === false) return;

    // Check DND access
    const hasAccess = await isDndAccessGranted();
    if (!hasAccess) {
        console.warn('DND access not granted, skipping DND scheduling');
        return;
    }

    // Check if native module is available
    if (!isDndModuleAvailable()) {
        console.warn('DND native module not available, cannot schedule alarms');
        return;
    }

    // Read timing settings
    const dndBeforeStr = await AsyncStorage.getItem('dndBefore');
    const dndAfterStr = await AsyncStorage.getItem('dndAfter');
    const dndBefore = dndBeforeStr ? parseInt(dndBeforeStr) : 5;
    const dndAfter = dndAfterStr ? parseInt(dndAfterStr) : 10;

    // Calculate activation time: dndBefore minutes before iqamah
    const now = new Date();
    const activateDate = new Date(
        now.getFullYear(), now.getMonth(), now.getDate(),
        iqamahHour, iqamahMinute, 0, 0
    );
    if (offsetDays > 0) activateDate.setDate(activateDate.getDate() + offsetDays);
    activateDate.setMinutes(activateDate.getMinutes() - dndBefore);

    // Calculate deactivation time: dndAfter minutes after iqamah
    const deactivateDate = new Date(
        now.getFullYear(), now.getMonth(), now.getDate(),
        iqamahHour, iqamahMinute, 0, 0
    );
    if (offsetDays > 0) deactivateDate.setDate(deactivateDate.getDate() + offsetDays);
    deactivateDate.setMinutes(deactivateDate.getMinutes() + dndAfter);

    // Get prayer index for unique PendingIntent request codes
    // We add (offsetDays * 7) to shift the index block by 7 slots per day
    const baseIndex = PRAYER_INDEX_MAP[prayerType] ?? 6;
    const prayerIndex = baseIndex + (offsetDays * 7);

    const activateMs = activateDate.getTime();
    const deactivateMs = deactivateDate.getTime();
    const currentMs = now.getTime();

    // Edge case: If the user opens the app or changes settings *during* a prayer DND window,
    // the activateMs is in the past, so AlarmManager won't fire it. We must enforce it now.
    if (currentMs >= activateMs && currentMs < deactivateMs) {
        console.log(`⏱️ Mid-prayer DND enforcement: Immediately activating DND for ${prayerType}`);
        await activateDnd();
    }

    // Schedule via native AlarmManager
    const result = await scheduleDndAlarmNative(activateMs, deactivateMs, prayerIndex);
    if (result) {
        console.log(`🔇 DND alarm scheduled for ${prayerType} (day+${offsetDays}): activate at ${activateDate.toLocaleTimeString()}, deactivate at ${deactivateDate.toLocaleTimeString()}`);
    }
}

/**
 * Cancel all scheduled DND alarms
 */
export async function cancelAllDndAlarms(): Promise<void> {
    if (!isDndModuleAvailable()) return;
    await cancelAllDndAlarmsNative();
    console.log('🚫 All DND alarms cancelled');
}
