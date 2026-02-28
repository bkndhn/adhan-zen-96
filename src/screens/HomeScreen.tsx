import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
    View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl,
    TouchableOpacity, Modal, FlatList, Animated, Dimensions, AppState
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useHijriDate } from '../hooks/useHijriDate';
import { useLocations } from '../hooks/useLocations';
import { useLanguage } from '../i18n/LanguageContext';
import { formatTime12h } from '../utils/formatTime';
import { useQuranVerse } from '../hooks/useQuranVerse';
import { showPersistentNotification, isNotificationsEnabled } from '../native/notifications';
import { registerBackgroundSync, manualSync } from '../native/backgroundSync';
import type { Prayer, ForbiddenTime } from '../types/prayer.types';

interface HomeScreenProps {
    selectedLocationId?: string;
    onLocationSelect?: (locationId: string) => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function getPrayerEmoji(type: string): string {
    const map: Record<string, string> = {
        fajr: '🌅', dhuhr: '☀️', asr: '🌤️', maghrib: '🌇', isha: '🌙',
        jummah: '🕌', tharaweeh: '🌟', tahajjud: '🌌',
        ishraq: '🌄', sahar_end: '🍽️', iftar: '🍽️',
    };
    return map[type] || '🕐';
}

export const HomeScreen = ({ selectedLocationId, onLocationSelect }: HomeScreenProps) => {
    const { data: hijriDate } = useHijriDate();
    const {
        prayerTimes, ramadanEntries, extraPrayers, nextPrayer, timeUntilNext,
        forbiddenTimes, isRamadan, isLoading, refetch
    } = usePrayerTimes(selectedLocationId, undefined, hijriDate?.monthNumber);
    const { t } = useLanguage();
    const { data: locations } = useLocations();
    const { verse: quranVerse } = useQuranVerse();
    const [refreshing, setRefreshing] = useState(false);
    const [showMosqueModal, setShowMosqueModal] = useState(false);
    const [mosqueName, setMosqueName] = useState<string>('');
    const [userLat, setUserLat] = useState<number | null>(null);
    const [userLon, setUserLon] = useState<number | null>(null);

    useEffect(() => {
        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                const loc = await Location.getCurrentPositionAsync({});
                setUserLat(loc.coords.latitude);
                setUserLon(loc.coords.longitude);
            }
        })();
    }, []);

    const calcDist = (lat2: number, lon2: number): number | null => {
        if (!userLat || !userLon) return null;
        const R = 6371;
        const dLat = (lat2 - userLat) * (Math.PI / 180);
        const dLon = (lon2 - userLon) * (Math.PI / 180);
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(userLat * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const sortedLocations = useMemo(() => {
        if (!locations) return [];
        const locs = userLat && userLon
            ? [...locations].sort((a, b) => (calcDist(a.latitude, a.longitude) || 9999) - (calcDist(b.latitude, b.longitude) || 9999))
            : locations;
        return locs.slice(0, 20);
    }, [locations, userLat, userLon]);

    useEffect(() => {
        AsyncStorage.getItem('selectedMosqueName').then(name => { if (name) setMosqueName(name); });
    }, []);

    useEffect(() => {
        if (selectedLocationId && locations) {
            const loc = locations.find(l => l.id === selectedLocationId);
            if (loc) { setMosqueName(loc.mosque_name); AsyncStorage.setItem('selectedMosqueName', loc.mosque_name); }
        }
    }, [selectedLocationId, locations]);

    const today = new Date();
    const dateString = today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    const onRefresh = useCallback(async () => {
        setRefreshing(true); await refetch(); setRefreshing(false);
    }, [refetch]);

    // Register background sync on mount + trigger manual sync
    useEffect(() => {
        registerBackgroundSync().catch(() => { });
        manualSync().catch(() => { });
    }, []);

    // Re-sync when app returns to foreground
    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                manualSync().catch(() => { });
            }
        });
        return () => sub.remove();
    }, []);

    // Persistent notification bar with countdown
    useEffect(() => {
        if (!nextPrayer || !mosqueName) return;
        const updateSticky = async () => {
            const enabled = await isNotificationsEnabled();
            if (!enabled) return;
            await showPersistentNotification(
                { name: nextPrayer.name, time: nextPrayer.adhan, label: 'Next Prayer', countdown: timeUntilNext || undefined },
                mosqueName
            );
        };
        updateSticky();
        const interval = setInterval(updateSticky, 60000); // Update every minute
        return () => clearInterval(interval);
    }, [nextPrayer, timeUntilNext, mosqueName]);

    const handleMosqueSelect = async (locationId: string, name: string) => {
        onLocationSelect?.(locationId); setMosqueName(name);
        await AsyncStorage.setItem('selectedLocationId', locationId);
        await AsyncStorage.setItem('selectedMosqueName', name);
        setShowMosqueModal(false);
    };

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <View style={styles.loadingCard}>
                    <ActivityIndicator size="large" color="#059669" />
                    <Text style={styles.loadingText}>Loading prayer times...</Text>
                </View>
            </View>
        );
    }

    const getTranslatedName = (prayer: Prayer) => {
        if (prayer.type === 'jummah') return t('jummah') || 'Jummah';
        if (prayer.type === 'sahar_end') return t('saharEnd') || 'Sahar End';
        if (prayer.type === 'iftar') return t('iftar') || 'Iftar';
        if (prayer.type === 'tharaweeh') return t('tharaweeh') || 'Tharaweeh';
        if (prayer.type === 'tahajjud') return t('tahajjud') || 'Tahajjud';
        if (prayer.type === 'ishraq') return t('ishraq') || 'Ishraq';
        return t(prayer.type) || prayer.name;
    };

    return (
        <View style={{ flex: 1, backgroundColor: '#f0fdf4' }}>
            <ScrollView
                style={styles.container}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#059669']} tintColor="#059669" />}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerTop}>
                        <View>
                            <Text style={styles.headerTitle}>☪ Adhan Zen</Text>
                            <Text style={styles.dateText}>{dateString} {hijriDate ? `• ${hijriDate.adjustedDate}` : ''}</Text>
                        </View>
                        {isRamadan && (
                            <View style={styles.ramadanBadge}>
                                <Text style={styles.ramadanBadgeText}>🌙 {t('ramadanMode')}</Text>
                            </View>
                        )}
                    </View>
                    {/* Mosque Selector */}
                    <TouchableOpacity style={styles.mosqueSelector} onPress={() => setShowMosqueModal(true)} activeOpacity={0.7}>
                        <Text style={styles.mosqueSelectorIcon}>📍</Text>
                        <Text style={styles.mosqueSelectorText} numberOfLines={1}>{mosqueName || 'Select Mosque / Mohalla'}</Text>
                        <Text style={styles.mosqueSelectorArrow}>▾</Text>
                    </TouchableOpacity>
                </View>

                {/* ── Compact Next Prayer Card (2 rows) ── */}
                {nextPrayer && (
                    <View style={styles.nextPrayerCard}>
                        <View style={styles.nextRow1}>
                            <Text style={styles.nextLabel} numberOfLines={1}>{t('nextPrayer')}</Text>
                            <Text style={styles.nextCountdown} numberOfLines={1}>⏱ {timeUntilNext} {t('left')}</Text>
                        </View>
                        <View style={styles.nextRow2}>
                            <Text style={styles.nextName} numberOfLines={1}>{getPrayerEmoji(nextPrayer.type)} {getTranslatedName(nextPrayer)}</Text>
                            <Text style={styles.nextTime}>{formatTime12h(nextPrayer.adhan)}</Text>
                        </View>
                    </View>
                )}

                {/* Quran Verse of the Day */}
                {quranVerse && (
                    <View style={styles.verseCard}>
                        <Text style={styles.verseArabic}>{quranVerse.arabic}</Text>
                        <Text style={styles.verseTranslation}>{quranVerse.translation}</Text>
                        <Text style={styles.verseRef}>— {quranVerse.reference}</Text>
                    </View>
                )}

                {/* ── Ramadan Card (Sahar End / Iftar / Tharaweeh) ── */}
                {isRamadan && ramadanEntries.length > 0 && (
                    <View style={styles.ramadanCard}>
                        <Text style={styles.ramadanCardTitle}>🌙 {t('ramadanMode')}</Text>
                        <View style={styles.ramadanRow}>
                            {ramadanEntries.map((entry) => (
                                <View key={entry.type} style={styles.ramadanItem}>
                                    <View style={styles.ramadanIconWrap}>
                                        <Text style={styles.ramadanIcon}>{getPrayerEmoji(entry.type)}</Text>
                                    </View>
                                    <Text style={styles.ramadanName}>{getTranslatedName(entry)}</Text>
                                    <Text style={styles.ramadanTime}>{formatTime12h(entry.adhan)}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ── 5 Daily Prayer Times (single header) ── */}
                <View style={styles.prayerListCard}>
                    <Text style={styles.sectionTitle}>{t('prayerTimes')}</Text>
                    {/* Single header row */}
                    <View style={styles.prayerHeaderRow}>
                        <Text style={[styles.headerCol, { flex: 1.3 }]}>{t('salah')}</Text>
                        <Text style={[styles.headerCol, { textAlign: 'center' }]}>{t('adhan')}</Text>
                        <Text style={[styles.headerCol, { textAlign: 'center' }]}>{t('iqamah')}</Text>
                    </View>
                    {prayerTimes.map((prayer, index) => {
                        const isNext = nextPrayer?.type === prayer.type;
                        return (
                            <View key={prayer.type} style={[styles.prayerRow, isNext && styles.nextPrayerRow]}>
                                <View style={styles.prayerNameCol}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <Text style={{ fontSize: 14 }}>{getPrayerEmoji(prayer.type)}</Text>
                                        <Text style={[styles.prayerName, isNext && styles.nextPrayerText]} numberOfLines={1}>
                                            {getTranslatedName(prayer)}
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.prayerTimeCol}>
                                    <Text style={[styles.prayerTime, isNext && styles.nextPrayerText]} numberOfLines={1}>
                                        {formatTime12h(prayer.adhan)}
                                    </Text>
                                </View>
                                <View style={styles.prayerTimeCol}>
                                    <Text style={[styles.prayerTime, isNext && styles.nextPrayerText]} numberOfLines={1}>
                                        {formatTime12h(prayer.iqamah)}
                                    </Text>
                                </View>
                            </View>
                        );
                    })}
                    {prayerTimes.length === 0 && (
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyEmoji}>🕌</Text>
                            <Text style={styles.emptyTitle}>No prayer times</Text>
                            <Text style={styles.emptyText}>Tap the mosque selector above to choose your mosque</Text>
                        </View>
                    )}
                </View>

                {/* ── Tahajjud & Ishraq Card ── */}
                {extraPrayers.length > 0 && (
                    <View style={styles.extraCard}>
                        <Text style={styles.extraTitle}>🌌 {t('specialPrayers')}</Text>
                        <View style={styles.extraRow}>
                            {extraPrayers.map((ep) => (
                                <View key={ep.type} style={styles.extraItem}>
                                    <View style={styles.extraIconWrap}>
                                        <Text style={{ fontSize: 20 }}>{getPrayerEmoji(ep.type)}</Text>
                                    </View>
                                    <Text style={styles.extraName}>{getTranslatedName(ep)}</Text>
                                    <Text style={styles.extraTime}>{formatTime12h(ep.adhan)}</Text>
                                    {ep.type === 'tahajjud' && ep.iqamah !== ep.adhan && (
                                        <Text style={styles.extraSub}>→ {formatTime12h(ep.iqamah)}</Text>
                                    )}
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ── Forbidden Times ── */}
                {forbiddenTimes.length > 0 && (
                    <View style={styles.forbiddenCard}>
                        <Text style={styles.sectionTitle}>{t('forbiddenTimes')}</Text>
                        <View style={styles.forbiddenRow}>
                            {forbiddenTimes.map((ft) => (
                                <View key={ft.type} style={styles.forbiddenItem}>
                                    <View style={styles.forbiddenIconWrap}>
                                        <Text style={styles.forbiddenIcon}>
                                            {ft.type === 'sunrise' ? '🌅' : ft.type === 'noon' ? '☀️' : '🌇'}
                                        </Text>
                                    </View>
                                    <Text style={styles.forbiddenName}>{t(ft.type === 'noon' ? 'midNoon' : ft.type)}</Text>
                                    <Text style={styles.forbiddenTime}>{formatTime12h(ft.time)}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>

            {/* Mosque Selector Modal */}
            <Modal visible={showMosqueModal} animationType="slide" transparent onRequestClose={() => setShowMosqueModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>🕌 Select Mosque</Text>
                            <TouchableOpacity onPress={() => setShowMosqueModal(false)}>
                                <Text style={styles.modalClose}>✕</Text>
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={sortedLocations}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => {
                                const dist = calcDist(item.latitude, item.longitude);
                                return (
                                    <TouchableOpacity
                                        style={[styles.mosqueItem, item.id === selectedLocationId && styles.mosqueItemActive]}
                                        onPress={() => handleMosqueSelect(item.id, item.mosque_name)}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.mosqueItemName, item.id === selectedLocationId && styles.mosqueItemNameActive]} numberOfLines={1}>
                                                {item.mosque_name}
                                            </Text>
                                            <Text style={styles.mosqueItemDistrict} numberOfLines={1}>{item.district}</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            {dist !== null && (
                                                <View style={{ backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                                                    <Text style={{ fontSize: 11, color: '#059669', fontWeight: '700' }}>{dist.toFixed(1)} km</Text>
                                                </View>
                                            )}
                                            {item.id === selectedLocationId && <Text style={styles.mosqueItemCheck}>✓</Text>}
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                            ItemSeparatorComponent={() => <View style={styles.mosqueItemSep} />}
                            showsVerticalScrollIndicator={false}
                        />
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0fdf4' },
    loadingCard: { backgroundColor: '#fff', borderRadius: 20, padding: 40, alignItems: 'center', elevation: 4, shadowColor: '#059669', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12 },
    loadingText: { marginTop: 16, color: '#059669', fontSize: 16, fontWeight: '500' },

    // Header
    header: { paddingTop: 50, paddingHorizontal: 20, paddingBottom: 20, backgroundColor: '#059669', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
    headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
    dateText: { fontSize: 12, color: '#d1fae5', marginTop: 3 },
    ramadanBadge: { backgroundColor: 'rgba(251, 191, 36, 0.9)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
    ramadanBadgeText: { fontSize: 11, fontWeight: '700', color: '#78350f' },
    mosqueSelector: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginTop: 12, gap: 8 },
    mosqueSelectorIcon: { fontSize: 14 },
    mosqueSelectorText: { flex: 1, fontSize: 14, color: '#fff', fontWeight: '600' },
    mosqueSelectorArrow: { fontSize: 14, color: '#d1fae5' },

    // Next Prayer — compact 2 rows
    nextPrayerCard: { marginHorizontal: 16, marginTop: -14, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 14, elevation: 8, shadowColor: '#059669', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12 },
    nextRow1: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    nextLabel: { fontSize: 10, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: '700', flexShrink: 1 },
    nextCountdown: { fontSize: 13, color: '#d97706', fontWeight: '700', backgroundColor: '#fef3c7', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, flexShrink: 0 },
    nextRow2: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    nextName: { fontSize: 20, fontWeight: '800', color: '#059669', flexShrink: 1 },
    nextTime: { fontSize: 18, fontWeight: '700', color: '#1f2937', flexShrink: 0 },

    // Ramadan Card (like forbidden times format)
    ramadanCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fefce8', borderRadius: 18, padding: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, borderWidth: 1, borderColor: '#fef08a' },
    ramadanCardTitle: { fontSize: 16, fontWeight: '800', color: '#854d0e', marginBottom: 14, textAlign: 'center', letterSpacing: 0.5 },
    ramadanRow: { flexDirection: 'row', justifyContent: 'space-around' },
    ramadanItem: { alignItems: 'center' },
    ramadanIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fef9c3', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    ramadanIcon: { fontSize: 20 },
    ramadanName: { fontSize: 11, color: '#92400e', marginBottom: 3, fontWeight: '600' },
    ramadanTime: { fontSize: 15, fontWeight: '700', color: '#d97706' },

    // Prayer List
    prayerListCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fff', borderRadius: 18, padding: 16, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#1f2937', marginBottom: 12, letterSpacing: 0.5 },
    prayerHeaderRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1.5, borderBottomColor: '#e5e7eb', marginBottom: 2 },
    headerCol: { flex: 1, fontSize: 10, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5 },
    prayerRow: { flexDirection: 'row', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', alignItems: 'center' },
    nextPrayerRow: { backgroundColor: '#ecfdf5', borderRadius: 12, paddingHorizontal: 10, marginHorizontal: -10, borderBottomColor: 'transparent' },
    prayerNameCol: { flex: 1.3, flexShrink: 1 },
    prayerName: { fontSize: 14, fontWeight: '700', color: '#374151', flexShrink: 1 },
    nextPrayerText: { color: '#059669', fontSize: 16, fontWeight: '800' },
    prayerTimeCol: { flex: 1, alignItems: 'center', flexShrink: 0 },
    prayerTime: { fontSize: 14, fontWeight: '600', color: '#4b5563' },

    // Extra prayers (Tahajjud/Ishraq)
    extraCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#f5f3ff', borderRadius: 18, padding: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, borderWidth: 1, borderColor: '#e9d5ff' },
    extraTitle: { fontSize: 16, fontWeight: '800', color: '#6b21a8', marginBottom: 14, textAlign: 'center', letterSpacing: 0.5 },
    extraRow: { flexDirection: 'row', justifyContent: 'space-around' },
    extraItem: { alignItems: 'center' },
    extraIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#ede9fe', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    extraName: { fontSize: 12, color: '#7c3aed', marginBottom: 3, fontWeight: '600' },
    extraTime: { fontSize: 15, fontWeight: '700', color: '#6b21a8' },
    extraSub: { fontSize: 10, color: '#9ca3af', marginTop: 2 },

    // Empty state
    emptyState: { alignItems: 'center', paddingVertical: 30 },
    emptyEmoji: { fontSize: 40, marginBottom: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginBottom: 6 },
    emptyText: { textAlign: 'center', color: '#9ca3af', fontSize: 14, paddingHorizontal: 20 },

    // Forbidden
    forbiddenCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fff', borderRadius: 18, padding: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6 },
    forbiddenRow: { flexDirection: 'row', justifyContent: 'space-around' },
    forbiddenItem: { alignItems: 'center' },
    forbiddenIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fef2f2', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    forbiddenIcon: { fontSize: 20 },
    forbiddenName: { fontSize: 11, color: '#6b7280', marginBottom: 3, fontWeight: '600' },
    forbiddenTime: { fontSize: 14, fontWeight: '700', color: '#ef4444' },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '70%', paddingBottom: 40 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
    modalTitle: { fontSize: 20, fontWeight: '800', color: '#1f2937' },
    modalClose: { fontSize: 22, color: '#9ca3af', padding: 4 },
    mosqueItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 },
    mosqueItemActive: { backgroundColor: '#ecfdf5' },
    mosqueItemName: { fontSize: 16, fontWeight: '600', color: '#374151' },
    mosqueItemNameActive: { color: '#059669' },
    mosqueItemDistrict: { fontSize: 13, color: '#9ca3af', marginTop: 2 },
    mosqueItemCheck: { fontSize: 18, color: '#059669', fontWeight: '700' },
    mosqueItemSep: { height: 1, backgroundColor: '#f3f4f6', marginHorizontal: 20 },

    // Quran verse
    verseCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fffbeb', borderRadius: 18, padding: 20, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, borderWidth: 1, borderColor: '#fde68a' },
    verseArabic: { fontSize: 22, color: '#92400e', textAlign: 'center', fontWeight: '600', lineHeight: 36, marginBottom: 12 },
    verseTranslation: { fontSize: 14, color: '#78350f', textAlign: 'center', fontStyle: 'italic', lineHeight: 22, marginBottom: 8 },
    verseRef: { fontSize: 12, color: '#b45309', textAlign: 'center', fontWeight: '600' },
});
