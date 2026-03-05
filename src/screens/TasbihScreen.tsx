import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Animated } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';

interface TasbihScreenProps {
    onBack: () => void;
}

export const TasbihScreen = ({ onBack }: TasbihScreenProps) => {
    const { colors } = useTheme();
    const [count, setCount] = useState(0);
    const [totalCount, setTotalCount] = useState(0);
    const scaleAnim = React.useRef(new Animated.Value(1)).current;

    useEffect(() => {
        AsyncStorage.getItem('tasbih_total').then(val => {
            if (val) setTotalCount(parseInt(val, 10));
        });
    }, []);

    const handleTap = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setCount(prev => prev + 1);
        setTotalCount(prev => {
            const newTotal = prev + 1;
            AsyncStorage.setItem('tasbih_total', newTotal.toString());
            return newTotal;
        });

        // Simple bounce animation
        Animated.sequence([
            Animated.timing(scaleAnim, {
                toValue: 0.95,
                duration: 50,
                useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
                toValue: 1,
                duration: 100,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const handleReset = () => {
        Alert.alert(
            "Reset Counter",
            "Are you sure you want to reset the current count?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Reset",
                    style: "destructive",
                    onPress: () => {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        setCount(0);
                    }
                }
            ]
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: '#059669' }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={{ color: '#fff', fontSize: 24 }}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Tasbih</Text>
                <TouchableOpacity onPress={handleReset} style={styles.backBtn}>
                    <Text style={{ color: '#fff', fontSize: 16 }}>Reset</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.content}>
                <View style={styles.statsContainer}>
                    <View style={styles.statBox}>
                        <Text style={styles.statLabel}>Current Session</Text>
                        <Text style={[styles.statValue, { color: '#059669' }]}>{count}</Text>
                    </View>
                    <View style={styles.statBox}>
                        <Text style={styles.statLabel}>Total Dhikr</Text>
                        <Text style={[styles.statValue, { color: '#3b82f6' }]}>{totalCount}</Text>
                    </View>
                </View>

                {/* Massive Tap Button */}
                <View style={styles.tapContainer}>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleTap}
                    >
                        <Animated.View style={[
                            styles.tapButton,
                            { transform: [{ scale: scaleAnim }], shadowColor: colors.shadow }
                        ]}>
                            <Text style={styles.tapText}>{count}</Text>
                            <Text style={styles.tapSubText}>Tap Anywhere</Text>
                        </Animated.View>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
};

import { Alert } from 'react-native';

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
    },
    backBtn: {
        padding: 5,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#fff',
    },
    content: {
        flex: 1,
        padding: 24,
        justifyContent: 'space-between',
    },
    statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 16,
        marginTop: 20,
    },
    statBox: {
        flex: 1,
        backgroundColor: '#fff',
        padding: 20,
        borderRadius: 20,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 3,
    },
    statLabel: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 8,
        fontWeight: '500',
    },
    statValue: {
        fontSize: 32,
        fontWeight: '800',
    },
    tapContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    tapButton: {
        width: 280,
        height: 280,
        borderRadius: 140,
        backgroundColor: '#059669',
        justifyContent: 'center',
        alignItems: 'center',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 20,
        elevation: 10,
    },
    tapText: {
        fontSize: 72,
        fontWeight: '800',
        color: '#fff',
    },
    tapSubText: {
        fontSize: 16,
        color: '#d1fae5',
        marginTop: 8,
        fontWeight: '500',
        letterSpacing: 1,
    },
});
