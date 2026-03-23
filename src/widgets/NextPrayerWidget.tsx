import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

interface PrayerRow {
    name: string;
    azaan: string;
    iqamath: string;
}

interface NextPrayerWidgetProps {
    mosqueName: string;
    prayers: PrayerRow[];
    jummah: PrayerRow | null;
    sunRise: string;
    sunSet: string;
    saharEnd: string | null;
    iftaar: string | null;
    isRamadan: boolean;
    updatedAt: string;
}

function WidgetHeaderRow({ mosqueName }: { mosqueName: string }) {
    return (
        <FlexWidget
            style={{
                width: 'match_parent',
                paddingVertical: 6,
                paddingHorizontal: 10,
                backgroundColor: '#059669',
                borderTopLeftRadius: 14,
                borderTopRightRadius: 14,
                justifyContent: 'center',
                alignItems: 'center',
            }}
        >
            <TextWidget
                text={mosqueName}
                style={{ fontSize: 13, color: '#ffffff', fontWeight: 'bold' }}
                maxLines={1}
            />
        </FlexWidget>
    );
}

function TableHeaderRow() {
    return (
        <FlexWidget
            style={{
                width: 'match_parent',
                flexDirection: 'row',
                paddingVertical: 4,
                paddingHorizontal: 8,
                backgroundColor: '#f0fdf4',
            }}
        >
            <FlexWidget style={{ flex: 1.3 }}>
                <TextWidget
                    text="Salah"
                    style={{ fontSize: 10, color: '#6b7280', fontWeight: 'bold' }}
                />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, alignItems: 'center' }}>
                <TextWidget
                    text="Azaan"
                    style={{ fontSize: 10, color: '#6b7280', fontWeight: 'bold' }}
                />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, alignItems: 'center' }}>
                <TextWidget
                    text="Iqamath"
                    style={{ fontSize: 10, color: '#6b7280', fontWeight: 'bold' }}
                />
            </FlexWidget>
        </FlexWidget>
    );
}

function PrayerTableRow({ prayer, isLast }: { prayer: PrayerRow; isLast: boolean }) {
    return (
        <FlexWidget
            style={{
                width: 'match_parent',
                flexDirection: 'row',
                paddingVertical: 5,
                paddingHorizontal: 8,
                borderBottomWidth: isLast ? 0 : 1,
                borderBottomColor: '#e5e7eb' as any,
            }}
        >
            <FlexWidget style={{ flex: 1.3 }}>
                <TextWidget
                    text={prayer.name}
                    style={{ fontSize: 12, color: '#1f2937', fontWeight: 'bold' }}
                />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, alignItems: 'center' }}>
                <TextWidget
                    text={prayer.azaan}
                    style={{ fontSize: 12, color: '#374151' }}
                />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, alignItems: 'center' }}>
                <TextWidget
                    text={prayer.iqamath}
                    style={{ fontSize: 12, color: '#374151' }}
                />
            </FlexWidget>
        </FlexWidget>
    );
}

function JummahRow({ jummah }: { jummah: PrayerRow }) {
    return (
        <FlexWidget
            style={{
                width: 'match_parent',
                flexDirection: 'row',
                paddingVertical: 5,
                paddingHorizontal: 8,
                borderTopWidth: 1,
                borderTopColor: '#d1d5db',
                backgroundColor: '#ecfdf5',
            }}
        >
            <FlexWidget style={{ flex: 1.3 }}>
                <TextWidget
                    text={jummah.name}
                    style={{ fontSize: 12, color: '#059669', fontWeight: 'bold' }}
                />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, alignItems: 'center' }}>
                <TextWidget
                    text={jummah.azaan}
                    style={{ fontSize: 12, color: '#059669', fontWeight: 'bold' }}
                />
            </FlexWidget>
            <FlexWidget style={{ flex: 1, alignItems: 'center' }}>
                <TextWidget
                    text={jummah.iqamath}
                    style={{ fontSize: 12, color: '#059669', fontWeight: 'bold' }}
                />
            </FlexWidget>
        </FlexWidget>
    );
}

function FooterInfo({ label, value, color }: { label: string; value: string; color: string }) {
    return (
        <FlexWidget style={{ alignItems: 'center', marginHorizontal: 4 }}>
            <TextWidget
                text={label}
                style={{ fontSize: 8, color: '#6b7280', fontWeight: 'bold' }}
            />
            <TextWidget
                text={value}
                style={{ fontSize: 10, color: color as any, fontWeight: 'bold' }}
            />
        </FlexWidget>
    );
}

export function NextPrayerWidget({
    mosqueName = 'No Mosque Selected',
    prayers = [],
    jummah = null,
    sunRise = '--:--',
    sunSet = '--:--',
    saharEnd = null,
    iftaar = null,
    isRamadan = false,
    updatedAt = '',
}: NextPrayerWidgetProps) {
    return (
        <FlexWidget
            style={{
                height: 'match_parent',
                width: 'match_parent',
                backgroundColor: '#ffffff',
                borderRadius: 14,
                flexDirection: 'column',
                borderWidth: 1,
                borderColor: '#e5e7eb',
            }}
        >
            {/* Header: Mosque Name */}
            <WidgetHeaderRow mosqueName={mosqueName} />

            {/* Table Header */}
            <TableHeaderRow />

            {/* Prayer Rows */}
            {prayers.map((prayer, index) => (
                <PrayerTableRow
                    key={prayer.name}
                    prayer={prayer}
                    isLast={index === prayers.length - 1 && !jummah}
                />
            ))}

            {/* Jummah Row */}
            {jummah && <JummahRow jummah={jummah} />}

            {/* Footer: Sun Rise, Sun Set, Sahar, Iftaar */}
            <FlexWidget
                style={{
                    width: 'match_parent',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    paddingVertical: 4,
                    paddingHorizontal: 6,
                    borderTopWidth: 1,
                    borderTopColor: '#d1d5db' as any,
                }}
            >
                <FooterInfo label="SUN RISE" value={sunRise} color="#d97706" />
                <FooterInfo label="SUN SET" value={sunSet} color="#d97706" />
                {isRamadan && saharEnd && (
                    <FooterInfo label="Sahar" value={saharEnd} color="#059669" />
                )}
                {isRamadan && iftaar && (
                    <FooterInfo label="IFTAAR" value={iftaar} color="#059669" />
                )}
            </FlexWidget>

            {/* Updated At */}
            {updatedAt ? (
                <FlexWidget
                    style={{
                        width: 'match_parent',
                        alignItems: 'center',
                        paddingBottom: 3,
                    }}
                >
                    <TextWidget
                        text={`Updated: ${updatedAt}`}
                        style={{ fontSize: 8, color: '#9ca3af' }}
                    />
                </FlexWidget>
            ) : null}
        </FlexWidget>
    );
}
