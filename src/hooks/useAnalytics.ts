/**
 * Analytics hook — tracks anonymous app usage events
 * Fire-and-forget: never blocks UI
 */

import { useCallback, useRef, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';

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

export function useAnalytics() {
    const deviceIdRef = useRef<string | null>(null);

    useEffect(() => {
        getDeviceId().then(id => { deviceIdRef.current = id; });
    }, []);

    const trackEvent = useCallback(async (
        eventType: string,
        locationId?: string | null,
        metadata?: Record<string, any>
    ) => {
        try {
            const deviceId = deviceIdRef.current || await getDeviceId();
            await supabase.from('analytics_events').insert({
                event_type: eventType,
                location_id: locationId || null,
                device_id: deviceId,
                metadata: metadata || {},
            });
        } catch {
            // Fire-and-forget — never crash the app
        }
    }, []);

    return { trackEvent };
}

/**
 * Fetch analytics data for a specific mosque (admin view)
 */
export async function fetchAnalyticsForLocation(
    locationId: string,
    daysBack: number = 30
): Promise<AnalyticsSummary> {
    const since = new Date();
    since.setDate(since.getDate() - daysBack);

    try {
        const { data, error } = await supabase
            .from('analytics_events')
            .select('*')
            .eq('location_id', locationId)
            .gte('created_at', since.toISOString())
            .order('created_at', { ascending: false });

        if (error || !data) {
            return getEmptyAnalytics();
        }

        // Compute stats
        const uniqueDevices = new Set(data.map(e => e.device_id)).size;
        const eventCounts: Record<string, number> = {};
        const dailyActive: Record<string, Set<string>> = {};

        for (const event of data) {
            eventCounts[event.event_type] = (eventCounts[event.event_type] || 0) + 1;
            const day = event.created_at.split('T')[0];
            if (!dailyActive[day]) dailyActive[day] = new Set();
            dailyActive[day].add(event.device_id);
        }

        const dailyActiveUsers = Object.entries(dailyActive)
            .map(([date, devices]) => ({ date, count: devices.size }))
            .sort((a, b) => a.date.localeCompare(b.date));

        return {
            totalEvents: data.length,
            uniqueUsers: uniqueDevices,
            eventCounts,
            dailyActiveUsers,
            topEvents: Object.entries(eventCounts)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 5)
                .map(([type, count]) => ({ type, count })),
        };
    } catch {
        return getEmptyAnalytics();
    }
}

export interface AnalyticsSummary {
    totalEvents: number;
    uniqueUsers: number;
    eventCounts: Record<string, number>;
    dailyActiveUsers: { date: string; count: number }[];
    topEvents: { type: string; count: number }[];
}

function getEmptyAnalytics(): AnalyticsSummary {
    return {
        totalEvents: 0,
        uniqueUsers: 0,
        eventCounts: {},
        dailyActiveUsers: [],
        topEvents: [],
    };
}
