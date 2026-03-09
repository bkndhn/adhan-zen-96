import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
    ActivityIndicator, Linking, Platform, Animated, FlatList
} from 'react-native';
import * as Location from 'expo-location';
import { supabase } from '../integrations/supabase/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocations } from '../hooks/useLocations';
import { useCustomFilters, useAllLocationFilters } from '../hooks/useCustomFilters';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { formatTime12h } from '../utils/formatTime';

interface NearbyScreenProps {
    onLocationSelect?: (locationId: string) => void;
    onNavigateToHome?: () => void;
    onMosqueDetails?: (locationId: string) => void;
}

// Built-in facilities have been migrating to dynamic Supabase filters.
export const NearbyScreen = ({ onLocationSelect, onNavigateToHome, onMosqueDetails }: NearbyScreenProps) => {
    const { data: locations, isLoading } = useLocations();
    const { data: customFilters } = useCustomFilters();
    const { data: locationFilterMappings } = useAllLocationFilters();
    const { t } = useLanguage();
    const { colors, isDark } = useTheme();
    const [search, setSearch] = useState('');
    const [userLat, setUserLat] = useState<number | null>(null);
    const [userLon, setUserLon] = useState<number | null>(null);
    const [showAll, setShowAll] = useState(false);
    const [sortByIqamah, setSortByIqamah] = useState(false);
    const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());
    const [sortedIqamahData, setSortedIqamahData] = useState<any[] | null>(null);
    const [isSortingIqamah, setIsSortingIqamah] = useState(false);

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

    const toggleFilter = (filterId: string) => {
        setActiveFilters(prev => {
            const next = new Set(prev);
            if (next.has(filterId)) next.delete(filterId);
            else next.add(filterId);
            return next;
        });
    };

    const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
        const R = 6371;
        const dLat = (lat2 - lat1) * (Math.PI / 180);
        const dLon = (lon2 - lon1) * (Math.PI / 180);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const allFilters = useMemo(() => {
        return customFilters.map(f => ({ id: f.id, name: f.name, icon: f.icon, color: f.color || '#059669', field: '' }));
    }, [customFilters]);

    const filteredLocations = useMemo(() => {
        let filtered = locations || [];

        if (search.trim()) {
            const q = search.toLowerCase();
            filtered = filtered.filter(l =>
                l.mosque_name.toLowerCase().includes(q) || l.district.toLowerCase().includes(q)
            );
        }

        if (activeFilters.size > 0) {
            filtered = filtered.filter(loc => {
                for (const filterId of activeFilters) {
                    const hasMapping = locationFilterMappings.some(
                        m => m.location_id === loc.id && m.filter_id === filterId
                    );
                    if (!hasMapping) return false;
                }
                return true;
            });
        }

        if (userLat && userLon && !sortByIqamah) {
            filtered = [...filtered].sort((a, b) =>
                calculateDistance(userLat, userLon, a.latitude, a.longitude) -
                calculateDistance(userLat, userLon, b.latitude, b.longitude)
            );
        }

        // Attach populated custom filters for MosqueCard UI rendering
        return filtered.map(loc => {
            const locFilters = locationFilterMappings
                .filter(m => m.location_id === loc.id)
                .map(m => customFilters.find(f => f.id === m.filter_id))
                .filter(Boolean); // remove any undefined
            return { ...loc, filters: locFilters };
        });
    }, [locations, search, userLat, userLon, activeFilters, locationFilterMappings, customFilters, sortByIqamah]);

    useEffect(() => {
        if (!sortByIqamah || !filteredLocations.length) {
            setSortedIqamahData(null);
            return;
        }

        const fetchAndSort = async () => {
            setIsSortingIqamah(true);
            const baseList = showAll ? filteredLocations : filteredLocations.slice(0, 20);
            if (baseList.length === 0) {
                setSortedIqamahData([]);
                setIsSortingIqamah(false);
                return;
            }

            const locIds = baseList.map(l => l.id);
            const today = new Date();
            const currentMonth = today.toLocaleString('en-US', { month: 'long' });
            const currentDay = today.getDate();
            const currentMin = today.getHours() * 60 + today.getMinutes();

            const isRamadanStr = await AsyncStorage.getItem('isRamadan');
            const isRamadan = isRamadanStr === 'true';

            const { data } = await supabase
                .from('prayer_times')
                .select('*')
                .in('location_id', locIds)
                .eq('month', currentMonth);

            if (!data) {
                setSortedIqamahData(baseList);
                setIsSortingIqamah(false);
                return;
            }

            const getMinutes = (ts: string) => {
                if (!ts) return 9999;
                const [h, m] = ts.split(':').map(Number);
                return h * 60 + m;
            };

            const locNextIqamah = new Map();

            for (const loc of baseList) {
                const rules = data.filter(d => d.location_id === loc.id);
                const rule = rules.find(r => {
                    const match = r.date_range?.match(/^(\d+)-(.*)$/);
                    if (match) {
                        const start = parseInt(match[1], 10);
                        const endStr = match[2].toLowerCase();
                        const end = endStr.includes('end') ? 31 : parseInt(endStr, 10);
                        return currentDay >= start && currentDay <= end;
                    }
                    return false;
                }) || rules[0];

                let nextIqamahMin = 9999;
                if (rule) {
                    const prayers = [
                        { a: rule.fajr_adhan, i: isRamadan && rule.fajr_ramadan_iqamah ? rule.fajr_ramadan_iqamah : rule.fajr_iqamah },
                        { a: rule.dhuhr_adhan, i: isRamadan && rule.dhuhr_ramadan_iqamah ? rule.dhuhr_ramadan_iqamah : rule.dhuhr_iqamah },
                        { a: rule.asr_adhan, i: isRamadan && rule.asr_ramadan_iqamah ? rule.asr_ramadan_iqamah : rule.asr_iqamah },
                        { a: rule.maghrib_adhan, i: isRamadan && rule.maghrib_ramadan_iqamah ? rule.maghrib_ramadan_iqamah : rule.maghrib_iqamah },
                        { a: rule.isha_adhan, i: isRamadan && rule.isha_ramadan_iqamah ? rule.isha_ramadan_iqamah : rule.isha_iqamah }
                    ];

                    for (const p of prayers) {
                        if (p.a && getMinutes(p.a) > currentMin) {
                            nextIqamahMin = getMinutes(p.i || p.a);
                            break;
                        }
                    }
                }
                locNextIqamah.set(loc.id, nextIqamahMin < currentMin ? nextIqamahMin + 1440 : nextIqamahMin);
            }

            const sorted = [...baseList].sort((a, b) => locNextIqamah.get(a.id) - locNextIqamah.get(b.id));
            setSortedIqamahData(sorted);
            setIsSortingIqamah(false);
        };
        fetchAndSort();
    }, [sortByIqamah, filteredLocations, showAll]);

    const displayLocations = sortedIqamahData || (showAll ? filteredLocations : filteredLocations.slice(0, 20));

    const openDirections = (lat: number, lon: number) => {
        const url = Platform.select({
            ios: `maps:0,0?q=${lat},${lon}`,
            android: `geo:0,0?q=${lat},${lon}`,
        });
        if (url) Linking.openURL(url);
    };

    if (isLoading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <View style={[styles.loadingCard, { backgroundColor: colors.surface }]}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.primary }]}>Finding mosques...</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>🕌 {t('nearbyMosques')}</Text>
                <Text style={[styles.headerSubtitle, { color: colors.headerSubtext }]} numberOfLines={1}>
                    {filteredLocations.length} {t('mosquesFound')}
                    {activeFilters.size > 0 ? ` • ${activeFilters.size} filter${activeFilters.size > 1 ? 's' : ''}` : ''}
                </Text>
                <TouchableOpacity
                    style={[styles.sortBtn, sortByIqamah && styles.sortBtnActive]}
                    onPress={() => setSortByIqamah(!sortByIqamah)}
                    accessibilityRole="button"
                    accessibilityLabel={`Sort by iqamah time ${sortByIqamah ? 'enabled' : 'disabled'}`}
                    accessibilityHint="Toggle sorting mosques by upcoming iqamah time"
                    accessibilityState={{ selected: sortByIqamah }}
                >
                    <Text style={[styles.sortBtnText, sortByIqamah && styles.sortBtnTextActive]}>
                        ⏱ {t('sortByTime')}
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
                <View style={[styles.searchInputWrap, { backgroundColor: colors.surface }]}>
                    <Text style={styles.searchIcon}>🔍</Text>
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder={t('searchMosques')}
                        value={search}
                        onChangeText={setSearch}
                        placeholderTextColor={colors.inputPlaceholder}
                        accessibilityRole="search"
                        accessibilityLabel="Search mosques"
                        accessibilityHint="Type to search for a mosque by name or district"
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => setSearch('')} accessibilityRole="button" accessibilityLabel="Clear search">
                            <Text style={[styles.searchClear, { color: colors.textMuted }]}>✕</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Filter Bar */}
            {allFilters.length > 0 && (
                <View style={styles.filterContainer}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filterScroll}
                    >
                        {allFilters.map(filter => {
                            const isActive = activeFilters.has(filter.id);
                            return (
                                <TouchableOpacity
                                    key={filter.id}
                                    style={[
                                        styles.filterChip,
                                        isActive && styles.filterChipActive
                                    ]}
                                    onPress={() => toggleFilter(filter.id)}
                                    activeOpacity={0.7}
                                >
                                    <Text style={styles.filterIcon}>{filter.icon}</Text>
                                    <Text style={[
                                        styles.filterLabel,
                                        isActive && styles.filterLabelActive
                                    ]} numberOfLines={1}>
                                        {filter.name}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                        {activeFilters.size > 0 && (
                            <TouchableOpacity
                                style={styles.clearFiltersBtn}
                                onPress={() => setActiveFilters(new Set())}
                            >
                                <Text style={styles.clearFiltersText}>Clear All</Text>
                            </TouchableOpacity>
                        )}
                    </ScrollView>
                </View>
            )}

            {/* List */}
            <FlatList
                data={displayLocations}
                keyExtractor={(item) => item.id}
                style={styles.list}
                showsVerticalScrollIndicator={false}
                initialNumToRender={8}
                maxToRenderPerBatch={5}
                windowSize={5}
                removeClippedSubviews={true}
                ListEmptyComponent={
                    isSortingIqamah ? (
                        <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                            <ActivityIndicator size="small" color={colors.primary} />
                            <Text style={{ marginTop: 8, color: colors.primary }}>Sorting by upcoming iqamah...</Text>
                        </View>
                    ) : (
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyEmoji}>🔍</Text>
                            <Text style={styles.emptyTitle}>No mosques found</Text>
                            <Text style={styles.emptyText}>
                                {activeFilters.size > 0 ? 'Try removing some filters' : 'Try a different search term'}
                            </Text>
                        </View>
                    )
                }
                renderItem={({ item: location, index }) => {
                    const dist = userLat && userLon
                        ? calculateDistance(userLat, userLon, location.latitude, location.longitude)
                        : null;

                    return (
                        <MosqueCard
                            key={location.id}
                            location={location}
                            distance={dist}
                            index={index}
                            t={t}
                            onDetails={() => onMosqueDetails?.(location.id)}
                            onSelect={() => {
                                onLocationSelect?.(location.id);
                                onNavigateToHome?.();
                            }}
                            onDirections={() => openDirections(location.latitude, location.longitude)}
                        />
                    );
                }}
                ListFooterComponent={
                    <>
                        {!showAll && (locations?.length || 0) > 20 && (
                            <TouchableOpacity style={styles.loadMoreBtn} onPress={() => setShowAll(true)}>
                                <Text style={styles.loadMoreText}>Load All Mosques</Text>
                            </TouchableOpacity>
                        )}
                        <View style={{ height: 100 }} />
                    </>
                }
            />
        </View >
    );
};

