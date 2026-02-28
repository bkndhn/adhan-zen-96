import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Dimensions } from 'react-native';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { Magnetometer } from 'expo-sensors';
import { useLanguage } from '../i18n/LanguageContext';

const MECCA_LAT = 21.422487;
const MECCA_LON = 39.826206;
const EARTH_RADIUS_KM = 6371;

const calculateDistanceToMecca = (lat: number, lon: number): number => {
    const dLat = (MECCA_LAT - lat) * (Math.PI / 180);
    const dLon = (MECCA_LON - lon) * (Math.PI / 180);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat * Math.PI / 180) * Math.cos(MECCA_LAT * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const QiblaScreen = () => {
    const { t } = useLanguage();
    const [heading, setHeading] = useState(0);
    const [qiblaDirection, setQiblaDirection] = useState(0);
    const [userLat, setUserLat] = useState<number | null>(null);
    const [userLon, setUserLon] = useState<number | null>(null);
    const [distanceToMecca, setDistanceToMecca] = useState<number | null>(null);
    const [wasAligned, setWasAligned] = useState(false);
    const rotateAnim = useRef(new Animated.Value(0)).current;
    const glowAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const arrowGlowAnim = useRef(new Animated.Value(0.6)).current;

    useEffect(() => {
        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                const loc = await Location.getCurrentPositionAsync({});
                setUserLat(loc.coords.latitude);
                setUserLon(loc.coords.longitude);
                setDistanceToMecca(calculateDistanceToMecca(loc.coords.latitude, loc.coords.longitude));
            }
        })();
    }, []);

    useEffect(() => {
        if (userLat === null || userLon === null) return;
        const lat1 = userLat * (Math.PI / 180);
        const lat2 = MECCA_LAT * (Math.PI / 180);
        const deltaLon = (MECCA_LON - userLon) * (Math.PI / 180);
        const y = Math.sin(deltaLon);
        const x = Math.cos(lat1) * Math.tan(lat2) - Math.sin(lat1) * Math.cos(deltaLon);
        const bearing = Math.atan2(y, x);
        const direction = ((bearing * (180 / Math.PI)) + 360) % 360;
        setQiblaDirection(Math.round(direction * 10) / 10);
    }, [userLat, userLon]);

    useEffect(() => {
        const subscription = Magnetometer.addListener((data) => {
            const { x, y } = data;
            let angle = Math.atan2(y, x) * (180 / Math.PI);
            angle = (angle + 360) % 360;
            const compassHeading = (360 - angle + 90) % 360;
            setHeading(compassHeading);
        });
        Magnetometer.setUpdateInterval(100);
        return () => subscription.remove();
    }, []);

    const relativeQibla = ((qiblaDirection - heading) + 360) % 360;
    const isAligned = Math.abs(relativeQibla) < 10 || Math.abs(relativeQibla - 360) < 10;

    // Haptic feedback
    useEffect(() => {
        if (isAligned && !wasAligned) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setWasAligned(true);
        } else if (!isAligned && wasAligned) {
            setWasAligned(false);
        }
    }, [isAligned, wasAligned]);

    // Glow animation
    useEffect(() => {
        Animated.timing(glowAnim, {
            toValue: isAligned ? 1 : 0,
            duration: 400,
            useNativeDriver: false,
        }).start();
    }, [isAligned]);

    // Pulse
    useEffect(() => {
        if (isAligned) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.06, duration: 1200, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [isAligned]);

    // Arrow glow animation (continuous subtle breathing)
    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(arrowGlowAnim, { toValue: 1, duration: 1800, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
                Animated.timing(arrowGlowAnim, { toValue: 0.6, duration: 1800, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
            ])
        ).start();
    }, []);

    // Smooth rotation
    useEffect(() => {
        Animated.timing(rotateAnim, {
            toValue: relativeQibla,
            duration: 250,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [relativeQibla]);

    const rotateInterpolation = rotateAnim.interpolate({
        inputRange: [0, 360],
        outputRange: ['0deg', '360deg'],
    });

    const glowColor = glowAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['rgba(52, 211, 153, 0)', 'rgba(52, 211, 153, 0.3)'],
    });

    const glowSize = glowAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [COMPASS_SIZE, COMPASS_SIZE + 50],
    });

    const cardinals = [
        { label: 'N', deg: 0 },
        { label: 'E', deg: 90 },
        { label: 'S', deg: 180 },
        { label: 'W', deg: 270 },
    ];

    const ticks = Array.from({ length: 36 }, (_, i) => i * 10);

    return (
        <View style={styles.container}>
            {/* Decorative circles */}
            <View style={styles.bgCircle1} />
            <View style={styles.bgCircle2} />

            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>🕋 {t('qiblaDirection')}</Text>
                <Text style={styles.headerSubtitle}>
                    {qiblaDirection > 0 ? `${qiblaDirection}° from North` : 'Calibrating compass...'}
                </Text>
            </View>

            <View style={styles.compassContainer}>
                {/* Glow ring */}
                <Animated.View style={[styles.glowRing, {
                    width: glowSize, height: glowSize,
                    borderRadius: COMPASS_SIZE,
                    backgroundColor: glowColor,
                }]} />

                {/* Compass body */}
                <Animated.View style={[
                    styles.compass,
                    { transform: [{ rotate: rotateInterpolation }, { scale: pulseAnim }] }
                ]}>
                    <View style={styles.compassCircle}>
                        {/* Tick marks every 10° */}
                        {ticks.map((deg) => {
                            const isMajor = deg % 90 === 0;
                            const isMedium = deg % 30 === 0 && !isMajor;
                            return (
                                <View
                                    key={deg}
                                    style={[
                                        styles.tickWrapper,
                                        { transform: [{ rotate: `${deg}deg` }] }
                                    ]}
                                >
                                    <View style={[
                                        styles.tickLine,
                                        isMajor ? styles.tickMajor : isMedium ? styles.tickMedium : styles.tickMinor,
                                    ]} />
                                </View>
                            );
                        })}

                        {/* Cardinal labels */}
                        {cardinals.map(c => (
                            <View key={c.label} style={[styles.cardinalWrapper, { transform: [{ rotate: `${c.deg}deg` }] }]}>
                                <Text style={[
                                    styles.cardinalText,
                                    c.label === 'N' && styles.cardinalN,
                                    { transform: [{ rotate: `-${c.deg}deg` }] }
                                ]}>
                                    {c.label}
                                </Text>
                            </View>
                        ))}

                        {/* === QIBLA ARROW === */}
                        <Animated.View style={[styles.arrowContainer, { opacity: arrowGlowAnim }]}>
                            {/* Arrow shaft */}
                            <View style={styles.arrowShaft} />
                            {/* Arrow head (triangle) */}
                            <View style={styles.arrowHead}>
                                <View style={styles.arrowTriangle} />
                            </View>
                            {/* Kaaba icon at tip */}
                            <View style={styles.kaabaContainer}>
                                <Text style={styles.kaabaEmoji}>🕋</Text>
                            </View>
                        </Animated.View>

                        {/* Arrow tail (opposite side) */}
                        <View style={styles.arrowTail} />

                        {/* Center dot */}
                        <View style={styles.centerDot}>
                            <View style={styles.centerDotInner} />
                        </View>
                    </View>
                </Animated.View>

                {/* Aligned badge */}
                {isAligned && (
                    <View style={styles.alignedBadge}>
                        <Text style={styles.alignedText}>✅ Facing Qibla</Text>
                    </View>
                )}
            </View>

            {/* Fixed direction indicator at top */}
            <View style={styles.fixedIndicator}>
                <View style={styles.fixedTriangle} />
            </View>

            {/* Info Card */}
            <View style={styles.infoCard}>
                <View style={styles.infoGrid}>
                    <View style={styles.infoItem}>
                        <Text style={styles.infoIcon}>🧭</Text>
                        <Text style={styles.infoValue}>{Math.round(heading)}°</Text>
                        <Text style={styles.infoLabel}>Compass</Text>
                    </View>
                    <View style={styles.infoDivider} />
                    <View style={styles.infoItem}>
                        <Text style={styles.infoIcon}>🕋</Text>
                        <Text style={styles.infoValue}>{qiblaDirection}°</Text>
                        <Text style={styles.infoLabel}>Qibla</Text>
                    </View>
                    <View style={styles.infoDivider} />
                    <View style={styles.infoItem}>
                        <Text style={styles.infoIcon}>📍</Text>
                        <Text style={styles.infoValue}>
                            {distanceToMecca ? `${Math.round(distanceToMecca)}` : '—'}
                        </Text>
                        <Text style={styles.infoLabel}>km to Mecca</Text>
                    </View>
                </View>
            </View>
        </View>
    );
};

