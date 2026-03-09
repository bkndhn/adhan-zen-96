import React, { useState, useEffect, useMemo } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, TextInput,
    ActivityIndicator, ScrollView, Platform, Linking, Dimensions, Image
} from 'react-native';
import * as Location from 'expo-location';
import { useLocations } from '../hooks/useLocations';
import { useCustomFilters, useAllLocationFilters } from '../hooks/useCustomFilters';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Props {
    onLocationSelect?: (locationId: string) => void;
    onNavigateToHome?: () => void;
    onMosqueDetails?: (locationId: string) => void;
}

export const MosqueMapScreen = ({ onLocationSelect, onNavigateToHome, onMosqueDetails }: Props) => {
    const { data: locations, isLoading } = useLocations();
    const { data: customFilters } = useCustomFilters();
    const { data: locationFilterMappings } = useAllLocationFilters();
    const { colors, isDark } = useTheme();
    const { t } = useLanguage();
    const [userLat, setUserLat] = useState<number | null>(null);
    const [userLon, setUserLon] = useState<number | null>(null);
    const [search, setSearch] = useState('');
    const [selectedMosque, setSelectedMosque] = useState<string | null>(null);
    const [activeFilter, setActiveFilter] = useState<string | null>(null);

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

    const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
        const R = 6371;
        const dLat = (lat2 - lat1) * (Math.PI / 180);
        const dLon = (lon2 - lon1) * (Math.PI / 180);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const filteredLocations = useMemo(() => {
        let filtered = locations || [];
        if (search.trim()) {
            const q = search.toLowerCase();
            filtered = filtered.filter(l =>
                l.mosque_name.toLowerCase().includes(q) || l.district.toLowerCase().includes(q)
            );
        }
        // Filter by amenity/filter
        if (activeFilter && locationFilterMappings) {
            const matchingLocationIds = locationFilterMappings
                .filter(m => m.filter_id === activeFilter)
                .map(m => m.location_id);
            filtered = filtered.filter(l => matchingLocationIds.includes(l.id));
        }
        if (userLat && userLon) {
            filtered = [...filtered].sort((a, b) =>
                calculateDistance(userLat, userLon, a.latitude, a.longitude) -
                calculateDistance(userLat, userLon, b.latitude, b.longitude)
            );
        }
        return filtered;
    }, [locations, search, userLat, userLon, activeFilter, locationFilterMappings]);

    // Calculate grid positions for visual map
    const mapData = useMemo(() => {
        if (!filteredLocations.length) return [];

        const lats = filteredLocations.map(l => l.latitude);
        const lons = filteredLocations.map(l => l.longitude);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLon = Math.min(...lons);
        const maxLon = Math.max(...lons);
        const latRange = maxLat - minLat || 0.01;
        const lonRange = maxLon - minLon || 0.01;
        const mapW = SCREEN_WIDTH - 32;
        const mapH = 280;

        return filteredLocations.map((loc, idx) => {
            const x = ((loc.longitude - minLon) / lonRange) * (mapW - 40) + 20;
            const y = ((maxLat - loc.latitude) / latRange) * (mapH - 40) + 20;
            const dist = userLat && userLon
                ? calculateDistance(userLat, userLon, loc.latitude, loc.longitude)
                : null;
            return { ...loc, x, y, dist, isNearest: idx === 0 };
        });
    }, [filteredLocations, userLat, userLon]);

    const selectedData = selectedMosque ? mapData.find(m => m.id === selectedMosque) : null;

    // Color utility for distance badges
    const getDistColor = (dist: number) => {
        if (dist < 1) return { bg: '#ecfdf5', text: '#059669' };
        if (dist < 3) return { bg: '#eff6ff', text: '#2563eb' };
        if (dist < 5) return { bg: '#fffbeb', text: '#d97706' };
        return { bg: '#fef2f2', text: '#dc2626' };
    };

    const openDirections = (lat: number, lon: number) => {
        const url = Platform.select({
            ios: `maps:0,0?q=${lat},${lon}`,
            android: `geo:0,0?q=${lat},${lon}`,
        });
        if (url) Linking.openURL(url);
    };

    if (isLoading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Enhanced Header */}
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <View style={styles.headerContent}>
                    <Text style={[styles.headerTitle, { color: colors.headerText }]}>🗺️ {t('nearbyMosques')}</Text>
                    <View style={styles.statsRow}>
                        <View style={styles.statBadge}>
                            <Text style={styles.statValue}>{filteredLocations.length}</Text>
                            <Text style={styles.statLabel}>{t('found')}</Text>
                        </View>
                        {userLat && mapData.length > 0 && mapData[0].dist !== null && (
                            <View style={styles.statBadge}>
                                <Text style={styles.statValue}>{mapData[0].dist!.toFixed(1)} km</Text>
                                <Text style={styles.statLabel}>{t('nearest')}</Text>
                            </View>
                        )}
                    </View>
                </View>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
                <View style={[styles.searchWrap, { backgroundColor: colors.surface }]}>
                    <Text style={{ fontSize: 14, marginRight: 8 }}>🔍</Text>
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder={t('searchMosques')}
                        value={search}
                        onChangeText={setSearch}
                        placeholderTextColor={colors.textMuted}
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => setSearch('')}>
                            <Text style={{ color: colors.textMuted, fontSize: 16 }}>✕</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Filter Chips */}
            {customFilters && customFilters.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterChipRow} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
                    <TouchableOpacity
                        style={[styles.filterChip, { backgroundColor: !activeFilter ? '#059669' : (isDark ? colors.surfaceElevated : '#f3f4f6') }]}
                        onPress={() => setActiveFilter(null)}
                    >
                        <Text style={[styles.filterChipText, { color: !activeFilter ? '#fff' : colors.text }]}>All</Text>
                    </TouchableOpacity>
                    {customFilters.map((f: any) => (
                        <TouchableOpacity
                            key={f.id}
                            style={[styles.filterChip, { backgroundColor: activeFilter === f.id ? '#059669' : (isDark ? colors.surfaceElevated : '#f3f4f6') }]}
                            onPress={() => setActiveFilter(activeFilter === f.id ? null : f.id)}
                        >
                            <Text style={[styles.filterChipText, { color: activeFilter === f.id ? '#fff' : colors.text }]}>
                                {f.icon} {f.name}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            )}

            {/* Map Area with OpenStreetMap Background */}
            <View style={[styles.mapContainer, { backgroundColor: isDark ? '#0f1f17' : '#ecfdf5' }]}>
                {/* OpenStreetMap static tile background */}
                {filteredLocations.length > 0 && (() => {
                    const lats = filteredLocations.map(l => l.latitude);
                    const lons = filteredLocations.map(l => l.longitude);
                    const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
                    const centerLon = (Math.min(...lons) + Math.max(...lons)) / 2;
                    const latRange = Math.max(...lats) - Math.min(...lats);
                    const lonRange = Math.max(...lons) - Math.min(...lons);
                    // Calculate zoom level based on range (larger range = lower zoom)
                    const maxRange = Math.max(latRange, lonRange);
                    let zoom = 14;
                    if (maxRange > 0.5) zoom = 10;
                    else if (maxRange > 0.2) zoom = 11;
                    else if (maxRange > 0.1) zoom = 12;
                    else if (maxRange > 0.05) zoom = 13;
                    else if (maxRange > 0.01) zoom = 14;
                    else zoom = 15;

                    const mapW = Math.round(SCREEN_WIDTH - 32);
                    const osmUrl = `https://staticmap.openstreetmap.de/staticmap.php?center=${centerLat},${centerLon}&zoom=${zoom}&size=${mapW}x280&maptype=osmarenderer`;
                    return (
                        <Image
                            source={{ uri: osmUrl }}
                            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: isDark ? 0.6 : 0.85 }}
                            resizeMode="cover"
                        />
                    );
                })()}

                {/* User location */}
                {userLat && userLon && (
                    <View style={[styles.userDot, { left: SCREEN_WIDTH / 2 - 16, top: 130 }]}>
                        <View style={styles.userPulse} />
                        <View style={styles.userDotInner} />
                        <Text style={styles.userDotLabel}>You</Text>
                    </View>
                )}

                {/* Mosque markers */}
                {mapData.map((loc) => (
                    <TouchableOpacity
                        key={loc.id}
                        style={[
                            styles.marker,
                            { left: loc.x - 14, top: loc.y - 14 },
                            selectedMosque === loc.id && styles.markerSelected,
                            loc.isNearest && styles.markerNearest,
                        ]}
                        onPress={() => setSelectedMosque(selectedMosque === loc.id ? null : loc.id)}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.markerEmoji, loc.isNearest && { fontSize: 26 }]}>🕌</Text>
                        {loc.isNearest && <View style={styles.nearestDot} />}
                    </TouchableOpacity>
                ))}

                {/* Empty state */}
                {mapData.length === 0 && (
                    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' }}>
                        <Text style={{ fontSize: 32 }}>🔍</Text>
                        <Text style={{ fontSize: 14, color: '#9ca3af', marginTop: 8 }}>No mosques found</Text>
                    </View>
                )}
            </View>

            {/* Selected Mosque Callout */}
            {selectedData && (
                <View style={[styles.callout, { backgroundColor: colors.surface }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.calloutName, { color: colors.text }]} numberOfLines={1}>
                            {selectedData.mosque_name}
                        </Text>
                        <Text style={[styles.calloutDistrict, { color: colors.textMuted }]} numberOfLines={1}>
                            📍 {selectedData.district}
                            {selectedData.dist !== null ? ` · ${selectedData.dist.toFixed(1)} km` : ''}
                        </Text>
                    </View>
                    <View style={styles.calloutActions}>
                        <TouchableOpacity
                            style={[styles.calloutBtn, { backgroundColor: colors.primary }]}
                            onPress={() => { onLocationSelect?.(selectedData.id); onNavigateToHome?.(); }}
                        >
                            <Text style={styles.calloutBtnText}>Select</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.calloutBtn, { backgroundColor: '#3b82f6' }]}
                            onPress={() => onMosqueDetails?.(selectedData.id)}
                        >
                            <Text style={styles.calloutBtnText}>Details</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.calloutBtn, { backgroundColor: '#8b5cf6' }]}
                            onPress={() => openDirections(selectedData.latitude, selectedData.longitude)}
                        >
                            <Text style={styles.calloutBtnText}>📍</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* Enhanced Bottom List */}
            <ScrollView style={styles.bottomList} showsVerticalScrollIndicator={false}>
                {filteredLocations.slice(0, 15).map((loc, idx) => {
                    const dist = userLat && userLon
                        ? calculateDistance(userLat, userLon, loc.latitude, loc.longitude)
                        : null;
                    const isNearest = idx === 0 && dist !== null;
                    const isSelected = selectedMosque === loc.id;
                    const borderColor = isNearest ? '#059669' : isSelected ? colors.primary : (isDark ? '#374151' : '#e5e7eb');
                    const dc = dist !== null ? getDistColor(dist) : null;

                    return (
                        <TouchableOpacity
                            key={loc.id}
                            style={[
                                styles.listItem,
                                {
                                    backgroundColor: isSelected ? (isDark ? '#1e3a2f' : '#ecfdf5') : colors.surface,
                                    borderLeftColor: borderColor,
                                    borderLeftWidth: 4,
                                },
                            ]}
                            onPress={() => setSelectedMosque(loc.id)}
                            activeOpacity={0.7}
                        >
                            <View style={styles.listContent}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                    <Text style={{ fontSize: 18 }}>🕌</Text>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.listName, { color: colors.text }]} numberOfLines={1}>{loc.mosque_name}</Text>
                                        <Text style={[styles.listDist, { color: colors.textMuted }]} numberOfLines={1}>
                                            📍 {loc.district}
                                        </Text>
                                    </View>
                                </View>
                                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                    {dist !== null && dc && (
                                        <View style={[styles.distBadge, { backgroundColor: dc.bg }]}>
                                            <Text style={[styles.distBadgeText, { color: dc.text }]}>{dist.toFixed(1)} km</Text>
                                        </View>
                                    )}
                                    {isNearest && (
                                        <Text style={{ fontSize: 9, color: '#059669', fontWeight: '700' }}>⭐ NEAREST</Text>
                                    )}
                                </View>
                            </View>
                        </TouchableOpacity>
                    );
                })}
                <View style={{ height: 80 }} />
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingTop: 52, paddingHorizontal: 20, paddingBottom: 14 },
    headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },
    statsRow: { flexDirection: 'row', gap: 10 },
    statBadge: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center' },
    statValue: { fontSize: 14, fontWeight: '800', color: '#fff' },
    statLabel: { fontSize: 9, color: '#d1fae5', fontWeight: '600' },

    searchContainer: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
    searchWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 14, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
    searchInput: { flex: 1, paddingVertical: 11, fontSize: 15 },

    filterChipRow: { maxHeight: 44, marginBottom: 6 },
    filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, height: 34 },
    filterChipText: { fontSize: 13, fontWeight: '600' },

    mapContainer: { marginHorizontal: 16, height: 280, borderRadius: 18, overflow: 'hidden', position: 'relative' },
    gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(5,150,105,0.1)' },
    gridLineV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(5,150,105,0.1)' },

    userDot: { position: 'absolute', alignItems: 'center', zIndex: 10 },
    userPulse: { position: 'absolute', width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(59,130,246,0.15)', top: -8, left: -8 },
    userDotInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#3b82f6', borderWidth: 3, borderColor: '#fff' },
    userDotLabel: { fontSize: 9, color: '#3b82f6', fontWeight: '700', marginTop: 2 },

    marker: { position: 'absolute', width: 28, height: 28, justifyContent: 'center', alignItems: 'center', zIndex: 5 },
    markerEmoji: { fontSize: 22 },
    markerSelected: { transform: [{ scale: 1.4 }], zIndex: 20 },
    markerNearest: { zIndex: 15 },
    nearestDot: { position: 'absolute', bottom: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: '#059669', borderWidth: 2, borderColor: '#fff' },

    callout: { marginHorizontal: 16, marginTop: 8, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8 },
    calloutName: { fontSize: 15, fontWeight: '700' },
    calloutDistrict: { fontSize: 12, marginTop: 2 },
    calloutActions: { flexDirection: 'row', gap: 6, marginLeft: 10 },
    calloutBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
    calloutBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },

    bottomList: { flex: 1, paddingHorizontal: 16, marginTop: 8 },
    listItem: { borderRadius: 14, marginBottom: 8, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    listContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14 },
    listName: { fontSize: 14, fontWeight: '700' },
    listDist: { fontSize: 12, marginTop: 2 },
    distBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    distBadgeText: { fontSize: 11, fontWeight: '700' },
});
