import AsyncStorage from '@react-native-async-storage/async-storage';
import { manualSync } from './backgroundSync';
import { schedulePrayerNotifications } from './notifications';
import { formatTime12h } from '../utils/formatTime';

/**
 * Native Android triggers this Headless JS task exactly every 24 hours
 * if the app hasn't been opened. We try standard sync, and if it fails,
 * we use the adhan calculator to keep alarms fresh forever.
 */
const dailySyncTask = async () => {
    console.log('🤖 Headless JS: DailySyncTask started natively');

    try {
        const notificationsEnabled = await AsyncStorage.getItem('notificationsEnabled');
        if (notificationsEnabled !== 'true') {
            console.log('🤖 Headless JS: Notifications disabled, aborting');
            return;
        }

        const locationId = await AsyncStorage.getItem('selectedLocationId');
        const mosqueName = await AsyncStorage.getItem('selectedMosqueName');
        if (!locationId || !mosqueName) return;

        // Attempt normal background sync (pulls from Supabase or Offline Cache)
        // If it succeeds, it automatically schedules notifications inside manualSync!
        const success = await manualSync();

        if (success) {
            console.log(`🤖 Headless JS: Normal sync succeeded, prayers scheduled internal to manualSync.`);
            return;
        }

        console.log('🤖 Headless JS: Normal sync failed (empty cache), dropping to Adhan Calculator Fallback');
        
        // ------------------ OFFLINE ADHAN FALLBACK ------------------ //
        // 1. Get raw lat/lon
        const latStr = await AsyncStorage.getItem('userLat');
        const lonStr = await AsyncStorage.getItem('userLon');
        if (!latStr || !lonStr) {
            console.warn('🤖 Headless JS: No GPS coordinates saved, cannot calculate adhan offline.');
            return;
        }

        const lat = parseFloat(latStr);
        const lon = parseFloat(lonStr);

        // 2. Use adhan npm package to calculate today's prayers
        const adhan = require('adhan');
        const coordinates = new adhan.Coordinates(lat, lon);
        
        // Using Muslim World League or a sane default calculation method
        const params = adhan.CalculationMethod.MuslimWorldLeague();
        const date = new Date();
        const prayerTimes = new adhan.PrayerTimes(coordinates, date, params);

        // Helper to format adhan Date object to HH:mm string (24-hour)
        const formatHHMM = (d: Date | null) => {
            if (!d) return '';
            const h = d.getHours().toString().padStart(2, '0');
            const m = d.getMinutes().toString().padStart(2, '0');
            return `${h}:${m}`;
        };

        const calculatedPrayers = [
            { name: 'Fajr', type: 'fajr', adhan: formatHHMM(prayerTimes.fajr), iqamah: '' },
            { name: 'Zuhr', type: 'dhuhr', adhan: formatHHMM(prayerTimes.dhuhr), iqamah: '' },
            { name: 'Asr', type: 'asr', adhan: formatHHMM(prayerTimes.asr), iqamah: '' },
            { name: 'Maghrib', type: 'maghrib', adhan: formatHHMM(prayerTimes.maghrib), iqamah: '' },
            { name: 'Isha', type: 'isha', adhan: formatHHMM(prayerTimes.isha), iqamah: '' }
        ].filter(p => p.adhan !== '');

        // 3. We cannot know Mosque's custom Iqamah offsets, so we schedule empty Iqamah (or calculate default 15 mins?)
        // Let's just fall back to Adhan-only notifications for pure offline survival mode
        await schedulePrayerNotifications(calculatedPrayers, mosqueName);

        console.log(`🤖 Headless JS: Adhan calculator scheduled ${calculatedPrayers.length} prayers offline successfully.`);

    } catch (e) {
        console.error('🤖 Headless JS: Error running daily sync', e);
    }
};

export default dailySyncTask;
