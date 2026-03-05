import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Dimensions
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { fetchAnalyticsForLocation, AnalyticsSummary } from '../hooks/useAnalytics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const EVENT_LABELS: Record<string, string> = {
    app_open: '📱 App Opens',
    prayer_viewed: '🕌 Prayer Views',
    notification_tapped: '🔔 Notification Taps',
    mosque_selected: '📍 Mosque Selections',
    mosque_details_viewed: '👁️ Detail Views',
};

interface Props {
    locationId: string;
    mosqueName: string;
    onBack: () => void;
}

export const AnalyticsDashboardScreen = ({ locationId, mosqueName, onBack }: Props) => {
    const { colors, isDark } = useTheme();
    const [data, setData] = useState<AnalyticsSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [daysBack, setDaysBack] = useState(30);

    useEffect(() => {
        setLoading(true);
        fetchAnalyticsForLocation(locationId, daysBack)
            .then(setData)
            .finally(() => setLoading(false));
    }, [locationId, daysBack]);

    const maxDaily = data ? Math.max(...data.dailyActiveUsers.map(d => d.count), 1) : 1;
    const barWidth = data?.dailyActiveUsers.length
        ? Math.max(4, Math.min(16, (SCREEN_WIDTH - 80) / data.dailyActiveUsers.length))
        : 8;

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={styles.backText}>← Back</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>📊 Analytics</Text>
                <Text style={[styles.headerSubtitle, { color: colors.headerSubtext }]} numberOfLines={1}>{mosqueName}</Text>
            </View>

            {/* Time Filter */}
            <View style={styles.filterRow}>
                {[7, 30, 90].map(d => (
                    <TouchableOpacity
                        key={d}
                        style={[styles.filterBtn, daysBack === d && styles.filterBtnActive]}
                        onPress={() => setDaysBack(d)}
                    >
                        <Text style={[styles.filterBtnText, daysBack === d && styles.filterBtnTextActive]}>
                            {d === 90 ? '3 Months' : `${d} Days`}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {loading ? (
                <View style={{ paddingVertical: 60, alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={{ marginTop: 12, color: colors.textMuted }}>Loading analytics...</Text>
                </View>
            ) : data ? (
                <>
                    {/* Summary Cards */}
                    <View style={styles.summaryRow}>
                        <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
                            <Text style={styles.summaryEmoji}>👥</Text>
                            <Text style={[styles.summaryNumber, { color: colors.text }]}>{data.uniqueUsers}</Text>
                            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Unique Users</Text>
                        </View>
                        <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
                            <Text style={styles.summaryEmoji}>📊</Text>
                            <Text style={[styles.summaryNumber, { color: colors.text }]}>{data.totalEvents}</Text>
                            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Total Events</Text>
                        </View>
                    </View>

                    {/* Daily Active Users Chart */}
                    <View style={[styles.section, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>📈 Daily Active Users</Text>
                        {data.dailyActiveUsers.length === 0 ? (
                            <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                                No data for this period
                            </Text>
                        ) : (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <View style={[styles.chartContainer, { height: 140 }]}>
                                    {data.dailyActiveUsers.map((d, i) => (
                                        <View key={i} style={{ alignItems: 'center', width: barWidth + 2 }}>
                                            <View style={{
                                                width: barWidth,
                                                height: Math.max(4, (d.count / maxDaily) * 100),
                                                backgroundColor: '#059669',
                                                borderRadius: 3,
                                                marginTop: 'auto',
                                            }} />
                                        </View>
                                    ))}
                                </View>
                            </ScrollView>
                        )}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                            <Text style={{ fontSize: 10, color: colors.textMuted }}>
                                {data.dailyActiveUsers[0]?.date?.split('-').slice(1).join('/') || ''}
                            </Text>
                            <Text style={{ fontSize: 10, color: colors.textMuted }}>
                                {data.dailyActiveUsers[data.dailyActiveUsers.length - 1]?.date?.split('-').slice(1).join('/') || ''}
                            </Text>
                        </View>
                    </View>

                    {/* Top Events */}
                    <View style={[styles.section, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>🏆 Top Events</Text>
                        {data.topEvents.length === 0 ? (
                            <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                                No events recorded yet
                            </Text>
                        ) : (
                            data.topEvents.map((event, i) => (
                                <View key={event.type} style={styles.eventRow}>
                                    <Text style={[styles.eventLabel, { color: colors.text }]}>
                                        {EVENT_LABELS[event.type] || event.type}
                                    </Text>
                                    <View style={[styles.eventBarBg, { backgroundColor: isDark ? '#1e293b' : '#f3f4f6' }]}>
                                        <View style={[
                                            styles.eventBarFill,
                                            { width: `${(event.count / (data.topEvents[0]?.count || 1)) * 100}%` }
                                        ]} />
                                    </View>
                                    <Text style={[styles.eventCount, { color: colors.primary }]}>{event.count}</Text>
                                </View>
                            ))
                        )}
                    </View>
                </>
            ) : (
                <View style={{ paddingVertical: 60, alignItems: 'center' }}>
                    <Text style={{ fontSize: 40, marginBottom: 12 }}>📭</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 16 }}>No analytics data available</Text>
                </View>
            )}

            <View style={{ height: 80 }} />
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 16 },
    headerTitle: { fontSize: 22, fontWeight: '800', letterSpacing: 0.3 },
    headerSubtitle: { fontSize: 13, marginTop: 4, opacity: 0.85 },
    backBtn: { marginBottom: 8 },
    backText: { color: '#fff', fontSize: 15, fontWeight: '600' },

    filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
    filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5, borderColor: '#d1d5db' },
    filterBtnActive: { backgroundColor: '#059669', borderColor: '#059669' },
    filterBtnText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
    filterBtnTextActive: { color: '#fff' },

    summaryRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
    summaryCard: { flex: 1, borderRadius: 16, padding: 16, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    summaryEmoji: { fontSize: 28, marginBottom: 4 },
    summaryNumber: { fontSize: 28, fontWeight: '900' },
    summaryLabel: { fontSize: 12, fontWeight: '600', marginTop: 2 },

    section: { marginHorizontal: 16, marginTop: 14, borderRadius: 18, padding: 16, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },

    chartContainer: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, paddingHorizontal: 4 },

    eventRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    eventLabel: { width: 120, fontSize: 13, fontWeight: '600' },
    eventBarBg: { flex: 1, height: 16, borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 },
    eventBarFill: { height: '100%', backgroundColor: '#059669', borderRadius: 4 },
    eventCount: { width: 40, textAlign: 'right', fontSize: 14, fontWeight: '800' },
});
