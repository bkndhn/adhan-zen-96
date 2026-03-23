import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
    View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl,
    TouchableOpacity, Modal, FlatList, Animated, Dimensions, AppState
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useHijriDate } from '../hooks/useHijriDate';
import { useLocations } from '../hooks/useLocations';
import { useLanguage } from '../i18n/LanguageContext';
import { formatTime12h } from '../utils/formatTime';
import { schedulePrayerNotifications, isNotificationsEnabled } from '../native/notifications';
import { registerBackgroundSync, manualSync } from '../native/backgroundSync';
import { isDndAccessGranted, openDndAccessSettings } from '../native/dndService';
import { subscribeToPrayerChanges, subscribeToAnnouncements, unsubscribeAll } from '../native/realtimeSync';
import { prefetchMonthlyPrayerTimes } from '../utils/offlineCache';
import { useTheme } from '../theme/ThemeContext';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { widgetTaskHandler } from '../widgets/widgetTaskHandler';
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
    const navigation = useNavigation<NativeStackNavigationProp<any>>();
    const { colors, isDark } = useTheme();
    const { data: hijriDate } = useHijriDate();
    const {
        prayerTimes, jummahTime, notificationPrayers, extraPrayers, currentPrayer, nextPrayer, timeUntilNext, forbiddenTimes,
        prayerTimesData,
        isRamadan, ramadanEntries,
        showSahar, toggleSahar, saharTime,
        isLoading, refetch
    } = usePrayerTimes(selectedLocationId, undefined, hijriDate?.monthNumber);
    const { t } = useLanguage();
    const { data: locations } = useLocations();
    const [refreshing, setRefreshing] = useState(false);
    const [showMosqueModal, setShowMosqueModal] = useState(false);
    const [mosqueName, setMosqueName] = useState<string>('');
    const [userLat, setUserLat] = useState<number | null>(null);
    const [userLon, setUserLon] = useState<number | null>(null);
    const [dndEnabled, setDndEnabled] = useState(false);
    const [dndAccessGranted, setDndAccessGranted] = useState(false);

    // Check real DND access status on mount and foreground return
    useEffect(() => {
        const checkDnd = async () => {
            const granted = await isDndAccessGranted();
            setDndAccessGranted(granted);
            const savedDnd = await AsyncStorage.getItem('dndEnabled');
            setDndEnabled(savedDnd === 'true');
        };
        checkDnd();
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') checkDnd();
        });
        return () => sub.remove();
    }, []);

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
        // Load DND status
        AsyncStorage.getItem('dndEnabled').then(val => setDndEnabled(val === 'true'));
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

    // Supabase Realtime: subscribe to prayer changes and announcements
    useEffect(() => {
        if (!selectedLocationId) return;
        subscribeToPrayerChanges(selectedLocationId, () => {
            // Refresh prayer data in the UI when realtime change arrives
            refetch();
        });
        subscribeToAnnouncements(selectedLocationId);
        return () => unsubscribeAll();
    }, [selectedLocationId]);

    // Offline-first: pre-cache monthly prayer data on mosque selection
    useEffect(() => {
        if (!selectedLocationId) return;
        prefetchMonthlyPrayerTimes(selectedLocationId).catch(() => { });
    }, [selectedLocationId]);

    // Re-sync when app returns to foreground + refresh DND state
    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                manualSync().catch(() => { });
                AsyncStorage.getItem('dndEnabled').then(val => setDndEnabled(val === 'true'));
            }
        });
        return () => sub.remove();
    }, []);

    // Schedule prayer notifications when prayer data or mosque changes
    useEffect(() => {
        if (notificationPrayers.length === 0 || !mosqueName) return;
        const scheduleNotifs = async () => {
            const enabled = await isNotificationsEnabled();
            if (!enabled) return;
            await schedulePrayerNotifications(notificationPrayers, mosqueName);
            console.log('📅 Notifications re-scheduled from HomeScreen');
        };
        scheduleNotifs();
    }, [notificationPrayers, mosqueName, isRamadan]);

    // Midnight day-change detection: detect when the calendar date rolls over
    // and force a refetch + reschedule so notifications/DND stay fresh
    const lastKnownDateRef = useRef(new Date().toDateString());
    useEffect(() => {
        const checkDayChange = () => {
            const currentDate = new Date().toDateString();
            if (currentDate !== lastKnownDateRef.current) {
                console.log(`🌅 HomeScreen: Day changed (${lastKnownDateRef.current} → ${currentDate}), triggering refetch`);
                lastKnownDateRef.current = currentDate;
                refetch();
            }
        };
        // Check every 30 seconds
        const dayCheckInterval = setInterval(checkDayChange, 30_000);
        return () => clearInterval(dayCheckInterval);
    }, [refetch]);

    // Periodic auto-reschedule safety net: every 6 hours, force reschedule
    // even if nothing else changed, to guarantee fresh DATE triggers
    const lastRescheduleRef = useRef(Date.now());
    useEffect(() => {
        if (notificationPrayers.length === 0 || !mosqueName) return;
        const SIX_HOURS = 6 * 60 * 60 * 1000;
        const interval = setInterval(async () => {
            if (Date.now() - lastRescheduleRef.current >= SIX_HOURS) {
                const enabled = await isNotificationsEnabled();
                if (enabled) {
                    await schedulePrayerNotifications(notificationPrayers, mosqueName);
                    console.log('⏰ Periodic 6h auto-reschedule of notifications + DND');
                }
                lastRescheduleRef.current = Date.now();
            }
        }, 10 * 60 * 1000); // Check every 10 minutes
        return () => clearInterval(interval);
    }, [notificationPrayers, mosqueName]);

    // Update Widget data when prayer data or Ramadan status changes
    useEffect(() => {
        const updateWidgetData = async () => {
            // Build comprehensive widget data
            const widgetPrayers = prayerTimes.map((p) => ({
                name: getTranslatedName(p),
                azaan: formatTime12h(p.adhan),
                iqamath: formatTime12h(p.iqamah),
            }));

            const widgetJummah = jummahTime ? {
                name: t('jummah') || 'Jummah',
                azaan: formatTime12h(jummahTime.adhan),
                iqamath: formatTime12h(jummahTime.iqamah),
            } : null;

            // Find sahar_end and iftaar from ramadanEntries
            const saharEntry = ramadanEntries.find(e => e.type === 'sahar_end');
            const iftarEntry = ramadanEntries.find(e => e.type === 'iftar');

            const now = new Date();
            const updatedAt = `${now.getDate()} ${now.toLocaleString('en-US', { month: 'short' })} ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}`;

            const widgetData = {
                prayers: widgetPrayers,
                jummah: widgetJummah,
                sunRise: formatTime12h(prayerTimesData?.sun_rise),
                sunSet: formatTime12h(prayerTimesData?.sun_set),
                saharEnd: saharEntry ? formatTime12h(saharEntry.adhan) : null,
                iftaar: iftarEntry ? formatTime12h(iftarEntry.adhan) : null,
                updatedAt,
            };

            await AsyncStorage.setItem('widgetAllPrayerData', JSON.stringify(widgetData));
            await AsyncStorage.setItem('widgetIsRamadan', String(isRamadan));

            // Re-trigger widget update if native plugin installed
            try {
                await widgetTaskHandler();
            } catch (e) {
                // Ignore if widget natively not rendering yet
            }
        };
        updateWidgetData();
    }, [prayerTimes, jummahTime, ramadanEntries, prayerTimesData, isRamadan, t]);

    const handleMosqueSelect = async (locationId: string, name: string) => {
        onLocationSelect?.(locationId); setMosqueName(name);
        await AsyncStorage.setItem('selectedLocationId', locationId);
        await AsyncStorage.setItem('selectedMosqueName', name);
        setShowMosqueModal(false);
    };

    if (isLoading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <View style={[styles.loadingCard, { backgroundColor: colors.surface }]}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.primary }]}>{t('loadingPrayerTimes')}</Text>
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

    const getPrayerRowBg = (type: string, isDarkMode: boolean): string => {
        const colors_map: Record<string, string> = isDarkMode ? {
            fajr: '#1e293b', dhuhr: '#1c1917', asr: '#1c1917', maghrib: '#1a1625', isha: '#1a1625', jummah: '#0f3326',
        } : {
            fajr: '#eef2ff', dhuhr: '#fefce8', asr: '#fff7ed', maghrib: '#fdf2f8', isha: '#f5f3ff', jummah: '#ecfdf5',
        };
        return colors_map[type] || 'transparent';
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <ScrollView
                style={styles.container}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                    <View style={styles.headerTop}>
                        <View>
                            <Text style={[styles.headerTitle, { color: colors.headerText }]} accessibilityRole="header">☪ Adhan Zen</Text>
                            <Text style={[styles.dateText, { color: colors.headerSubtext }]}>{dateString} {hijriDate ? `• ${hijriDate.adjustedDate}` : ''}</Text>
                        </View>
                        {/* DND badge + Ramadan badge */}
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                            {isRamadan && (
                                <View style={styles.ramadanBadge}>
                                    <Text style={styles.ramadanBadgeText}>🌙 {t('ramadanMode')}</Text>
                                </View>
                            )}
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => {
                                    if (!dndAccessGranted) {
                                        openDndAccessSettings();
                                    }
                                }}
                                style={[
                                    styles.dndBadge,
                                    { backgroundColor: (dndEnabled && dndAccessGranted) ? '#d1fae5' : '#fee2e2' }
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`Do Not Disturb ${(dndEnabled && dndAccessGranted) ? 'enabled' : 'disabled'}`}
                                accessibilityHint={!dndAccessGranted ? 'Tap to open DND access settings' : undefined}
                            >
                                <Text style={{ fontSize: 12 }}>{(dndEnabled && dndAccessGranted) ? '🔕' : '🔔'}</Text>
                                <Text style={[
                                    styles.dndBadgeText,
                                    { color: (dndEnabled && dndAccessGranted) ? '#059669' : '#dc2626' }
                                ]}>
                                    {(dndEnabled && dndAccessGranted) ? t('dndOn') : t('dndOff')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                    {/* Mosque Selector */}
                    <TouchableOpacity style={[styles.mosqueSelector, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.15)' }]} onPress={() => setShowMosqueModal(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Selected mosque: ${mosqueName || 'None selected'}`} accessibilityHint="Tap to change mosque">
                        <Text style={styles.mosqueSelectorIcon}>📍</Text>
                        <Text style={styles.mosqueSelectorText} numberOfLines={1}>{mosqueName || `${t('selectMosque')} / ${t('myMohalla')}`}</Text>
                        <Text style={[styles.mosqueSelectorArrow, { color: colors.headerSubtext }]}>▾</Text>
                    </TouchableOpacity>
                </View>


                {/* ── Compact Next Prayer Card (2 rows) ── */}
                {nextPrayer && (
                    <View style={[styles.nextPrayerCard, { backgroundColor: colors.surface }]} accessibilityRole="summary" accessibilityLabel={`Next prayer: ${getTranslatedName(nextPrayer)} at ${formatTime12h(nextPrayer.adhan)}, ${timeUntilNext} left`} accessibilityLiveRegion="polite">
                        <View style={styles.nextRow1}>
                            <Text style={[styles.nextLabel, { color: colors.textMuted }]} numberOfLines={1}>{t('nextPrayer')}</Text>
                            <Text style={styles.nextCountdown} numberOfLines={1} accessibilityLiveRegion="polite">⏱ {timeUntilNext} {t('left')}</Text>
                        </View>
                        <View style={styles.nextRow2}>
                            <Text style={[styles.nextName, { color: colors.primary }]} numberOfLines={1}>{getPrayerEmoji(nextPrayer.type)} {getTranslatedName(nextPrayer)}</Text>
                            <Text style={[styles.nextTime, { color: colors.text }]}>{formatTime12h(nextPrayer.adhan)}</Text>
                        </View>
                    </View>
                )}

                {/* ── Quick Actions (Tasbih, Zakat, Calendar) ── */}
                <View style={[styles.quickActionsRow, { backgroundColor: 'transparent' }]}>
                    <TouchableOpacity style={[styles.quickActionBtn, { backgroundColor: isDark ? colors.surfaceElevated : '#f0fdfa' }]} onPress={() => navigation.navigate('IslamicCalendar')} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`${t('calendar') || 'Calendar'}`} accessibilityHint="Open Islamic calendar">
                        <View style={[styles.quickActionIconBg, { backgroundColor: isDark ? colors.primarySurface : '#ccfbf1' }]}>
                            <Text style={styles.quickActionIcon} accessibilityElementsHidden={true}>📅</Text>
                        </View>
                        <Text style={[styles.quickActionLabel, { color: colors.text }]}>{t('calendar') || 'Calendar'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.quickActionBtn, { backgroundColor: isDark ? colors.surfaceElevated : '#fdf4ff' }]} onPress={() => navigation.navigate('Tasbih')} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Tasbih" accessibilityHint="Open Tasbih counter">
                        <View style={[styles.quickActionIconBg, { backgroundColor: isDark ? '#4a044e' : '#fae8ff' }]}>
                            <Text style={styles.quickActionIcon} accessibilityElementsHidden={true}>📿</Text>
                        </View>
                        <Text style={[styles.quickActionLabel, { color: colors.text }]}>Tasbih</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.quickActionBtn, { backgroundColor: isDark ? colors.surfaceElevated : '#fffbeb' }]} onPress={() => navigation.navigate('Zakat')} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Zakat" accessibilityHint="Open Zakat calculator">
                        <View style={[styles.quickActionIconBg, { backgroundColor: isDark ? '#422006' : '#fef3c7' }]}>
                            <Text style={styles.quickActionIcon} accessibilityElementsHidden={true}>💰</Text>
                        </View>
                        <Text style={[styles.quickActionLabel, { color: colors.text }]}>Zakat</Text>
                    </TouchableOpacity>
                </View>

                {/* ── Ramadan Card (Sahar End / Iftar / Tharaweeh) ── */}
                {isRamadan && ramadanEntries.length > 0 && (
                    <View style={[styles.ramadanCard, { backgroundColor: isDark ? colors.surfaceElevated : '#fefce8' }]}>
                        <Text style={[styles.ramadanCardTitle, { color: colors.text }]}>🌙 {t('ramadanMode')}</Text>
                        <View style={styles.ramadanRow}>
                            {ramadanEntries.map((entry) => (
                                <View key={entry.type} style={styles.ramadanItem}>
                                    <View style={[styles.ramadanIconWrap, { backgroundColor: isDark ? colors.primarySurface : '#fff7ed' }]}>
                                        <Text style={styles.ramadanIcon}>{getPrayerEmoji(entry.type)}</Text>
                                    </View>
                                    <Text style={[styles.ramadanName, { color: colors.textSecondary }]}>{getTranslatedName(entry)}</Text>
                                    <Text style={[styles.ramadanTime, { color: colors.text }]}>{formatTime12h(entry.adhan)}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ── Sahar Card (non-Ramadan, user opted in) ── */}
                {!isRamadan && showSahar && saharTime && (
                    <View style={[styles.saharCard, { backgroundColor: isDark ? colors.surfaceElevated : '#eff6ff' }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                            <Text style={{ fontSize: 20 }}>🍽️</Text>
                            <View style={{ alignItems: 'center' }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: isDark ? colors.info : '#1e40af', marginBottom: 2 }}>{t('saharSehri')}</Text>
                                <Text style={{ fontSize: 18, fontWeight: '800', color: isDark ? colors.info : '#1d4ed8' }}>{formatTime12h(saharTime)}</Text>
                            </View>
                        </View>
                    </View>
                )}

                {/* ── 5 Daily Prayer Times (single header) ── */}
                <View style={[styles.prayerListCard, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('prayerTimes')}</Text>
                    {/* Single header row */}
                    <View style={[styles.prayerHeaderRow, { borderBottomColor: colors.border }]}>
                        <Text style={[styles.headerCol, { flex: 1.3, color: colors.textMuted }]}>{t('salah')}</Text>
                        <Text style={[styles.headerCol, { textAlign: 'center', color: colors.textMuted }]}>{t('adhan')}</Text>
                        <Text style={[styles.headerCol, { textAlign: 'center', color: colors.textMuted }]}>{t('iqamah')}</Text>
                    </View>
                    {prayerTimes.map((prayer, index) => {
                        const isNext = nextPrayer?.type === prayer.type;
                        const rowBg = getPrayerRowBg(prayer.type, isDark);
                        return (
                            <View key={prayer.type} style={[styles.prayerRow, { borderBottomColor: colors.borderLight, backgroundColor: rowBg }, isNext && [styles.nextPrayerRow, { backgroundColor: colors.primarySurface }]]}>
                                <View style={styles.prayerNameCol}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                        <Text style={{ fontSize: 14 }}>{getPrayerEmoji(prayer.type)}</Text>
                                        <Text style={[styles.prayerName, { color: colors.text }, isNext && { color: colors.primary, fontSize: 19, fontWeight: '800' }]} numberOfLines={1}>
                                            {getTranslatedName(prayer)}
                                        </Text>
                                    </View>
                                </View>
                                <View style={styles.prayerTimeCol}>
                                    <Text style={[styles.prayerTime, { color: colors.textSecondary }, isNext && { color: colors.primary, fontSize: 19, fontWeight: '800' }]} numberOfLines={1}>
                                        {formatTime12h(prayer.adhan)}
                                    </Text>
                                </View>
                                <View style={styles.prayerTimeCol}>
                                    <Text style={[styles.prayerTime, { color: colors.textSecondary }, isNext && { color: colors.primary, fontSize: 19, fontWeight: '800' }]} numberOfLines={1}>
                                        {formatTime12h(prayer.iqamah)}
                                    </Text>
                                </View>
                            </View>
                        );
                    })}
                    {prayerTimes.length === 0 && (
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyEmoji}>🕌</Text>
                            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('noPrayerTimes')}</Text>
                            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('selectMosqueHint')}</Text>
                        </View>
                    )}
                </View>

                {/* ── Tahajjud & Ishraq Card ── */}
                {extraPrayers.length > 0 && (
                    <View style={[styles.extraCard, { backgroundColor: isDark ? colors.surfaceElevated : '#f0f9ff' }]}>
                        <Text style={[styles.extraTitle, { color: colors.text }]}>🌌 {t('specialPrayers')}</Text>
                        <View style={styles.extraRow}>
                            {extraPrayers.map((ep) => (
                                <View key={ep.type} style={styles.extraItem}>
                                    <View style={[styles.extraIconWrap, { backgroundColor: isDark ? colors.primarySurface : '#e0f2fe' }]}>
                                        <Text style={{ fontSize: 20 }}>{getPrayerEmoji(ep.type)}</Text>
                                    </View>
                                    <Text style={[styles.extraName, { color: colors.textSecondary }]}>{getTranslatedName(ep)}</Text>
                                    <Text style={[styles.extraTime, { color: colors.text }]}>{formatTime12h(ep.adhan)}</Text>
                                    {ep.type === 'tahajjud' && ep.iqamah !== ep.adhan && (
                                        <Text style={[styles.extraSub, { color: colors.textMuted }]}>→ {formatTime12h(ep.iqamah)}</Text>
                                    )}
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* ── Forbidden Times ── */}
                {forbiddenTimes.length > 0 && (
                    <View style={[styles.forbiddenCard, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('forbiddenTimes')}</Text>
                        <View style={styles.forbiddenRow}>
                            {forbiddenTimes.map((ft) => (
                                <View key={ft.type} style={styles.forbiddenItem}>
                                    <View style={[styles.forbiddenIconWrap, { backgroundColor: isDark ? '#451a1a' : '#fef2f2' }]}>
                                        <Text style={styles.forbiddenIcon}>
                                            {ft.type === 'sunrise' ? '🌅' : ft.type === 'noon' ? '☀️' : '🌇'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.forbiddenName, { color: colors.textSecondary }]}>{t(ft.type === 'noon' ? 'midNoon' : ft.type)}</Text>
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
                    <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
                        <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>🕌 {t('selectMosque')}</Text>
                            <TouchableOpacity onPress={() => setShowMosqueModal(false)}>
                                <Text style={[styles.modalClose, { color: colors.textMuted }]}>✕</Text>
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={sortedLocations}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => {
                                const dist = calcDist(item.latitude, item.longitude);
                                return (
                                    <TouchableOpacity
                                        style={[styles.mosqueItem, item.id === selectedLocationId && { backgroundColor: colors.primarySurface }]}
                                        onPress={() => handleMosqueSelect(item.id, item.mosque_name)}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.mosqueItemName, { color: colors.text }, item.id === selectedLocationId && { color: colors.primary }]} numberOfLines={1}>
                                                {item.mosque_name}
                                            </Text>
                                            <Text style={[styles.mosqueItemDistrict, { color: colors.textMuted }]} numberOfLines={1}>{item.district}</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            {dist !== null && (
                                                <View style={{ backgroundColor: colors.primarySurface, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                                                    <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700' }}>{dist.toFixed(1)} km</Text>
                                                </View>
                                            )}
                                            {item.id === selectedLocationId && <Text style={[styles.mosqueItemCheck, { color: colors.primary }]}>✓</Text>}
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                            ItemSeparatorComponent={() => <View style={[styles.mosqueItemSep, { backgroundColor: colors.borderLight }]} />}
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

    // Badge Styles
    dndBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fee2e2', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, gap: 4 },
    dndBadgeText: { fontSize: 11, fontWeight: '700', color: '#dc2626' },

    // Next Prayer — compact 2 rows
    nextPrayerCard: { marginHorizontal: 16, marginTop: -14, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 14, elevation: 8, shadowColor: '#059669', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12 },
    nextRow1: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    nextLabel: { fontSize: 10, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: '700', flexShrink: 1 },
    nextCountdown: { fontSize: 13, color: '#d97706', fontWeight: '700', backgroundColor: '#fef3c7', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, flexShrink: 0 },
    nextRow2: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    nextName: { fontSize: 20, fontWeight: '800', color: '#059669', flexShrink: 1 },
    nextTime: { fontSize: 18, fontWeight: '700', color: '#1f2937', flexShrink: 0 },

    // Quick Actions
    quickActionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 16, marginTop: 14, gap: 10 },
    quickActionBtn: { flex: 1, paddingVertical: 14, borderRadius: 18, alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, borderWidth: 1, borderColor: 'rgba(0,0,0,0.03)' },
    quickActionIconBg: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    quickActionIcon: { fontSize: 20 },
    quickActionLabel: { fontSize: 13, fontWeight: '700' },

    // Ramadan Card (like forbidden times format)
    ramadanCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fefce8', borderRadius: 18, padding: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, borderWidth: 1, borderColor: '#fef08a' },
    ramadanCardTitle: { fontSize: 16, fontWeight: '800', color: '#854d0e', marginBottom: 14, textAlign: 'center', letterSpacing: 0.5 },
    ramadanRow: { flexDirection: 'row', justifyContent: 'space-around' },
    ramadanItem: { alignItems: 'center' },
    ramadanIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fef9c3', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    ramadanIcon: { fontSize: 20 },
    ramadanName: { fontSize: 11, color: '#92400e', marginBottom: 3, fontWeight: '600' },
    ramadanTime: { fontSize: 15, fontWeight: '700', color: '#d97706' },

    // Sahar Card (non-Ramadan, voluntary fasting)
    saharCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#eff6ff', borderRadius: 18, padding: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, borderWidth: 1, borderColor: '#bfdbfe' },

    // Prayer List
    prayerListCard: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fff', borderRadius: 18, padding: 18, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10 },
    sectionTitle: { fontSize: 20, fontWeight: '800', color: '#1f2937', marginBottom: 14, letterSpacing: 0.5 },
    prayerHeaderRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: '#d1d5db', marginBottom: 4 },
    headerCol: { flex: 1, fontSize: 11, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5 },
    prayerRow: { flexDirection: 'row', paddingVertical: 16, borderBottomWidth: 1.5, borderBottomColor: '#e5e7eb', alignItems: 'center' },
    nextPrayerRow: { backgroundColor: '#ecfdf5', borderRadius: 14, paddingHorizontal: 12, marginHorizontal: -12, borderBottomColor: 'transparent' },
    prayerNameCol: { flex: 1.3, flexShrink: 1 },
    prayerName: { fontSize: 17, fontWeight: '700', color: '#374151', flexShrink: 1 },
    nextPrayerText: { color: '#059669', fontSize: 19, fontWeight: '800' },
    prayerTimeCol: { flex: 1, alignItems: 'center', flexShrink: 0 },
    prayerTime: { fontSize: 17, fontWeight: '600', color: '#4b5563' },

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

    // Quran verse styles removed

    // DND Bar
    dndBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, gap: 8 },
    dndText: { fontSize: 13, fontWeight: '700' },
    dndHint: { fontSize: 11, marginLeft: 'auto' },
});
