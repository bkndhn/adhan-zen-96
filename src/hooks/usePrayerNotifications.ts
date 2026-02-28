import { useEffect, useRef } from 'react';
import { schedulePrayerNotifications, isNotificationsEnabled } from '../native/notifications';

interface Prayer {
    name: string;
    adhan: string;
    iqamah: string;
    type: string;
}

/**
 * Hook that schedules prayer notifications whenever prayer times change.
 * Should be used in the main HomeScreen or App component.
 */
export const usePrayerNotifications = (prayers: Prayer[]) => {
    const lastScheduledRef = useRef<string>('');

    useEffect(() => {
        if (!prayers || prayers.length === 0) return;

        // Create a fingerprint to avoid re-scheduling for the same data
        const fingerprint = prayers.map(p => `${p.name}:${p.adhan}`).join('|');
        if (fingerprint === lastScheduledRef.current) return;

        const schedule = async () => {
            const enabled = await isNotificationsEnabled();
            if (!enabled) return;

            const count = await schedulePrayerNotifications(prayers);
            if (count > 0) {
                lastScheduledRef.current = fingerprint;
                console.log(`📱 Scheduled ${count} prayer notifications`);
            }
        };

        schedule();
    }, [prayers]);
};
