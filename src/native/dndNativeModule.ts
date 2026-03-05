/**
 * DND Native Module Bridge
 * 
 * Provides access to Android's NotificationManager for DND control
 * AND AlarmManager for scheduling DND on/off — works even when app is killed.
 * 
 * Falls back gracefully if the native module is not available (e.g. Expo Go).
 */

import { NativeModules, Platform } from 'react-native';

const { DndModule } = NativeModules;

/**
 * Check if the native DND module is available
 */
export function isDndModuleAvailable(): boolean {
    return Platform.OS === 'android' && !!DndModule;
}

/**
 * Check if the app has been granted DND / Notification Policy access
 */
export async function isNotificationPolicyAccessGranted(): Promise<boolean> {
    if (!isDndModuleAvailable()) return false;
    try {
        return await DndModule.isNotificationPolicyAccessGranted();
    } catch (err) {
        console.error('DndModule.isNotificationPolicyAccessGranted error:', err);
        return false;
    }
}

/**
 * Enable or disable system DND mode
 * @param enable true = turn on DND (INTERRUPTION_FILTER_ALARMS), false = turn off DND
 */
export async function setSystemDndMode(enable: boolean): Promise<boolean> {
    if (!isDndModuleAvailable()) return false;
    try {
        await DndModule.setDndMode(enable);
        return true;
    } catch (err) {
        console.error('DndModule.setDndMode error:', err);
        return false;
    }
}

/**
 * Open the system DND / Notification Policy Access settings page
 */
export async function openDndAccessSettingsNative(): Promise<boolean> {
    if (!isDndModuleAvailable()) return false;
    try {
        await DndModule.openDndAccessSettings();
        return true;
    } catch (err) {
        console.error('DndModule.openDndAccessSettings error:', err);
        return false;
    }
}

/**
 * Schedule a DND alarm pair (activate + deactivate) using Android's AlarmManager.
 * The alarm fires a BroadcastReceiver (DndAlarmReceiver) that toggles DND
 * directly in native Java — NO JS execution needed. Works when app is killed.
 * 
 * @param activateMs   Unix timestamp in ms for when to activate DND
 * @param deactivateMs Unix timestamp in ms for when to deactivate DND
 * @param prayerIndex  Unique integer index (0-13) per prayer slot
 */
export async function scheduleDndAlarmNative(
    activateMs: number,
    deactivateMs: number,
    prayerIndex: number
): Promise<boolean> {
    if (!isDndModuleAvailable()) return false;
    try {
        await DndModule.scheduleDndAlarm(activateMs, deactivateMs, prayerIndex);
        return true;
    } catch (err) {
        console.error('DndModule.scheduleDndAlarm error:', err);
        return false;
    }
}

/**
 * Cancel all scheduled DND alarms (both activate and deactivate for all prayers)
 */
export async function cancelAllDndAlarmsNative(): Promise<boolean> {
    if (!isDndModuleAvailable()) return false;
    try {
        await DndModule.cancelAllDndAlarms();
        return true;
    } catch (err) {
        console.error('DndModule.cancelAllDndAlarms error:', err);
        return false;
    }
}
