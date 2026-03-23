import React from 'react';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { NextPrayerWidget } from './NextPrayerWidget';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function widgetTaskHandler() {
    try {
        // Read the comprehensive widget data written by the app
        const selectedMosqueName = await AsyncStorage.getItem('selectedMosqueName') || 'No Mosque Selected';
        const widgetDataStr = await AsyncStorage.getItem('widgetAllPrayerData');
        const isRamadanStr = await AsyncStorage.getItem('widgetIsRamadan');
        const isRamadan = isRamadanStr === 'true';

        // Default data
        let prayers: Array<{ name: string; azaan: string; iqamath: string }> = [];
        let jummah: { name: string; azaan: string; iqamath: string } | null = null;
        let sunRise = '--:--';
        let sunSet = '--:--';
        let saharEnd: string | null = null;
        let iftaar: string | null = null;
        let updatedAt = '';

        if (widgetDataStr) {
            try {
                const data = JSON.parse(widgetDataStr);
                prayers = data.prayers || [];
                jummah = data.jummah || null;
                sunRise = data.sunRise || '--:--';
                sunSet = data.sunSet || '--:--';
                saharEnd = data.saharEnd || null;
                iftaar = data.iftaar || null;
                updatedAt = data.updatedAt || '';
            } catch (e) {
                console.error('Failed to parse widget data:', e);
            }
        }

        // Pass the payload to the widget component
        await requestWidgetUpdate({
            widgetName: 'NextPrayer',
            renderWidget: () => <NextPrayerWidget
                mosqueName={selectedMosqueName}
                prayers={prayers}
                jummah={jummah}
                sunRise={sunRise}
                sunSet={sunSet}
                saharEnd={saharEnd}
                iftaar={iftaar}
                isRamadan={isRamadan}
                updatedAt={updatedAt}
            />,
            widgetNotFound: () => {
                // Widget wasn't added by the user
            }
        });
    } catch (error) {
        console.error('Widget update error:', error);
    }
}