const { width } = Dimensions.get('window');
const COMPASS_SIZE = width * 0.75;
const HALF = COMPASS_SIZE / 2;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#022c22' },

    // Background decoration
    bgCircle1: { position: 'absolute', top: -100, right: -80, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(5, 150, 105, 0.08)' },
    bgCircle2: { position: 'absolute', bottom: -60, left: -100, width: 250, height: 250, borderRadius: 125, backgroundColor: 'rgba(52, 211, 153, 0.05)' },

    header: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 12, alignItems: 'center' },
    headerTitle: { fontSize: 26, fontWeight: '800', color: '#ecfdf5', letterSpacing: 0.5 },
    headerSubtitle: { fontSize: 14, color: '#6ee7b7', marginTop: 6, fontWeight: '500' },

    compassContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    glowRing: { position: 'absolute' },
    compass: { width: COMPASS_SIZE, height: COMPASS_SIZE },
    compassCircle: {
        width: '100%', height: '100%', borderRadius: HALF,
        borderWidth: 3, borderColor: '#34d399',
        backgroundColor: '#0a3d2e',
        justifyContent: 'center', alignItems: 'center',
        elevation: 20,
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 30,
    },

    // Ticks
    tickWrapper: {
        position: 'absolute',
        width: 2,
        height: HALF,
        bottom: HALF,
        left: HALF - 1,
        alignItems: 'center',
        transformOrigin: 'bottom',
    },
    tickLine: { position: 'absolute', top: 0, width: 2 },
    tickMajor: { height: 18, backgroundColor: '#34d399', width: 3 },
    tickMedium: { height: 12, backgroundColor: '#6ee7b780' },
    tickMinor: { height: 6, backgroundColor: '#6ee7b730' },

    // Cardinals
    cardinalWrapper: {
        position: 'absolute',
        width: 30,
        height: HALF - 8,
        bottom: HALF,
        left: HALF - 15,
        alignItems: 'center',
        transformOrigin: 'bottom',
    },
    cardinalText: { position: 'absolute', top: 24, fontSize: 18, fontWeight: '800', color: '#a7f3d0' },
    cardinalN: { color: '#34d399', fontSize: 20 },

    // === ARROW ===
    arrowContainer: {
        position: 'absolute',
        width: 4,
        height: HALF - 12,
        bottom: HALF,
        left: HALF - 2,
        alignItems: 'center',
        transformOrigin: 'bottom',
    },
    arrowShaft: {
        position: 'absolute',
        top: 36,
        width: 4,
        height: HALF - 70,
        backgroundColor: '#f59e0b',
        borderRadius: 2,
    },
    arrowHead: {
        position: 'absolute',
        top: 14,
        alignItems: 'center',
    },
    arrowTriangle: {
        width: 0,
        height: 0,
        borderLeftWidth: 14,
        borderRightWidth: 14,
        borderBottomWidth: 26,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderBottomColor: '#f59e0b',
    },
    kaabaContainer: {
        position: 'absolute',
        top: -8,
        alignItems: 'center',
    },
    kaabaEmoji: { fontSize: 22 },

    // Arrow tail (opposite direction)
    arrowTail: {
        position: 'absolute',
        width: 3,
        height: HALF - 80,
        top: HALF,
        left: HALF - 1.5,
        backgroundColor: '#6ee7b730',
        borderRadius: 2,
        transformOrigin: 'top',
    },

    // Center dot
    centerDot: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: '#064e3b',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#34d399',
    },
    centerDotInner: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#f59e0b',
    },

    // Fixed indicator
    fixedIndicator: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        marginLeft: -8,
        marginTop: -(HALF + 30),
        zIndex: 10,
    },
    fixedTriangle: {
        width: 0,
        height: 0,
        borderLeftWidth: 8,
        borderRightWidth: 8,
        borderTopWidth: 14,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderTopColor: '#ef4444',
    },

    alignedBadge: {
        marginTop: 20,
        backgroundColor: '#059669',
        paddingHorizontal: 28,
        paddingVertical: 12,
        borderRadius: 24,
        elevation: 6,
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
    },
    alignedText: { color: '#fff', fontWeight: '800', fontSize: 17, letterSpacing: 0.5 },

    // Info
    infoCard: {
        marginHorizontal: 20, marginBottom: 36, backgroundColor: '#0a3d2e',
        borderRadius: 22, padding: 20, borderWidth: 1.5, borderColor: '#34d39930',
    },
    infoGrid: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
    infoItem: { alignItems: 'center', flex: 1 },
    infoDivider: { width: 1, height: 44, backgroundColor: '#34d39930' },
    infoIcon: { fontSize: 22, marginBottom: 4 },
    infoValue: { fontSize: 24, fontWeight: '800', color: '#ecfdf5' },
    infoLabel: { fontSize: 11, color: '#6ee7b7', marginTop: 3, fontWeight: '600' },
});
