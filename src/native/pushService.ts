/**
 * Push Notification Service — Expo Push Token management
 * Registers device for push notifications and syncs token to Supabase
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';

const PUSH_TOKEN_KEY = 'expo_push_token';
const DEVICE_ID_KEY = 'analytics_device_id';

function generateDeviceId(): string {
    return 'dev_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

async function getDeviceId(): Promise<string> {
    let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
        id = generateDeviceId();
        await AsyncStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
}

/**
 * Register for Expo push notifications and save the token to Supabase
 */
export async function registerPushToken(): Promise<string | null> {
    try {
        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
            const { status: newStatus } = await Notifications.requestPermissionsAsync();
            if (newStatus !== 'granted') {
                console.log('⚠️ Push notification permission not granted');
                return null;
            }
        }

        const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId: 'aebe8e0c-a12d-4ffd-b52b-0b17b404e32a',
        });
        const token = tokenData.data;

        // Save locally
        await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);

        // Upsert to Supabase
        const deviceId = await getDeviceId();
        const locationId = await AsyncStorage.getItem('selectedLocationId');

        await supabase.from('push_tokens').upsert({
            device_id: deviceId,
            expo_push_token: token,
            location_id: locationId,
            platform: Platform.OS,
            updated_at: new Date().toISOString(),
        }, { onConflict: 'device_id' });

        console.log('✅ Push token registered:', token.substring(0, 20) + '...');
        return token;
    } catch (err) {
        console.warn('⚠️ Push token registration failed:', err);
        return null;
    }
}

/**
 * Update the location_id associated with this device's push token
 */
export async function updatePushTokenLocation(locationId: string): Promise<void> {
    try {
        const deviceId = await getDeviceId();
        await supabase
            .from('push_tokens')
            .update({ location_id: locationId, updated_at: new Date().toISOString() })
            .eq('device_id', deviceId);
    } catch (err) {
        console.warn('⚠️ Push token location update failed:', err);
    }
}

/**
 * Get the saved push token
 */
export async function getSavedPushToken(): Promise<string | null> {
    return await AsyncStorage.getItem(PUSH_TOKEN_KEY);
}

/**
 * Send a push notification to all subscribers of a mosque (admin action)
 * Uses the send-push edge function
 */
export async function sendPushToMosque(
    locationId: string,
    title: string,
    body: string,
    adminPassword: string
): Promise<{ success: boolean; sent: number; error?: string }> {
    try {
        const res = await fetch('https://lhufqnokmdqkvzcxqwkl.supabase.co/functions/v1/send-push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                location_id: locationId,
                title,
                body,
                admin_password: adminPassword,
            }),
        });

        const data = await res.json();
        if (!res.ok) {
            return { success: false, sent: 0, error: data.error || 'Failed to send' };
        }
        return { success: true, sent: data.sent || 0 };
    } catch (err: any) {
        return { success: false, sent: 0, error: err.message };
    }
}