// MosqueCard with upcoming iqamah time — wrapped in React.memo to prevent re-renders
const MosqueCard = React.memo(({
    location, distance, index, t, onDetails, onSelect, onDirections
}: any) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const { prayerTimes, nextPrayer, isRamadan } = usePrayerTimes(location.id);
    const { colors, isDark } = useTheme();

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 350,
            delay: Math.min(index * 40, 400),
            useNativeDriver: true,
        }).start();
    }, []);

    // Get upcoming iqamah time
    const upcomingIqamah = useMemo(() => {
        if (!nextPrayer) return null;
        return {
            name: nextPrayer.name,
            iqamah: nextPrayer.iqamah,
            isRamadan,
        };
    }, [nextPrayer, isRamadan]);

    return (
        <Animated.View style={[
            styles.mosqueCard,
            { backgroundColor: colors.surface },
            {
                opacity: fadeAnim,
                transform: [{ translateY: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }]
            }
        ]}>
            <TouchableOpacity onPress={onDetails} activeOpacity={0.8}>
                <View style={styles.mosqueInfo}>
                    <View style={styles.mosqueNameRow}>
                        <Text style={[styles.mosqueName, { color: colors.text }]} numberOfLines={2}>{location.mosque_name}</Text>
                        {distance !== null && (
                            <View style={[styles.distanceBadge, { backgroundColor: colors.primarySurface }]}>
                                <Text style={[styles.distanceText, { color: colors.primary }]}>{distance.toFixed(1)} km</Text>
                            </View>
                        )}
                    </View>
                    <Text style={[styles.mosqueDistrict, { color: colors.textMuted }]} numberOfLines={1}>📍 {location.district}</Text>

                    {/* Upcoming Iqamah */}
                    {upcomingIqamah && (
                        <View style={[styles.iqamahRow, { backgroundColor: colors.primarySurface }]}>
                            <Text style={[styles.iqamahLabel, { color: colors.primary }]}>
                                {isRamadan ? '🌙' : '⏰'} Next: {upcomingIqamah.name}
                            </Text>
                            <Text style={[styles.iqamahTime, { color: colors.primary }]}>
                                Iqamah {formatTime12h(upcomingIqamah.iqamah)}
                            </Text>
                        </View>
                    )}

                    {/* Dynamic Filters handled in Parent Component mapping */}
                    <View style={styles.facilitiesRow}>
                        {location.filters?.map((f: any) => (
                            <View key={f.id} style={[styles.facilityBadge, { backgroundColor: f.color + '20' }]}>
                                <Text style={styles.facilityText}>{f.icon}</Text>
                            </View>
                        ))}
                    </View>
                </View>
            </TouchableOpacity>

            <View style={styles.mosqueActions}>
                <TouchableOpacity style={[styles.selectBtn, { backgroundColor: colors.primary }]} onPress={onSelect} activeOpacity={0.8}>
                    <Text style={styles.selectBtnText} numberOfLines={1}>{t('selectForPrayer')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.directionsBtn, { borderColor: colors.primary }]} onPress={onDirections} activeOpacity={0.8}>
                    <Text style={styles.directionsBtnText}>📍</Text>
                </TouchableOpacity>
            </View>
        </Animated.View>
    );
});

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f0fdf4' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0fdf4' },
    loadingCard: { backgroundColor: '#fff', borderRadius: 20, padding: 40, alignItems: 'center', elevation: 4 },
    loadingText: { marginTop: 16, color: '#059669', fontSize: 16, fontWeight: '500' },

    header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: '#059669' },
    headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },
    headerSubtitle: { fontSize: 13, color: '#d1fae5', marginTop: 4 },

    searchContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
    searchInputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
    searchIcon: { fontSize: 14, marginRight: 8 },
    searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#1f2937' },
    searchClear: { fontSize: 16, color: '#9ca3af', padding: 4 },

    filterContainer: { paddingTop: 8, paddingBottom: 4 },
    filterScroll: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
    filterChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, borderColor: '#d1d5db', backgroundColor: '#fff' },
    filterChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
    filterIcon: { fontSize: 13 },
    filterLabel: { fontSize: 12, fontWeight: '600', color: '#4b5563', maxWidth: 80 },
    filterLabelActive: { color: '#fff' },
    clearFiltersBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: '#fee2e2' },
    clearFiltersText: { fontSize: 12, fontWeight: '600', color: '#dc2626' },

    list: { flex: 1 },

    emptyState: { alignItems: 'center', paddingVertical: 40 },
    emptyEmoji: { fontSize: 40, marginBottom: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginBottom: 6 },
    emptyText: { fontSize: 14, color: '#9ca3af' },

    // Mosque Card
    mosqueCard: { marginHorizontal: 16, marginBottom: 12, backgroundColor: '#fff', borderRadius: 18, padding: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
    mosqueInfo: { marginBottom: 12 },
    mosqueNameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    mosqueName: { fontSize: 16, fontWeight: '700', color: '#1f2937', flex: 1, marginRight: 8 },
    mosqueDistrict: { fontSize: 13, color: '#6b7280', marginTop: 3 },
    distanceBadge: { backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    distanceText: { fontSize: 12, color: '#059669', fontWeight: '700' },

    // Upcoming iqamah
    iqamahRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f0fdf4', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginTop: 8 },
    iqamahLabel: { fontSize: 12, color: '#059669', fontWeight: '600' },
    iqamahTime: { fontSize: 13, color: '#059669', fontWeight: '700' },

    facilitiesRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, gap: 6 },
    facilityBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    facilityText: { fontSize: 12 },
    mosqueActions: { flexDirection: 'row', gap: 8 },
    selectBtn: { flex: 1, backgroundColor: '#059669', paddingVertical: 11, borderRadius: 12, alignItems: 'center' },
    selectBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    directionsBtn: { width: 44, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: '#059669', alignItems: 'center', justifyContent: 'center' },
    directionsBtnText: { fontSize: 16 },
    loadMoreBtn: { marginHorizontal: 16, marginBottom: 20, paddingVertical: 14, backgroundColor: '#d1fae5', borderRadius: 14, alignItems: 'center' },
    loadMoreText: { color: '#059669', fontWeight: '700', fontSize: 15 },
    sortBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', marginLeft: 'auto' },
    sortBtnActive: { backgroundColor: '#fff', borderColor: '#fff' },
    sortBtnText: { fontSize: 12, fontWeight: '600', color: '#d1fae5' },
    sortBtnTextActive: { color: '#059669' },
});
