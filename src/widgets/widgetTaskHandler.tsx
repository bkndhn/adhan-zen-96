import React from 'react';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { NextPrayerWidget } from './NextPrayerWidget';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function widgetTaskHandler() {
    try {
        // Read the latest state written by the app
        const selectedMosqueName = await AsyncStorage.getItem('selectedMosqueName') || 'No Mosque Selected';
        const nextPrayerDataStr = await AsyncStorage.getItem('widgetNextPrayer');
        const isRamadanStr = await AsyncStorage.getItem('widgetIsRamadan');

        let prayerName = 'Unknown';
        let prayerTime = '--:--';
        let isRamadan = isRamadanStr === 'true';

        if (nextPrayerDataStr) {
            const data = JSON.parse(nextPrayerDataStr);
            prayerName = data.name || 'Unknown';
            prayerTime = data.time || '--:--';
        }

        // Pass the payload to the widget component
        await requestWidgetUpdate({
            widgetName: 'NextPrayer',
            renderWidget: () => <NextPrayerWidget
            mosqueName={ selectedMosqueName }
            prayerName = { prayerName }
            prayerTime = { prayerTime }
            isRamadan = { isRamadan }
            />,
            widgetNotFound: () => {
                // Widget wasn't added by the user
            }
    });
} catch (error) {
    console.error('Widget update error:', error);
}
}
