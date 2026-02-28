import React, { useState, useMemo } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    Dimensions, ActivityIndicator
} from 'react-native';
import { usePrayerTracker } from '../hooks/usePrayerTracker';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 80) / 7);

const PRAYER_META = [
    { key: 'fajr', name: 'Fajr', emoji: '🌅' },
    { key: 'dhuhr', name: 'Zuhr', emoji: '☀️' },
    { key: 'asr', name: 'Asr', emoji: '🌤️' },
    { key: 'maghrib', name: 'Maghrib', emoji: '🌇' },
    { key: 'isha', name: 'Isha', emoji: '🌙' },
] as const;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function getCompletionColor(count: number, isDark: boolean): string {
    if (count === 0) return isDark ? '#1e293b' : '#f3f4f6';
    if (count <= 2) return isDark ? '#065f46' : '#d1fae5';
    if (count <= 4) return isDark ? '#047857' : '#6ee7b7';
    return isDark ? '#059669' : '#059669';
}

export const PrayerTrackerScreen = () => {
    const { colors, isDark } = useTheme();
    const { t } = useLanguage();
    const {
        loading, markPrayed, getDayRecord, getDayCompletion,
        getStreak, getMonthStats, todayKey, PRAYERS
    } = usePrayerTracker();

    const [viewMonth, setViewMonth] = useState(new Date().getMonth());
    const [viewYear, setViewYear] = useState(new Date().getFullYear());
    const [selectedDate, setSelectedDate] = useState<string>(todayKey);

    const streak = getStreak();
    const todayRecord = getDayRecord(todayKey);
    const todayCount = getDayCompletion(todayKey);
    const monthStats = useMemo(() => getMonthStats(viewYear, viewMonth), [viewYear, viewMonth, getMonthStats]);

    const selectedRecord = getDayRecord(selectedDate);
    const selectedCount = getDayCompletion(selectedDate);

    const navigateMonth = (dir: number) => {
        let m = viewMonth + dir;
        let y = viewYear;
        if (m < 0) { m = 11; y--; }
        if (m > 11) { m = 0; y++; }
        setViewMonth(m);
        setViewYear(y);
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    // Build calendar grid
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const calendarCells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i++) calendarCells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(viewYear, viewMonth, d);
        calendarCells.push(dt.toISOString().split('T')[0]);
    }

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>📊 Prayer Tracker</Text>
            </View>

            {/* Streak Card */}
            <View style={[styles.streakCard, { backgroundColor: colors.surface }]}>
                <View style={styles.streakRow}>
                    <View style={styles.streakItem}>
                        <Text style={styles.streakEmoji}>🔥</Text>
                        <Text style={[styles.streakNumber, { color: colors.text }]}>{streak}</Text>
                        <Text style={[styles.streakLabel, { color: colors.textSecondary }]}>Day Streak</Text>
                    </View>
                    <View style={styles.streakDivider} />
                    <View style={styles.streakItem}>
                        <Text style={styles.streakEmoji}>📿</Text>
                        <Text style={[styles.streakNumber, { color: colors.text }]}>{todayCount}/5</Text>
                        <Text style={[styles.streakLabel, { color: colors.textSecondary }]}>Today</Text>
                    </View>
                    <View style={styles.streakDivider} />
                    <View style={styles.streakItem}>
                        <Text style={styles.streakEmoji}>📈</Text>
                        <Text style={[styles.streakNumber, { color: colors.text }]}>{monthStats.percentage}%</Text>
                        <Text style={[styles.streakLabel, { color: colors.textSecondary }]}>This Month</Text>
                    </View>
                </View>
            </View>

            {/* Today's Prayers */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Today's Prayers</Text>
                <View style={styles.prayerGrid}>
                    {PRAYER_META.map(prayer => {
                        const prayed = todayRecord[prayer.key];
                        return (
                            <TouchableOpacity
                                key={prayer.key}
                                style={[
                                    styles.prayerChip,
                                    prayed ? styles.prayerChipActive : { borderColor: colors.border },
                                ]}
                                onPress={() => markPrayed(todayKey, prayer.key as any, !prayed)}
                            >
                                <Text style={styles.prayerChipEmoji}>{prayer.emoji}</Text>
                                <Text style={[
                                    styles.prayerChipText,
                                    prayed ? styles.prayerChipTextActive : { color: colors.text }
                                ]}>
                                    {prayer.name}
                                </Text>
                                {prayed && <Text style={styles.checkmark}>✓</Text>}
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {/* Calendar */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                {/* Month Navigator */}
                <View style={styles.monthNav}>
                    <TouchableOpacity onPress={() => navigateMonth(-1)}>
                        <Text style={[styles.monthNavBtn, { color: colors.primary }]}>◀</Text>
                    </TouchableOpacity>
                    <Text style={[styles.monthTitle, { color: colors.text }]}>{MONTHS[viewMonth]} {viewYear}</Text>
                    <TouchableOpacity onPress={() => navigateMonth(1)}>
                        <Text style={[styles.monthNavBtn, { color: colors.primary }]}>▶</Text>
                    </TouchableOpacity>
                </View>

                {/* Day Headers */}
                <View style={styles.calendarRow}>
                    {DAYS.map(d => (
                        <View key={d} style={styles.calendarCell}>
                            <Text style={[styles.dayHeader, { color: colors.textMuted }]}>{d}</Text>
                        </View>
                    ))}
                </View>

                {/* Calendar Grid */}
                <View style={styles.calendarGrid}>
                    {calendarCells.map((dateKey, idx) => {
                        if (!dateKey) {
                            return <View key={`empty-${idx}`} style={styles.calendarCell} />;
                        }
                        const count = getDayCompletion(dateKey);
                        const isToday = dateKey === todayKey;
                        const isSelected = dateKey === selectedDate;
                        const dayNum = parseInt(dateKey.split('-')[2]);

                        return (
                            <TouchableOpacity
                                key={dateKey}
                                style={[
                                    styles.calendarCell,
                                    { backgroundColor: getCompletionColor(count, isDark) },
                                    isToday && styles.todayCell,
                                    isSelected && styles.selectedCell,
                                ]}
                                onPress={() => setSelectedDate(dateKey)}
                            >
                                <Text style={[
                                    styles.calendarDayText,
                                    { color: count >= 3 ? '#fff' : colors.text },
                                    isToday && { fontWeight: '900' },
                                ]}>{dayNum}</Text>
                                {count === 5 && <Text style={styles.perfectDot}>★</Text>}
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Legend */}
                <View style={styles.legendRow}>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: isDark ? '#1e293b' : '#f3f4f6' }]} />
                        <Text style={[styles.legendText, { color: colors.textMuted }]}>0</Text>
                    </View>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: isDark ? '#065f46' : '#d1fae5' }]} />
                        <Text style={[styles.legendText, { color: colors.textMuted }]}>1-2</Text>
                    </View>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: isDark ? '#047857' : '#6ee7b7' }]} />
                        <Text style={[styles.legendText, { color: colors.textMuted }]}>3-4</Text>
                    </View>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#059669' }]} />
                        <Text style={[styles.legendText, { color: colors.textMuted }]}>5/5</Text>
                    </View>
                </View>
            </View>

            {/* Selected Day Detail */}
            {selectedDate !== todayKey && (
                <View style={[styles.section, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                        {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' })}
                    </Text>
                    <Text style={[styles.selectedSubtitle, { color: colors.textSecondary }]}>{selectedCount}/5 prayers completed</Text>
                    <View style={styles.prayerGrid}>
                        {PRAYER_META.map(prayer => {
                            const prayed = selectedRecord[prayer.key];
                            return (
                                <TouchableOpacity
                                    key={prayer.key}
                                    style={[
                                        styles.prayerChip,
                                        prayed ? styles.prayerChipActive : { borderColor: colors.border },
                                    ]}
                                    onPress={() => markPrayed(selectedDate, prayer.key as any, !prayed)}
                                >
                                    <Text style={styles.prayerChipEmoji}>{prayer.emoji}</Text>
                                    <Text style={[
                                        styles.prayerChipText,
                                        prayed ? styles.prayerChipTextActive : { color: colors.text }
                                    ]}>{prayer.name}</Text>
                                    {prayed && <Text style={styles.checkmark}>✓</Text>}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            )}

            {/* Monthly Stats */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Monthly Progress</Text>
                <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${monthStats.percentage}%` }]} />
                </View>
                <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                    {monthStats.totalPrayed} / {monthStats.totalPossible} prayers ({monthStats.percentage}%)
                </Text>
            </View>

            <View style={{ height: 120 }} />
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 16 },
    headerTitle: { fontSize: 24, fontWeight: '800', letterSpacing: 0.3 },

    streakCard: { marginHorizontal: 16, marginTop: 14, borderRadius: 18, padding: 20, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    streakRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
    streakItem: { alignItems: 'center' },
    streakEmoji: { fontSize: 28, marginBottom: 4 },
    streakNumber: { fontSize: 28, fontWeight: '900' },
    streakLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },
    streakDivider: { width: 1, height: 50, backgroundColor: '#e5e7eb' },

    section: { marginHorizontal: 16, marginTop: 14, borderRadius: 18, padding: 16, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },

    prayerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    prayerChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, backgroundColor: 'transparent' },
    prayerChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
    prayerChipEmoji: { fontSize: 16 },
    prayerChipText: { fontSize: 14, fontWeight: '600' },
    prayerChipTextActive: { color: '#fff', fontWeight: '700' },
    checkmark: { fontSize: 16, color: '#fff', fontWeight: '900', marginLeft: 2 },

    monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    monthNavBtn: { fontSize: 20, fontWeight: '700', paddingHorizontal: 12 },
    monthTitle: { fontSize: 18, fontWeight: '800' },

    calendarRow: { flexDirection: 'row', justifyContent: 'space-around' },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    calendarCell: {
        width: CELL_SIZE, height: CELL_SIZE,
        justifyContent: 'center', alignItems: 'center',
        borderRadius: 8, margin: 1,
    },
    dayHeader: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
    calendarDayText: { fontSize: 13, fontWeight: '600' },
    todayCell: { borderWidth: 2, borderColor: '#059669' },
    selectedCell: { borderWidth: 2, borderColor: '#f59e0b' },
    perfectDot: { fontSize: 8, color: '#fbbf24', position: 'absolute', bottom: 2 },

    legendRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 12 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    legendDot: { width: 12, height: 12, borderRadius: 3 },
    legendText: { fontSize: 11, fontWeight: '500' },

    selectedSubtitle: { fontSize: 13, marginBottom: 12, marginTop: -4 },

    progressBarBg: { height: 10, backgroundColor: '#e5e7eb', borderRadius: 5, marginTop: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', backgroundColor: '#059669', borderRadius: 5 },
    progressText: { fontSize: 13, marginTop: 8, textAlign: 'center', fontWeight: '600' },
});
