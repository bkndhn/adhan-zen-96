import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'] as const;
const STORAGE_KEY = 'qaza_data';

interface QazaData {
    [dateKey: string]: string[]; // array of performed prayer keys
}

export const QazaScreen = () => {
    const { t } = useLanguage();
    const { colors, isDark } = useTheme();
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [qazaData, setQazaData] = useState<QazaData>({});
    const [totalMissed, setTotalMissed] = useState(0);

    useEffect(() => {
        AsyncStorage.getItem(STORAGE_KEY).then((data) => {
            if (data) setQazaData(JSON.parse(data));
        });
    }, []);

    useEffect(() => {
        // Calculate total missed
        const today = new Date();
        let missed = 0;
        // Count last 30 days
        for (let i = 0; i < 30; i++) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            const performed = qazaData[key] || [];
            missed += PRAYERS.length - performed.length;
        }
        setTotalMissed(Math.max(0, missed));
    }, [qazaData]);

    const dateKey = selectedDate.toISOString().split('T')[0];
    const performedPrayers = qazaData[dateKey] || [];

    const togglePrayer = async (prayer: string) => {
        const newData = { ...qazaData };
        const current = newData[dateKey] || [];

        if (current.includes(prayer)) {
            newData[dateKey] = current.filter(p => p !== prayer);
        } else {
            newData[dateKey] = [...current, prayer];
        }

        setQazaData(newData);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
    };

    const goDate = (offset: number) => {
        const d = new Date(selectedDate);
        d.setDate(d.getDate() + offset);
        // Don't allow future dates
        if (d > new Date()) return;
        setSelectedDate(d);
    };

    const isToday = selectedDate.toDateString() === new Date().toDateString();
    const dateDisplay = isToday ? t('today') : selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>📿 {t('tracker')}</Text>
                <View style={[styles.missedCard, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.15)' }]}>
                    <Text style={[styles.missedLabel, { color: colors.headerSubtext }]}>{t('totalMissed')} (30 days)</Text>
                    <Text style={[styles.missedCount, { color: colors.headerText }]}>{totalMissed}</Text>
                    <Text style={[styles.missedSub, { color: colors.headerSubtext }]}>{t('prayers')}</Text>
                </View>
            </View>

            {/* Date selector */}
            <View style={styles.dateSelector}>
                <TouchableOpacity onPress={() => goDate(-1)} style={[styles.dateArrow, { backgroundColor: colors.primaryMuted }]}>
                    <Text style={[styles.dateArrowText, { color: colors.primary }]}>◀</Text>
                </TouchableOpacity>
                <Text style={[styles.dateText, { color: colors.text }]}>{dateDisplay}</Text>
                <TouchableOpacity onPress={() => goDate(1)} style={[styles.dateArrow, { backgroundColor: colors.primaryMuted }, isToday && { opacity: 0.3 }]} disabled={isToday}>
                    <Text style={[styles.dateArrowText, { color: colors.primary }]}>▶</Text>
                </TouchableOpacity>
            </View>

            {/* Prayer checklist */}
            <ScrollView style={styles.list}>
                <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{t('markPerformedPrayers')}</Text>

                {PRAYERS.map((prayer) => {
                    const isPerformed = performedPrayers.includes(prayer);
                    return (
                        <TouchableOpacity
                            key={prayer}
                            style={[styles.prayerItem, { backgroundColor: colors.surface }, isPerformed && { backgroundColor: colors.primarySurface, borderWidth: 1, borderColor: colors.primary }]}
                            onPress={() => togglePrayer(prayer)}
                        >
                            <View style={[styles.checkbox, { borderColor: colors.border }, isPerformed && styles.checkedBox]}>
                                {isPerformed && <Text style={styles.checkmark}>✓</Text>}
                            </View>
                            <Text style={[styles.prayerName, { color: colors.text }, isPerformed && { color: colors.primary }]}>
                                {t(prayer)}
                            </Text>
                            <Text style={[styles.statusText, isPerformed ? { color: colors.primary } : { color: colors.danger }]}>
                                {isPerformed ? '✅' : `❌ ${t('missedQaza')}`}
                            </Text>
                        </TouchableOpacity>
                    );
                })}

                <View style={{ height: 120 }} />
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 },
    headerTitle: { fontSize: 24, fontWeight: '700', marginBottom: 16 },
    missedCard: { borderRadius: 16, padding: 16, alignItems: 'center' },
    missedLabel: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
    missedCount: { fontSize: 48, fontWeight: '800', marginVertical: 4 },
    missedSub: { fontSize: 14 },
    dateSelector: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 16, gap: 20 },
    dateArrow: { padding: 12, borderRadius: 10 },
    dateArrowText: { fontSize: 18 },
    dateText: { fontSize: 18, fontWeight: '600' },
    list: { flex: 1, paddingHorizontal: 16 },
    sectionTitle: { fontSize: 14, marginBottom: 12 },
    prayerItem: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 16, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    checkbox: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    checkedBox: { backgroundColor: '#059669', borderColor: '#059669' },
    checkmark: { color: '#fff', fontWeight: '700', fontSize: 16 },
    prayerName: { flex: 1, fontSize: 17, fontWeight: '600' },
    statusText: { fontSize: 13 },
});
