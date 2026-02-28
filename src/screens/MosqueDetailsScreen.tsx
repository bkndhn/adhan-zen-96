import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Linking, Platform, Image, Dimensions, Animated, Alert,
} from 'react-native';
import { supabase } from '../integrations/supabase/client';
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { useLocations } from '../hooks/useLocations';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { formatTime12h } from '../utils/formatTime';
import { useCustomFilters, useAllLocationFilters } from '../hooks/useCustomFilters';
import { generateAndShareTimetable } from '../utils/generateTimetable';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface MosqueDetailsScreenProps {
    locationId: string;
    onBack: () => void;
    onSelectForPrayer?: (locationId: string) => void;
}

export const MosqueDetailsScreen = ({ locationId, onBack, onSelectForPrayer }: MosqueDetailsScreenProps) => {
    const { colors } = useTheme();
    const { t } = useLanguage();
    const { data: locations } = useLocations();
    const { prayerTimes: prayers, forbiddenTimes, isLoading } = usePrayerTimes(locationId);
    const { data: customFilters } = useCustomFilters();
    const { data: locationFilterMappings } = useAllLocationFilters();
    const [photos, setPhotos] = useState<string[]>([]);
    const [photosLoading, setPhotosLoading] = useState(false);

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
        fajr: '🌅', dhuhr: '☀️', asr: '🌤️', maghrib: '🌇', isha: '🌙',
        jummah: '🕌', tarawih: '🌙', tharaweeh: '🌟', tahajjud: '🌌',
        ishraq: '🌄', sahar_end: '🍽️', iftar: '🍽️',
    };

    const prayerBg: Record<string, string> = {
        fajr: '#eef2ff', dhuhr: '#fffbeb', asr: '#fff7ed', maghrib: '#fff1f2',
        isha: '#faf5ff', jummah: '#f0fdfa', tarawih: '#faf5ff', tharaweeh: '#faf5ff',
        tahajjud: '#f0f0ff', ishraq: '#fffff0', sahar_end: '#fffbeb', iftar: '#fffbeb',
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
                {/* Photo Gallery */}
                {photos.length > 0 && (
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.photoGallery}
                        contentContainerStyle={{ gap: 10 }}
                    >
                        {photos.map((url, idx) => (
                            <Image
                                key={idx}
                                source={{ uri: url }}
                                style={styles.photoImage}
                                resizeMode="cover"
                            />
                        ))}
                    </ScrollView>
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
                        else if (hour >= 12 && hour <= 14) estimatedPct = 0.50; // Dhuhr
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

                {/* Prayer Times */}
                <Text style={styles.sectionLabel}>Today's Prayer Times</Text>

                {isLoading ? (
                    <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                        <ActivityIndicator color="#059669" size="large" />
                        <Text style={{ color: '#9ca3af', marginTop: 12, fontSize: 14 }}>Loading prayer times...</Text>
                    </View>
                ) : prayers && prayers.length > 0 ? (
                    <View style={{ gap: 8 }}>
                        {prayers.map((prayer: any, idx: number) => (
                            <PrayerCard
                                key={`${prayer.name}-${idx}`}
                                prayer={prayer}
                                icon={prayerIcons[prayer.type] || '🕐'}
                                bgColor={prayerBg[prayer.type] || '#f9fafb'}
                                index={idx}
                            />
                        ))}
                    </View>
                ) : (
                    <View style={styles.emptyState}>
                        <Text style={{ fontSize: 32, marginBottom: 8 }}>📭</Text>
                        <Text style={styles.emptyTitle}>No prayer times available</Text>
                        <Text style={styles.emptyText}>Prayer times for this mosque haven't been added yet</Text>
                    </View>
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
            </ScrollView>
        </View>
    );
};

const PrayerCard = ({ prayer, icon, bgColor, index }: any) => {
    const fadeAnim = React.useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 350,
            delay: index * 50,
            useNativeDriver: true,
        }).start();
    }, []);

    return (
        <Animated.View style={[
            styles.prayerCard,
            { backgroundColor: bgColor },
            prayer.isNext && styles.nextPrayer,
            { opacity: fadeAnim, transform: [{ translateY: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }
        ]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 18 }}>{icon}</Text>
                <View>
                    <Text style={styles.prayerNameText}>{prayer.name}</Text>
                    {prayer.isNext && <Text style={styles.nextBadge}>NEXT ▶</Text>}
                </View>
            </View>
            {prayer.timeOnly ? (
                <View style={{ alignItems: 'center' }}>
                    <Text style={styles.timeLabel}>Time</Text>
                    <Text style={[styles.timeValue, { color: '#059669' }]}>{formatTime12h(prayer.adhan)}</Text>
                </View>
            ) : (
                <View style={{ flexDirection: 'row', gap: 20 }}>
                    <View style={{ alignItems: 'center' }}>
                        <Text style={styles.timeLabel}>Adhan</Text>
                        <Text style={[styles.timeValue, { color: '#3b82f6' }]}>{formatTime12h(prayer.adhan)}</Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                        <Text style={styles.timeLabel}>Iqamah</Text>
                        <Text style={[styles.timeValue, { color: '#059669' }]}>{formatTime12h(prayer.iqamah)}</Text>
                    </View>
                </View>
            )}
        </Animated.View>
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
    photoImage: { width: SCREEN_WIDTH * 0.65, height: 180, borderRadius: 16, backgroundColor: '#e5e7eb' },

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

    sectionLabel: { fontSize: 18, fontWeight: '800', marginBottom: 12, color: '#1f2937', letterSpacing: 0.3 },

    // Prayer Card
    prayerCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
    nextPrayer: { borderWidth: 2, borderColor: '#059669' },
    prayerNameText: { fontSize: 15, fontWeight: '700', color: '#374151' },
    nextBadge: { fontSize: 9, fontWeight: '800', color: '#059669', marginTop: 2, letterSpacing: 0.5 },
    timeLabel: { fontSize: 10, color: '#9ca3af', fontWeight: '600', marginBottom: 2 },
    timeValue: { fontSize: 15, fontWeight: '700' },

    // Empty
    emptyState: { alignItems: 'center', paddingVertical: 30 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginBottom: 6 },
    emptyText: { fontSize: 14, color: '#9ca3af', textAlign: 'center' },

    // Forbidden
    forbiddenCard: { borderRadius: 16, borderWidth: 1.5, borderColor: '#fde68a', backgroundColor: '#fffbeb', padding: 16, gap: 10 },
    forbiddenRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
