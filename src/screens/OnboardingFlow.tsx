import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, FlatList,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useLocations } from '../hooks/useLocations';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGE_LABELS } from '../i18n/translations';
import { useTheme } from '../theme/ThemeContext';

const ONBOARDED_KEY = 'adhan_zen_onboarded';

interface OnboardingFlowProps {
    onComplete: (locationId?: string) => void;
}

export const OnboardingFlow = ({ onComplete }: OnboardingFlowProps) => {
    const { colors } = useTheme();
    const { language, setLanguage, t } = useLanguage();
    const { data: locations, isLoading: locationsLoading } = useLocations();
    const [step, setStep] = useState(0); // 0=welcome, 1=language, 2=location
    const [userLat, setUserLat] = useState<number | null>(null);
    const [userLon, setUserLon] = useState<number | null>(null);
    const [permissionLoading, setPermissionLoading] = useState(false);

    const requestLocation = async () => {
        setPermissionLoading(true);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                const loc = await Location.getCurrentPositionAsync({});
                setUserLat(loc.coords.latitude);
                setUserLon(loc.coords.longitude);
            }
        } catch { }
        setPermissionLoading(false);
        setStep(2);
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

    const nearbyMosques = React.useMemo(() => {
        if (!locations || !userLat || !userLon) return locations || [];
        return [...(locations || [])].sort((a, b) =>
            calculateDistance(userLat, userLon, a.latitude, a.longitude) -
            calculateDistance(userLat, userLon, b.latitude, b.longitude)
        ).slice(0, 10);
    }, [locations, userLat, userLon]);

    const finishOnboarding = async (locationId?: string) => {
        await AsyncStorage.setItem(ONBOARDED_KEY, 'true');
        if (locationId) {
            await AsyncStorage.setItem('selectedLocationId', locationId);
        }
        onComplete(locationId);
    };

    // Step 0: Welcome
    if (step === 0) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.centerContent}>
                    <Text style={{ fontSize: 64, marginBottom: 16 }}>🕌</Text>
                    <Text style={[styles.title, { color: colors.text }]}>Adhan Zen</Text>
                    <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                        Your companion for prayer times,{'\n'}Qibla direction & nearby mosques
                    </Text>
                    <TouchableOpacity style={styles.ctaBtn} onPress={() => setStep(1)}>
                        <Text style={styles.ctaBtnText}>Get Started →</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // Step 1: Language selection
    if (step === 1) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.stepHeader}>
                    <TouchableOpacity onPress={() => setStep(0)}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
                    <Text style={[styles.stepTitle, { color: colors.text }]}>Choose Language</Text>
                    <View style={{ width: 28 }} />
                </View>
                <Text style={[styles.stepSubtitle, { color: colors.textMuted }]}>Select your preferred language</Text>

                <ScrollableLanguageGrid language={language} onSelect={(l) => setLanguage(l as any)} colors={colors} />

                <View style={styles.bottomActions}>
                    <TouchableOpacity style={styles.ctaBtn} onPress={requestLocation}>
                        <Text style={styles.ctaBtnText}>
                            {permissionLoading ? 'Getting location...' : 'Continue →'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // Step 2: Select mosque
    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.stepHeader}>
                <TouchableOpacity onPress={() => setStep(1)}><Text style={{ fontSize: 20 }}>←</Text></TouchableOpacity>
                <Text style={[styles.stepTitle, { color: colors.text }]}>Select Mosque</Text>
                <TouchableOpacity onPress={() => finishOnboarding()}>
                    <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 14 }}>Skip</Text>
                </TouchableOpacity>
            </View>
            <Text style={[styles.stepSubtitle, { color: colors.textMuted }]}>Choose your default mosque for prayer times</Text>

            {locationsLoading ? (
                <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 40 }} />
            ) : (
                <FlatList
                    data={nearbyMosques}
                    keyExtractor={item => item.id}
                    contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
                    renderItem={({ item }) => {
                        const dist = userLat && userLon
                            ? calculateDistance(userLat, userLon, item.latitude, item.longitude)
                            : null;
                        return (
                            <TouchableOpacity
                                style={[styles.mosqueItem, { backgroundColor: colors.cardBg, borderColor: colors.border }]}
                                onPress={() => finishOnboarding(item.id)}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.mosqueName, { color: colors.text }]}>{item.mosque_name}</Text>
                                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.district}</Text>
                                </View>
                                {dist !== null && (
                                    <Text style={[styles.distance, { color: colors.primary }]}>{dist.toFixed(1)} km</Text>
                                )}
                            </TouchableOpacity>
                        );
                    }}
                />
            )}
        </View>
    );
};

const ScrollableLanguageGrid = ({ language, onSelect, colors }: { language: string; onSelect: (l: string) => void; colors: any }) => {
    const langList = Object.entries(LANGUAGE_LABELS).map(([code, nativeName]) => ({
        code,
        name: code.toUpperCase(),
        nativeName: nativeName as string,
    }));

    return (
        <FlatList
            data={langList}
            numColumns={2}
            keyExtractor={item => item.code}
            contentContainerStyle={{ padding: 16, gap: 8 }}
            columnWrapperStyle={{ gap: 8 }}
            renderItem={({ item }) => (
                <TouchableOpacity
                    style={[
                        styles.langCard,
                        { backgroundColor: colors.cardBg, borderColor: language === item.code ? colors.primary : colors.border },
                        language === item.code && { borderWidth: 2, backgroundColor: colors.primarySurface },
                    ]}
                    onPress={() => onSelect(item.code)}
                >
                    <Text style={[styles.langNative, { color: colors.text }]}>{item.nativeName}</Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>{item.name}</Text>
                    {language === item.code && <Text style={{ color: colors.primary, marginTop: 4 }}>✓</Text>}
                </TouchableOpacity>
            )}
        />
    );
};

// Check if onboarded
export const checkOnboarded = async (): Promise<boolean> => {
    const val = await AsyncStorage.getItem(ONBOARDED_KEY);
    return val === 'true';
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
    title: { fontSize: 32, fontWeight: '800', marginBottom: 8 },
    subtitle: { fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 40 },
    ctaBtn: { backgroundColor: '#059669', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 14, alignItems: 'center', width: '100%' },
    ctaBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    stepHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 56, paddingHorizontal: 16, paddingBottom: 8 },
    stepTitle: { fontSize: 20, fontWeight: '700' },
    stepSubtitle: { fontSize: 13, paddingHorizontal: 16, marginBottom: 8 },
    bottomActions: { padding: 16, paddingBottom: 40 },
    langCard: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: 'center' },
    langNative: { fontSize: 16, fontWeight: '700' },
    mosqueItem: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 8 },
    mosqueName: { fontSize: 15, fontWeight: '700' },
    distance: { fontSize: 13, fontWeight: '600' },
});
