import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

interface NextPrayerWidgetProps {
    prayerName: string;
    prayerTime: string;
    mosqueName: string;
    isRamadan: boolean;
}

export function NextPrayerWidget({
    prayerName = 'No Prayer Data',
    prayerTime = '--:--',
    mosqueName = 'Location Not Selected',
    isRamadan = false
}: NextPrayerWidgetProps) {
    return (
        <FlexWidget
            style={{
                height: 'match_parent',
                width: 'match_parent',
                backgroundColor: isRamadan ? '#fefce8' : '#e0f2fe',
                borderRadius: 16,
                padding: 16,
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
            }}
        >
            <TextWidget
                text={mosqueName}
                style={{ fontSize: 14, color: '#475569', marginBottom: 4, fontWeight: '600' }}
            />
            <TextWidget
                text={`Next: ${prayerName}`}
                style={{ fontSize: 20, color: '#0369a1', fontWeight: 'bold', marginBottom: 2 }}
            />
            <TextWidget
                text={prayerTime}
                style={{ fontSize: 28, color: '#0f172a', fontWeight: 'bold' }}
            />
            {isRamadan && (
                <TextWidget
                    text="Ramadan Kareem"
                    style={{ fontSize: 12, color: '#d97706', marginTop: 8, fontWeight: 'bold' }}
                />
            )}
        </FlexWidget>
    );
}
