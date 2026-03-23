import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Linking, Platform, Image, Dimensions, Animated, Alert,
} from 'react-native';
import { supabase } from '../integrations/supabase/client';
import { useAnalytics } from '../hooks/useAnalytics';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useLocations } from '../hooks/useLocations';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { formatTime12h } from '../utils/formatTime';
import { useCustomFilters, useAllLocationFilters } from '../hooks/useCustomFilters';
import { generateAndShareTimetable } from '../utils/generateTimetable';
import { MosqueAnnouncement } from '../types/prayer.types';
import { useAppSettings } from '../hooks/useAppSettings';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface MosqueDetailsScreenProps {
    locationId: string;
    onBack: () => void;
    onSelectForPrayer?: (locationId: string) => void;
}

/* OSM Static Map Tile Generator */
const OSM_TILE_HEADERS = {
    'User-Agent': 'AdhanZen/1.0 (Islamic Prayer Times App; contact@adhanzen.app)',
    'Accept': 'image/png',
    'Referer': 'https://adhanzen.app',
};

const TileMap = ({ latitude, longitude, zoom = 15 }: { latitude: number, longitude: number, zoom?: number }) => {
    const lonDeg = longitude;
    const latRad = latitude * Math.PI / 180;
    const n = Math.pow(2, zoom);
    
    // Exact tile index (floating point)
    const exactX = (lonDeg + 180) / 360 * n;
    const exactY = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n;
    
    // integer tile indices
    const x = Math.floor(exactX);
    const y = Math.floor(exactY);

    // Pixel offset from the top-left of the center tile
    const offsetX = (exactX - x) * 256;
    const offsetY = (exactY - y) * 256;

    const [tileErrors, setTileErrors] = useState<Record<string, boolean>>({});

    const getTileSource = (tileX: number, tileY: number) => ({
        uri: `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`,
        headers: OSM_TILE_HEADERS,
    });

    return (
        <View style={{ width: '100%', height: 200, backgroundColor: '#e5e7eb', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {/* The 3x3 grid container shifted to exact center */}
            <View style={{
                position: 'absolute',
                width: 256 * 3,
                height: 256 * 3,
                flexDirection: 'row',
                flexWrap: 'wrap',
                transform: [
                    { translateX: -offsetX + 128 }, 
                    { translateY: -offsetY + 128 }
                ]
            }}>
                {[-1, 0, 1].map(dy => 
                    [-1, 0, 1].map(dx => {
                        const key = `${dx}-${dy}`;
                        if (tileErrors[key]) {
                            return (
                                <View key={key} style={{ width: 256, height: 256, backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center' }}>
                                    <Text style={{ fontSize: 24, opacity: 0.3 }}>🗺️</Text>
                                </View>
                            );
                        }
                        return (
                            <Image
                                key={key}
                                source={getTileSource(x + dx, y + dy)}
                                style={{ width: 256, height: 256 }}
                                resizeMode="cover"
                                onError={() => setTileErrors(prev => ({ ...prev, [key]: true }))}
                            />
                        );
                    })
                )}
            </View>
            
            {/* Center Pin overlay */}
            <View style={{ elevation: 5, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
                <Text style={{ fontSize: 36, marginTop: -18, textShadowColor: 'rgba(255,255,255,0.8)', textShadowRadius: 8 }}>📍</Text>
            </View>
            
            {/* Attribution */}
            <View style={{ position: 'absolute', bottom: 4, right: 4, backgroundColor: 'rgba(255,255,255,0.7)', paddingHorizontal: 4, borderRadius: 4 }}>
                <Text style={{ fontSize: 8, color: '#4b5563' }}>© OpenStreetMap contributors</Text>
            </View>
        </View>
    );
};

export const MosqueDetailsScreen = ({ locationId, onBack, onSelectForPrayer }: MosqueDetailsScreenProps) => {
    const { colors } = useTheme();
    const { t } = useLanguage();
    const { data: locations } = useLocations();
    const { prayerTimes: prayers, jummahTime, extraPrayers, forbiddenTimes, isLoading, allPrayerTimes } = usePrayerTimes(locationId);
    const { data: customFilters } = useCustomFilters();
    const { data: locationFilterMappings } = useAllLocationFilters();
    const { trackEvent } = useAnalytics();
    const { isRamadan } = useAppSettings();
    const [photos, setPhotos] = useState<string[]>([]);
    const [photosLoading, setPhotosLoading] = useState(false);
    const [announcements, setAnnouncements] = useState<MosqueAnnouncement[]>([]);
    const [announcementsLoading, setAnnouncementsLoading] = useState(false);

    const mosque = (locations || []).find(l => l.id === locationId);

    // Derived active filters for this mosque
    const mosqueFilters = React.useMemo(() => {
        if (!customFilters || !locationFilterMappings || !locationId) return [];
        return locationFilterMappings
            .filter(m => m.location_id === locationId)
            .map(m => customFilters.find(f => f.id === m.filter_id))
            .filter(Boolean);
    }, [customFilters, locationFilterMappings, locationId]);

    // Load mosque photos from Supabase Storage
    useEffect(() => {
        if (!locationId) return;
        setPhotosLoading(true);
        supabase.storage
            .from('mosque-images')
            .list(locationId, { limit: 20 })
            .then(({ data, error }) => {
                if (!error && data && data.length > 0) {
                    const urls = data
                        .filter(f => f.name.match(/\.(jpg|jpeg|png|webp)$/i))
                        .map(f => {
                            const { data: urlData } = supabase.storage
                                .from('mosque-images')
                                .getPublicUrl(`${locationId}/${f.name}`);
                            return urlData?.publicUrl || '';
                        })
                        .filter(Boolean);
                    setPhotos(urls);
                }
            })
            .finally(() => setPhotosLoading(false));
        // Track analytics view
        trackEvent('mosque_details_viewed', locationId);
    }, [locationId]);

    // Fetch announcements
    useEffect(() => {
        if (!locationId) return;
        setAnnouncementsLoading(true);

        const fetchAnn = async () => {
            try {
                const { data, error } = await supabase
                    .from('mosque_announcements')
                    .select('*')
                    .eq('location_id', locationId)
                    .order('created_at', { ascending: false })
                    .limit(5);

                if (!error && data) {
                    setAnnouncements(data as MosqueAnnouncement[]);
                }
            } catch (err) {
                console.error(err);
            } finally {
                setAnnouncementsLoading(false);
            }
        };

        fetchAnn();
    }, [locationId]);

    if (!mosque) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={[styles.header, { backgroundColor: '#059669' }]}>
                    <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                        <Text style={{ color: '#fff', fontSize: 18 }}>←</Text>
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Mosque Details</Text>
                    <View style={{ width: 36 }} />
                </View>
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ fontSize: 40, marginBottom: 12 }}>🕌</Text>
                    <Text style={{ fontSize: 18, fontWeight: '700', color: '#374151' }}>Mosque not found</Text>
                    <Text style={{ fontSize: 14, color: '#9ca3af', marginTop: 4 }}>It may have been removed or paused</Text>
                </View>
            </View>
        );
    }

    const openDirections = () => {
        const url = Platform.select({
            ios: `maps:0,0?q=${mosque.latitude},${mosque.longitude}`,
            android: `geo:0,0?q=${mosque.latitude},${mosque.longitude}`,
        });
        if (url) Linking.openURL(url);
    };

    const prayerIcons: Record<string, string> = {
        fajr: '🌅', dhuhr: '☀️', asr: '🌤️', maghrib: '🌇', isha: '🌙', jummah: '🕌',
        sahar_end: '🍽️', iftar: '🥘', tharaweeh: '📖', tahajjud: '🌌', ishraq: '🌅'
    };

    const prayerBg: Record<string, string> = {
        fajr: '#e0f2fe', dhuhr: '#fef08a', asr: '#ffedd5',
        maghrib: '#ffe4e6', isha: '#f3e8ff', jummah: '#ccfbf1',
        tahajjud: '#faf5ff', ishraq: '#fff7ed'
    };

    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    // Get proper month-end day
    const getMonthEndDay = (monthName: string): number => {
        const idx = MONTHS.indexOf(monthName);
        if (idx === -1) return 31;
        return new Date(new Date().getFullYear(), idx + 1, 0).getDate();
    };

    // Format date range to show correct month-end (e.g., 24-28 for Feb, 24-30 for Apr)
    const formatDateRange = (dateRange: string, monthName: string): string => {
        if (!dateRange) return dateRange;
        const parts = dateRange.split('-');
        if (parts.length === 2) {
            const start = parseInt(parts[0], 10);
            const end = parseInt(parts[1], 10);
            const monthEnd = getMonthEndDay(monthName);
            // Cap both start and end to the actual month-end
            const cappedStart = Math.min(start, monthEnd);
            const cappedEnd = Math.min(end, monthEnd);
            if (cappedStart !== start || cappedEnd !== end) {
                return `${cappedStart}-${cappedEnd}`;
            }
        }
        return dateRange;
    };

    const MonthlyScheduleView = ({ allPrayerTimes }: { allPrayerTimes: any[] }) => {
        const currentMonthStr = new Date().toLocaleString('en-US', { month: 'long' });
        const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
        const [expanded, setExpanded] = useState(false);

        // Sort logic for date ranges
        const parseDateRange = (rangeText?: string) => {
            if (!rangeText) return 1;
            const pts = rangeText.split('-');
            if (pts.length > 0 && !isNaN(parseInt(pts[0], 10))) return parseInt(pts[0], 10);
            return 1;
        };

        const monthData = allPrayerTimes
            .filter(t => t.month === selectedMonth)
            .sort((a, b) => parseDateRange(a.date_range) - parseDateRange(b.date_range));

        // Helper: get Ramadan-adjusted time or fallback
        const rTime = (pt: any, ramadanKey: string, normalKey: string) => {
            if (isRamadan && pt[ramadanKey]) return pt[ramadanKey];
            return pt[normalKey];
        };

        const scrollViewRef = useRef<ScrollView>(null);
        useEffect(() => {
            if (expanded) {
                const mIndex = MONTHS.indexOf(selectedMonth);
                scrollViewRef.current?.scrollTo({ x: mIndex * 80, animated: true });
            }
        }, [selectedMonth, expanded]);

        if (!expanded) {
            return (
                <TouchableOpacity
                    style={styles.monthlyScheduleToggleBtn}
                    activeOpacity={0.8}
                    onPress={() => setExpanded(true)}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={[styles.monthlyScheduleIconBg, isRamadan && { backgroundColor: '#fef3c7' }]}>
                            <Text style={{ fontSize: 20 }}>{isRamadan ? '🌙' : '📅'}</Text>
                        </View>
                        <View>
                            <Text style={{ fontWeight: '700', fontSize: 16, color: '#1f2937' }}>
                                {isRamadan ? 'Ramadan Timetable' : 'Monthly Timetable'}
                            </Text>
                            <Text style={{ color: '#6b7280', fontSize: 13, marginTop: 2 }}>
                                {isRamadan ? 'View Ramadan schedule with Sahar, Iftar & Tharaweeh' : 'View full schedule for all months'}
                            </Text>
                        </View>
                    </View>
                    <Text style={{ fontSize: 20, color: '#9ca3af' }}>›</Text>
                </TouchableOpacity>
            );
        }

        // Check if any prayer time in the month has Ramadan data
        const hasRamadanData = monthData.some(pt => pt.sahar_end || pt.ifthar_time || pt.tharaweeh);

        return (
            <View style={styles.monthlyScheduleContainer}>
                <View style={[styles.monthlyScheduleHeader, isRamadan && { borderBottomColor: '#e9d5ff' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 20 }}>{isRamadan ? '🌙' : '📅'}</Text>
                        <Text style={{ fontSize: 18, fontWeight: '800', color: isRamadan ? '#7c3aed' : '#1f2937' }}>
                            {isRamadan ? 'Ramadan Schedule' : 'Monthly Schedule'}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => setExpanded(false)}>
                        <Text style={{ color: '#ef4444', fontWeight: '600', padding: 4 }}>Close</Text>
                    </TouchableOpacity>
                </View>

                {/* Ramadan Banner */}
                {isRamadan && (
                    <View style={{ backgroundColor: '#faf5ff', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: '#e9d5ff' }}>
                        <Text style={{ fontSize: 14 }}>🌙</Text>
                        <Text style={{ fontSize: 12, color: '#7c3aed', fontWeight: '600', flex: 1 }}>Ramadan Mode Active — Showing adjusted timings</Text>
                    </View>
                )}

                {/* Month Chips */}
                <ScrollView
                    ref={scrollViewRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.monthChipScroll}
                    contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
                >
                    {MONTHS.map(m => {
                        const hasData = allPrayerTimes.some(pt => pt.month === m);
                        const isSelected = selectedMonth === m;
                        return (
                            <TouchableOpacity
                                key={m}
                                style={[
                                    styles.monthChip,
                                    isSelected ? styles.monthChipSelected : !hasData ? styles.monthChipEmpty : null
                                ]}
                                onPress={() => setSelectedMonth(m)}
                            >
                                <Text style={[
                                    styles.monthChipText,
                                    isSelected ? styles.monthChipTextSelected : !hasData ? styles.monthChipTextEmpty : null
                                ]}>
                                    {m.slice(0, 3)}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                <View style={{ padding: 16 }}>
                    {monthData.length === 0 ? (
                        <View style={{ alignItems: 'center', paddingVertical: 24, backgroundColor: '#f9fafb', borderRadius: 14 }}>
                            <Text style={{ fontSize: 24, marginBottom: 8 }}>📭</Text>
                            <Text style={{ color: '#6b7280', fontWeight: '500' }}>No schedule available for {selectedMonth}</Text>
                        </View>
                    ) : (
                        monthData.map((pt, index) => (
                            <View key={pt.id || index} style={[styles.msCard, isRamadan && { borderColor: '#e9d5ff' }]}>
                                <View style={[styles.msCardHeader, isRamadan && { backgroundColor: '#faf5ff' }]}>
                                    <Text style={[styles.msCardDateRange, isRamadan && { color: '#7c3aed' }]}>Day {formatDateRange(pt.date_range, selectedMonth)}</Text>
                                    {isRamadan && <Text style={{ fontSize: 11, color: '#a78bfa' }}>🌙 Ramadan</Text>}
                                </View>
                                <View style={styles.msGrid}>
                                    <View style={styles.msCol}>
                                        <Text style={styles.msColHeader}>Salah</Text>
                                        <Text style={styles.msRowHeader}>🌅 Fajr</Text>
                                        <Text style={styles.msRowHeader}>☀️ Zuhr</Text>
                                        <Text style={styles.msRowHeader}>🌤️ Asr</Text>
                                        <Text style={styles.msRowHeader}>🌇 Maghrib</Text>
                                        <Text style={styles.msRowHeader}>🌙 Isha</Text>
                                    </View>
                                    <View style={styles.msCol}>
                                        <Text style={styles.msColHeader}>Azaan</Text>
                                        <Text style={styles.msRowCell}>{formatTime12h(pt.fajr_adhan)}</Text>
                                        <Text style={styles.msRowCell}>{formatTime12h(pt.dhuhr_adhan)}</Text>
                                        <Text style={styles.msRowCell}>{formatTime12h(pt.asr_adhan)}</Text>
                                        <Text style={styles.msRowCell}>{formatTime12h(isRamadan && pt.maghrib_ramadan_adhan ? pt.maghrib_ramadan_adhan : pt.maghrib_adhan)}</Text>
                                        <Text style={styles.msRowCell}>{formatTime12h(pt.isha_adhan)}</Text>
                                    </View>
                                    <View style={styles.msCol}>
                                        <Text style={styles.msColHeader}>Iqamah</Text>
                                        <Text style={[styles.msRowCell, { color: isRamadan ? '#7c3aed' : '#059669', fontWeight: '700' }]}>{formatTime12h(rTime(pt, 'fajr_ramadan_iqamah', 'fajr_iqamah'))}</Text>
                                        <Text style={[styles.msRowCell, { color: '#059669', fontWeight: '700' }]}>{formatTime12h(pt.dhuhr_iqamah)}</Text>
                                        <Text style={[styles.msRowCell, { color: '#059669', fontWeight: '700' }]}>{formatTime12h(pt.asr_iqamah)}</Text>
                                        <Text style={[styles.msRowCell, { color: isRamadan ? '#7c3aed' : '#059669', fontWeight: '700' }]}>{formatTime12h(rTime(pt, 'maghrib_ramadan_iqamah', 'maghrib_iqamah'))}</Text>
                                        <Text style={[styles.msRowCell, { color: isRamadan ? '#7c3aed' : '#059669', fontWeight: '700' }]}>{formatTime12h(rTime(pt, 'isha_ramadan_iqamah', 'isha_iqamah'))}</Text>
                                    </View>
                                </View>
                                {pt.jummah_adhan && (
                                    <View style={styles.msJummahRow}>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f766e', flex: 1 }}>🕌 Jummah</Text>
                                        <Text style={{ fontSize: 13, color: '#3b82f6', flex: 1 }}>{formatTime12h(pt.jummah_adhan)}</Text>
                                        <Text style={{ fontSize: 13, color: '#059669', fontWeight: '700', flex: 1 }}>{formatTime12h(pt.jummah_iqamah)}</Text>
                                    </View>
                                )}
                                {/* Ramadan Timings Row */}
                                {isRamadan && (pt.sahar_end || pt.ifthar_time || pt.tharaweeh) && (
                                    <View style={styles.msRamadanRow}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                            <Text style={{ fontSize: 14 }}>🌙</Text>
                                            <Text style={{ fontSize: 13, fontWeight: '800', color: '#7c3aed' }}>Ramadan Timings</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
                                            {pt.sahar_end && (
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={{ fontSize: 18, marginBottom: 2 }}>🍽️</Text>
                                                    <Text style={{ fontSize: 10, color: '#6b7280', fontWeight: '600' }}>Sahar End</Text>
                                                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#7c3aed' }}>{formatTime12h(pt.sahar_end)}</Text>
                                                </View>
                                            )}
                                            {pt.ifthar_time && (
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={{ fontSize: 18, marginBottom: 2 }}>🥘</Text>
                                                    <Text style={{ fontSize: 10, color: '#6b7280', fontWeight: '600' }}>Iftar</Text>
                                                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#7c3aed' }}>{formatTime12h(pt.ifthar_time)}</Text>
                                                </View>
                                            )}
                                            {pt.tharaweeh && (
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={{ fontSize: 18, marginBottom: 2 }}>📖</Text>
                                                    <Text style={{ fontSize: 10, color: '#6b7280', fontWeight: '600' }}>Tharaweeh</Text>
                                                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#7c3aed' }}>{formatTime12h(pt.tharaweeh)}</Text>
                                                </View>
                                            )}
                                        </View>
                                    </View>
                                )}
                            </View>
                        ))
                    )}
                </View>
            </View>
        );
    };

    const getTranslatedName = (prayer: any) => {
        if (prayer.type === 'jummah') return t('jummah') || 'Jummah';
        if (prayer.type === 'sahar_end') return t('saharEnd') || 'Sahar End';
        if (prayer.type === 'iftar') return t('iftar') || 'Iftar';
        if (prayer.type === 'tharaweeh') return t('tharaweeh') || 'Tharaweeh';
        if (prayer.type === 'tahajjud') return t('tahajjud') || 'Tahajjud';
        if (prayer.type === 'ishraq') return t('ishraq') || 'Ishraq';
        return t(prayer.type) || prayer.name;
    };

    return (
        <View style={[styles.container, { backgroundColor: '#f0fdf4' }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={{ color: '#fff', fontSize: 18 }}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle} numberOfLines={1}>
                    {mosque.mosque_name}
                </Text>
                <View style={{ width: 36 }} />
            </View>

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
                {/* Photo Gallery Carousel */}
                {photos.length > 0 && (
                    <MosquePhotoCarousel photos={photos} />
                )}

                {/* Mosque Info Card */}
                <View style={styles.infoCard}>
                    <Text style={{ fontSize: 32, textAlign: 'center', marginBottom: 8 }}>🕌</Text>
                    <Text style={styles.mosqueName}>{mosque.mosque_name}</Text>
                    <Text style={styles.mosqueDistrict}>📍 {mosque.district}</Text>

                    {/* Dynamic Facilities */}
                    <View style={styles.facilitiesRow}>
                        {mosqueFilters.map((f: any) => (
                            <Badge key={f.id} icon={f.icon} label={f.name} color={f.color ? f.color + '20' : '#f0fdf4'} />
                        ))}
                    </View>

                    {mosque.mosque_capacity && (() => {
                        const cap = parseInt(mosque.mosque_capacity || '0', 10);
                        if (!cap || isNaN(cap)) return (
                            <Text style={styles.capacityText}>👥 Capacity: {mosque.mosque_capacity}</Text>
                        );
                        // Estimate occupancy based on current prayer + day
                        const now = new Date();
                        const hour = now.getHours();
                        const isJummahDay = now.getDay() === 5; // Friday
                        let estimatedPct = 0.35; // default
                        if (isJummahDay && hour >= 12 && hour <= 14) estimatedPct = 0.95; // Jummah
                        else if (hour >= 18 && hour <= 20) estimatedPct = 0.70; // Maghrib/Isha
                        else if (hour >= 4 && hour <= 6) estimatedPct = 0.25; // Fajr
                        else if (hour >= 12 && hour <= 14) estimatedPct = 0.50; // Zuhr
                        else if (hour >= 15 && hour <= 17) estimatedPct = 0.45; // Asr
                        const estimated = Math.round(cap * estimatedPct);
                        const pctFill = Math.min(estimatedPct * 100, 100);
                        const barColor = pctFill >= 85 ? '#ef4444' : pctFill >= 60 ? '#f59e0b' : '#10b981';
                        const statusLabel = pctFill >= 85 ? 'Usually Full' : pctFill >= 60 ? 'Filling Up' : 'Space Available';
                        const statusBg = pctFill >= 85 ? '#fef2f2' : pctFill >= 60 ? '#fffbeb' : '#ecfdf5';
                        return (
                            <View style={styles.capacityContainer}>
                                <View style={styles.capacityHeader}>
                                    <Text style={styles.capacityLabel}>👥 Capacity</Text>
                                    <View style={[styles.capacityBadge, { backgroundColor: statusBg }]}>
                                        <View style={[styles.capacityDot, { backgroundColor: barColor }]} />
                                        <Text style={[styles.capacityBadgeText, { color: barColor }]}>{statusLabel}</Text>
                                    </View>
                                </View>
                                <View style={styles.capacityBarTrack}>
                                    <View style={[styles.capacityBarFill, { width: `${pctFill}%`, backgroundColor: barColor }]} />
                                </View>
                                <View style={styles.capacityFooter}>
                                    <Text style={styles.capacityCount}>~{estimated} / {cap}</Text>
                                    <Text style={[styles.capacityPct, { color: barColor }]}>{Math.round(pctFill)}%</Text>
                                </View>
                            </View>
                        );
                    })()}

                    {/* Action Buttons */}
                    <View style={styles.actionsRow}>
                        <TouchableOpacity style={styles.primaryBtn} onPress={() => onSelectForPrayer?.(locationId)} activeOpacity={0.8}>
                            <Text style={styles.primaryBtnText}>🏠 {t('selectForPrayer')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.secondaryBtn} onPress={openDirections} activeOpacity={0.8}>
                            <Text style={styles.secondaryBtnText}>📍</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.secondaryBtn, { backgroundColor: '#dbeafe' }]} onPress={async () => {
                            try {
                                const rows = (prayers || []).filter(p => p.type !== 'tarawih' && p.type !== 'sahar_end' && p.type !== 'iftar').map(p => ({
                                    name: p.name,
                                    adhan: p.adhan ? formatTime12h(p.adhan) : '',
                                    iqamah: p.iqamah ? formatTime12h(p.iqamah) : '',
                                }));
                                await generateAndShareTimetable(mosque.mosque_name, rows, 'Current', new Date().toLocaleDateString('en', { month: 'long', year: 'numeric' }));
                            } catch {
                                Alert.alert('Error', 'Failed to generate PDF');
                            }
                        }} activeOpacity={0.8}>
                            <Text style={[styles.secondaryBtnText, { color: '#3b82f6' }]}>📄</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Contact info */}
                    {mosque.sahar_food_contact_number && (
                        <TouchableOpacity
                            style={styles.contactRow}
                            onPress={() => Linking.openURL(`tel:${mosque.sahar_food_contact_number}`)}
                        >
                            <Text style={{ fontSize: 13, color: '#059669', fontWeight: '600' }}>📞 Sahar Food: {mosque.sahar_food_contact_number}</Text>
                            {mosque.sahar_food_time && <Text style={{ fontSize: 12, color: '#9ca3af' }}> ({mosque.sahar_food_time})</Text>}
                        </TouchableOpacity>
                    )}
                </View>

                {/* Announcements Section */}
                {!announcementsLoading && announcements.length > 0 && (
                    <View style={styles.announcementCard}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                            <Text style={{ fontSize: 18, marginRight: 8 }}>📢</Text>
                            <Text style={styles.sectionLabel}>Announcements</Text>
                        </View>
                        {announcements.map((ann, idx) => (
                            <View key={ann.id} style={[styles.announcementItem, idx === announcements.length - 1 ? { borderBottomWidth: 0, paddingBottom: 0 } : {}]}>
                                <Text style={styles.announcementTitle}>{ann.title}</Text>
                                <Text style={styles.announcementBody}>{ann.body}</Text>
                                <Text style={styles.announcementDate}>
                                    {new Date(ann.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}

                {isLoading ? (
                    <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                        <ActivityIndicator color="#059669" size="large" />
                        <Text style={{ color: '#9ca3af', marginTop: 12, fontSize: 14 }}>Loading prayer times...</Text>
                    </View>
                ) : (
                    <>
                        <Text style={styles.sectionLabel}>Today's Prayer Times</Text>
                        {prayers && prayers.length > 0 ? (
                            <View style={styles.prayerTableCard}>
                                {/* Single Header Row */}
                                <View style={styles.tableHeaderRow}>
                                    <Text style={[styles.tableHeaderCol, { flex: 1.3 }]}>{t('salah') || 'Salah'}</Text>
                                    <Text style={[styles.tableHeaderCol, { textAlign: 'center' }]}>{t('adhan') || 'Azaan'}</Text>
                                    <Text style={[styles.tableHeaderCol, { textAlign: 'center' }]}>{t('iqamah') || 'Iqamah'}</Text>
                                </View>
                                {/* 5 Daily + Jummah rows */}
                                {prayers.map((prayer: any, idx: number) => (
                                    <View key={`${prayer.type}-${idx}`} style={[styles.tableRow, { backgroundColor: prayerBg[prayer.type] || '#f9fafb' }]}>
                                        <View style={{ flex: 1.3, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <Text style={{ fontSize: 14 }}>{prayerIcons[prayer.type] || '🕐'}</Text>
                                            <Text style={styles.tableRowName}>{getTranslatedName(prayer)}</Text>
                                        </View>
                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                            <Text style={[styles.tableRowTime, { color: '#3b82f6' }]}>{formatTime12h(prayer.adhan)}</Text>
                                        </View>
                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                            <Text style={[styles.tableRowTime, { color: '#059669' }]}>
                                                {prayer.type === 'jummah' ? `${t('khutbah') || 'Khutbah'}: ${formatTime12h(prayer.iqamah)}` : formatTime12h(prayer.iqamah)}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                                {/* Always show Jummah in mosque details (even on non-Fridays) */}
                                {jummahTime && !prayers.some((p: any) => p.type === 'jummah') && (
                                    <View style={[styles.tableRow, { backgroundColor: prayerBg['jummah'] || '#f0fdfa' }]}>
                                        <View style={{ flex: 1.3, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <Text style={{ fontSize: 14 }}>🕌</Text>
                                            <Text style={styles.tableRowName}>{t('jummah') || 'Jummah'}</Text>
                                        </View>
                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                            <Text style={[styles.tableRowTime, { color: '#3b82f6' }]}>{formatTime12h(jummahTime.adhan)}</Text>
                                        </View>
                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                            <Text style={[styles.tableRowTime, { color: '#059669' }]}>
                                                {`${t('khutbah') || 'Khutbah'}: ${formatTime12h(jummahTime.iqamah)}`}
                                            </Text>
                                        </View>
                                    </View>
                                )}
                                {/* Tahajjud & Ishraq */}
                                {extraPrayers && extraPrayers.length > 0 && (
                                    <>
                                        <View style={styles.specialDivider}>
                                            <Text style={styles.specialDividerText}>🌌 {t('specialPrayers') || 'Special Prayers'}</Text>
                                        </View>
                                        {extraPrayers.map((ep: any, idx: number) => (
                                            <View key={`extra-${ep.type}-${idx}`} style={[styles.tableRow, { backgroundColor: prayerBg[ep.type] || '#f9fafb' }]}>
                                                <View style={{ flex: 1.3, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                    <Text style={{ fontSize: 14 }}>{prayerIcons[ep.type] || '🕐'}</Text>
                                                    <Text style={styles.tableRowName}>{getTranslatedName(ep)}</Text>
                                                </View>
                                                <View style={{ flex: 1, alignItems: 'center' }}>
                                                    <Text style={[styles.tableRowTime, { color: '#6b21a8' }]}>
                                                        {ep.type === 'tahajjud' ? `${formatTime12h(ep.adhan)}` : formatTime12h(ep.adhan)}
                                                    </Text>
                                                </View>
                                                <View style={{ flex: 1, alignItems: 'center' }}>
                                                    <Text style={[styles.tableRowTime, { color: '#6b21a8' }]}>
                                                        {ep.type === 'tahajjud' && ep.iqamah !== ep.adhan ? `→ ${formatTime12h(ep.iqamah)}` : '—'}
                                                    </Text>
                                                </View>
                                            </View>
                                        ))}
                                    </>
                                )}
                            </View>
                        ) : (
                            <View style={styles.emptyState}>
                                <Text style={{ fontSize: 32, marginBottom: 8 }}>📭</Text>
                                <Text style={styles.emptyTitle}>No prayer times available</Text>
                                <Text style={styles.emptyText}>Prayer times for this mosque haven't been added yet</Text>
                            </View>
                        )}

                        {/* Full Month Schedule Toggle */}
                        {mosque.show_month_schedule && allPrayerTimes && allPrayerTimes.length > 0 && (
                            <MonthlyScheduleView allPrayerTimes={allPrayerTimes} />
                        )}
                    </>
                )}

                {/* Forbidden Times */}
                {forbiddenTimes && forbiddenTimes.length > 0 && (
                    <>
                        <Text style={[styles.sectionLabel, { marginTop: 20 }]}>Forbidden Times</Text>
                        <View style={styles.forbiddenCard}>
                            {forbiddenTimes.map((ft, idx) => (
                                <View key={idx} style={styles.forbiddenRow}>
                                    <Text style={{ fontSize: 13, color: '#92400e', fontWeight: '500' }}>
                                        {ft.type === 'sunrise' ? '🌅' : ft.type === 'noon' ? '☀️' : '🌇'} {ft.name}
                                    </Text>
                                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#b45309' }}>{formatTime12h(ft.time)}</Text>
                                </View>
                            ))}
                        </View>
                    </>
                )}

                {/* Location & Map View */}
                <View style={{ marginTop: 20 }}>
                    <Text style={styles.sectionLabel}>Location & Directions</Text>
                    <View style={styles.mapCard}>
                        <TouchableOpacity activeOpacity={0.8} onPress={openDirections}>
                            <TileMap latitude={mosque.latitude} longitude={mosque.longitude} zoom={15} />
                        </TouchableOpacity>
                        <View style={styles.mapActionRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.mapAddressName}>{mosque.mosque_name}</Text>
                                <Text style={styles.mapAddressDist}>📍 {mosque.district}</Text>
                            </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 14 }}>
                            <TouchableOpacity
                                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#059669', paddingVertical: 12, borderRadius: 12 }}
                                activeOpacity={0.8}
                                onPress={() => {
                                    const url = Platform.select({
                                        ios: `https://maps.apple.com/?daddr=${mosque.latitude},${mosque.longitude}&dirflg=d`,
                                        android: `https://www.google.com/maps/dir/?api=1&destination=${mosque.latitude},${mosque.longitude}&travelmode=driving`,
                                    });
                                    if (url) Linking.openURL(url);
                                }}
                            >
                                <Text style={{ fontSize: 16 }}>🧭</Text>
                                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Get Directions</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1.5, borderColor: '#059669', alignItems: 'center', justifyContent: 'center' }}
                                activeOpacity={0.8}
                                onPress={openDirections}
                            >
                                <Text style={{ fontSize: 16 }}>📍</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </View>
    );
};


const Badge = ({ icon, label, color }: { icon: string; label: string; color: string }) => (
    <View style={[styles.badge, { backgroundColor: color }]}>
        <Text style={{ fontSize: 11, fontWeight: '600', color: '#374151' }}>{icon} {label}</Text>
    </View>
);

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16, backgroundColor: '#059669' },
    backBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10 },
    headerTitle: { fontSize: 17, fontWeight: '700', flex: 1, textAlign: 'center', color: '#fff' },

    // Photos
    photoGallery: { marginBottom: 16 },

    // Info Card
    infoCard: { borderRadius: 22, padding: 24, marginBottom: 20, alignItems: 'center', backgroundColor: '#fff', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10 },
    mosqueName: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 4, color: '#1f2937' },
    mosqueDistrict: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 14 },
    facilitiesRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginBottom: 16 },
    badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
    capacityText: { fontSize: 13, color: '#6b7280', marginBottom: 12 },
    capacityContainer: { width: '100%', marginBottom: 16, backgroundColor: '#f9fafb', borderRadius: 14, padding: 14 },
    capacityHeader: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, marginBottom: 8 },
    capacityLabel: { fontSize: 13, fontWeight: '700' as const, color: '#374151' },
    capacityBadge: { flexDirection: 'row' as const, alignItems: 'center' as const, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, gap: 5 },
    capacityDot: { width: 7, height: 7, borderRadius: 4 },
    capacityBadgeText: { fontSize: 11, fontWeight: '700' as const },
    capacityBarTrack: { height: 8, backgroundColor: '#e5e7eb', borderRadius: 4, overflow: 'hidden' as const },
    capacityBarFill: { height: '100%' as any, borderRadius: 4 },
    capacityFooter: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, marginTop: 6 },
    capacityCount: { fontSize: 11, color: '#6b7280', fontWeight: '500' as const },
    capacityPct: { fontSize: 11, fontWeight: '700' as const },
    actionsRow: { flexDirection: 'row', gap: 10, width: '100%' },
    primaryBtn: { flex: 1, backgroundColor: '#059669', paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
    primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    secondaryBtn: { width: 50, paddingVertical: 13, borderRadius: 14, borderWidth: 1.5, borderColor: '#059669', alignItems: 'center', justifyContent: 'center' },
    secondaryBtnText: { fontSize: 18 },
    contactRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#f3f4f6' },

    sectionLabel: {
        fontSize: 18,
        fontWeight: '800',
        color: '#1f2937',
        marginBottom: 12,
        marginLeft: 4,
    },
    announcementCard: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    announcementItem: {
        borderBottomWidth: 1,
        borderBottomColor: '#f3f4f6',
        paddingBottom: 12,
        marginBottom: 12,
    },
    announcementTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1f2937',
        marginBottom: 4,
    },
    announcementBody: {
        fontSize: 14,
        color: '#4b5563',
        lineHeight: 20,
        marginBottom: 6,
    },
    announcementDate: {
        fontSize: 12,
        color: '#9ca3af',
    },
    prayerTableCard: { backgroundColor: '#fff', borderRadius: 18, padding: 16, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10 },
    tableHeaderRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: '#d1d5db', marginBottom: 4 },
    tableHeaderCol: { flex: 1, fontSize: 11, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5 },
    tableRow: { flexDirection: 'row', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#e5e7eb', alignItems: 'center', borderRadius: 10, paddingHorizontal: 8, marginBottom: 2 },
    tableRowName: { fontSize: 15, fontWeight: '700', color: '#374151' },
    tableRowTime: { fontSize: 15, fontWeight: '600' },
    specialDivider: { paddingVertical: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: '#e9d5ff' },
    specialDividerText: { fontSize: 13, fontWeight: '700', color: '#6b21a8', letterSpacing: 0.5 },
    timeLabel: { fontSize: 10, color: '#9ca3af', fontWeight: '600', marginBottom: 2 },
    timeValue: { fontSize: 15, fontWeight: '700' },

    // Empty
    emptyState: { alignItems: 'center', paddingVertical: 30 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginBottom: 6 },
    emptyText: { fontSize: 14, color: '#9ca3af', textAlign: 'center' },

    // Forbidden
    forbiddenCard: { borderRadius: 16, borderWidth: 1.5, borderColor: '#fde68a', backgroundColor: '#fffbeb', padding: 16, gap: 10 },
    forbiddenRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

    // Map View
    mapCard: { borderRadius: 18, backgroundColor: '#fff', overflow: 'hidden', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10, marginTop: 4 },
    mapImage: { width: '100%', height: 180, backgroundColor: '#e5e7eb' },
    mapActionRow: { flexDirection: 'row', alignItems: 'center', padding: 16 },
    mapAddressName: { fontSize: 16, fontWeight: '700', color: '#1f2937' },
    mapAddressDist: { fontSize: 13, color: '#6b7280', marginTop: 2 },
    mapDirectionBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f0fdf4', alignItems: 'center', justifyContent: 'center' },

    // Monthly Schedule
    monthlyScheduleToggleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', padding: 16, borderRadius: 18, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10, marginTop: 20 },
    monthlyScheduleIconBg: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' },
    monthlyScheduleContainer: { backgroundColor: '#fff', borderRadius: 18, marginTop: 20, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 10, overflow: 'hidden' },
    monthlyScheduleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
    monthChipScroll: { borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
    monthChip: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 3, borderBottomColor: 'transparent' },
    monthChipSelected: { borderBottomColor: '#059669' },
    monthChipEmpty: { opacity: 0.5 },
    monthChipText: { fontSize: 14, fontWeight: '600', color: '#4b5563' },
    monthChipTextSelected: { color: '#059669', fontWeight: '800' },
    monthChipTextEmpty: { color: '#9ca3af' },

    msCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
    msCardHeader: { backgroundColor: '#f9fafb', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
    msCardDateRange: { fontSize: 14, fontWeight: '700', color: '#1f2937' },
    msGrid: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12 },
    msCol: { flex: 1, gap: 10 },
    msColHeader: { fontSize: 11, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', marginBottom: 4 },
    msRowHeader: { fontSize: 13, fontWeight: '600', color: '#4b5563', height: 20 },
    msRowCell: { fontSize: 13, color: '#374151', height: 20 },
    msJummahRow: { flexDirection: 'row', backgroundColor: '#f0fdfa', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#ccfbf1' },
    msRamadanRow: { backgroundColor: '#faf5ff', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#e9d5ff' },
});

// Image Carousel Component
const MosquePhotoCarousel = ({ photos }: { photos: string[] }) => {
    const scrollViewRef = useRef<ScrollView>(null);
    const [activeIndex, setActiveIndex] = useState(0);

    // Auto-scroll effect
    useEffect(() => {
        if (photos.length <= 1) return;

        const scrollWidth = SCREEN_WIDTH - 32; // Full width minus container padding
        const interval = setInterval(() => {
            const nextIndex = (activeIndex + 1) % photos.length;
            scrollViewRef.current?.scrollTo({ x: nextIndex * scrollWidth, animated: true });
            setActiveIndex(nextIndex);
        }, 3000); // Change image every 3 seconds

        return () => clearInterval(interval);
    }, [activeIndex, photos.length]);

    const handleScroll = (event: any) => {
        const scrollPosition = event.nativeEvent.contentOffset.x;
        const scrollWidth = SCREEN_WIDTH - 32;
        const index = Math.round(scrollPosition / scrollWidth);
        setActiveIndex(index);
    };

    const containerStyle = {
        width: SCREEN_WIDTH - 32, // Match the padding of the parent ScrollView container
        height: 220,
        borderRadius: 16,
        overflow: 'hidden' as const,
        marginBottom: 20,
        backgroundColor: '#e5e7eb',
    };

    return (
        <View style={containerStyle}>
            <ScrollView
                ref={scrollViewRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleScroll}
                style={{ flex: 1 }}
            >
                {photos.map((url, idx) => (
                    <Image
                        key={idx}
                        source={{ uri: url }}
                        style={{ width: SCREEN_WIDTH - 32, height: 220, backgroundColor: '#e5e7eb' }}
                        resizeMode="cover"
                    />
                ))}
            </ScrollView>

            {/* Pagination Dots */}
            {photos.length > 1 && (
                <View style={{
                    position: 'absolute', bottom: 12, left: 0, right: 0,
                    flexDirection: 'row', justifyContent: 'center', gap: 6,
                }}>
                    {photos.map((_, idx) => (
                        <View
                            key={idx}
                            style={{
                                width: activeIndex === idx ? 20 : 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: activeIndex === idx ? 'white' : 'rgba(255,255,255,0.5)',
                            }}
                        />
                    ))}
                </View>
            )}
        </View>
    );
};
