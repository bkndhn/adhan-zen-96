import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGE_LABELS, type Language } from '../i18n/translations';
import { setNotificationsEnabled as updateNotifEnabled, isNotificationsEnabled, getTonePreferences, setTonePreference, setCustomToneUri, playTonePreview, playBundledTonePreview, playDefaultTonePreview, stopTonePreview } from '../native/notifications';
import { useHijriDate } from '../hooks/useHijriDate';
import { useTheme } from '../theme/ThemeContext';
import * as DocumentPicker from 'expo-document-picker';

interface SettingsScreenProps {
    onOpenAdmin?: () => void;
    onOpenSuperAdmin?: () => void;
}

const PRAYER_DND_LIST = [
    { key: 'fajr', name: 'Fajr', emoji: '🌅' },
    { key: 'dhuhr', name: 'Zuhr', emoji: '☀️' },
    { key: 'asr', name: 'Asr', emoji: '🌤️' },
    { key: 'maghrib', name: 'Maghrib', emoji: '🌇' },
    { key: 'isha', name: 'Isha', emoji: '🌙' },
];

export const SettingsScreen = ({ onOpenAdmin, onOpenSuperAdmin }: SettingsScreenProps) => {
    const { language, setLanguage, t, languages } = useLanguage();
    const { colors, isDark, toggleTheme } = useTheme();
    const [showLangPicker, setShowLangPicker] = useState(false);
    const [hijriAdj, setHijriAdj] = useState(-1);
    const [dndEnabled, setDndEnabled] = useState(false);
    const [notifEnabled, setNotifEnabled] = useState(false);
    const [dndBefore, setDndBefore] = useState(5);
    const [dndAfter, setDndAfter] = useState<number>(10);
    const [isRamadan, setIsRamadan] = useState(false);
    const [autoRamadanOverride, setAutoRamadanOverride] = useState(false);
    const { refetch: refetchHijri } = useHijriDate();
    const [dndPrayers, setDndPrayers] = useState<Record<string, boolean>>({
        fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true,
    });
    const [adhanTone, setAdhanTone] = useState<'custom' | 'default' | 'user'>('custom');
    const [iqamahTone, setIqamahTone] = useState<'custom' | 'default' | 'user'>('custom');
    const [adhanToneName, setAdhanToneName] = useState<string | null>(null);
    const [iqamahToneName, setIqamahToneName] = useState<string | null>(null);
    const [adhanToneUri, setAdhanToneUri] = useState<string | null>(null);
    const [iqamahToneUri, setIqamahToneUri] = useState<string | null>(null);

    useEffect(() => {
        const loadSettings = async () => {
            const savedAdj = await AsyncStorage.getItem('hijriAdjustment');
            if (savedAdj) setHijriAdj(parseInt(savedAdj));
            const savedDnd = await AsyncStorage.getItem('dndEnabled');
            if (savedDnd) setDndEnabled(savedDnd === 'true');
            const savedNotif = await AsyncStorage.getItem('notificationsEnabled');
            if (savedNotif) setNotifEnabled(savedNotif === 'true');
            const savedBefore = await AsyncStorage.getItem('dndBefore');
            if (savedBefore) setDndBefore(parseInt(savedBefore));
            const savedAfter = await AsyncStorage.getItem('dndAfter');
            if (savedAfter) setDndAfter(parseInt(savedAfter));
            const savedRamadan = await AsyncStorage.getItem('isRamadan');
            if (savedRamadan) setIsRamadan(savedRamadan === 'true');
            const savedOverride = await AsyncStorage.getItem('autoRamadanOverride');
            if (savedOverride) setAutoRamadanOverride(savedOverride === 'true');

            const tones = await getTonePreferences();
            setAdhanTone(tones.adhan as 'custom' | 'default' | 'user');
            setIqamahTone(tones.iqamah as 'custom' | 'default' | 'user');
            setAdhanToneName(tones.adhanName);
            setIqamahToneName(tones.iqamahName);
            setAdhanToneUri(tones.adhanUri);
            setIqamahToneUri(tones.iqamahUri);
            const savedDndPrayers = await AsyncStorage.getItem('dndPrayers');
            if (savedDndPrayers) {
                try { setDndPrayers(JSON.parse(savedDndPrayers)); } catch { }
            }
        };
        loadSettings();
    }, []);

    const updateHijriAdj = async (val: number) => {
        setHijriAdj(val);
        await AsyncStorage.setItem('hijriAdjustment', val.toString());
        refetchHijri();
    };

    const toggleDnd = async (val: boolean) => {
        setDndEnabled(val);
        await AsyncStorage.setItem('dndEnabled', val.toString());
    };

    const toggleNotifications = async (val: boolean) => {
        const success = await updateNotifEnabled(val);
        if (success) {
            setNotifEnabled(val);
            await AsyncStorage.setItem('notificationsEnabled', val.toString());
        } else {
            Alert.alert('Permission Denied', 'Please enable notifications in your device settings.');
        }
    };

    const handleToneToggle = async (type: 'adhan' | 'iqamah', value: 'custom' | 'default' | 'user') => {
        await setTonePreference(type, value);
        if (type === 'adhan') setAdhanTone(value);
        else setIqamahTone(value);
    };

    const pickCustomTone = async (type: 'adhan' | 'iqamah') => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'audio/*',
                copyToCacheDirectory: true,
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const file = result.assets[0];
                await setCustomToneUri(type, file.uri, file.name);
                await setTonePreference(type, 'user');
                if (type === 'adhan') {
                    setAdhanTone('user');
                    setAdhanToneName(file.name);
                    setAdhanToneUri(file.uri);
                } else {
                    setIqamahTone('user');
                    setIqamahToneName(file.name);
                    setIqamahToneUri(file.uri);
                }
                Alert.alert('✅ Tone Set', `${file.name} will be used for ${type === 'adhan' ? 'Adhan' : 'Iqamah'} alerts.`);
            }
        } catch (err) {
            Alert.alert('Error', 'Failed to pick audio file.');
        }
    };

    const toggleRamadan = async (val: boolean) => {
        setIsRamadan(val);
        setAutoRamadanOverride(true);
        await AsyncStorage.setItem('isRamadan', val.toString());
        await AsyncStorage.setItem('autoRamadanOverride', 'true');
    };

    const resetRamadanAuto = async () => {
        setAutoRamadanOverride(false);
        await AsyncStorage.removeItem('autoRamadanOverride');
        Alert.alert('Reset', 'Ramadan mode will now auto-detect based on Hijri calendar.');
    };

    const toggleDndPrayer = async (key: string, val: boolean) => {
        const updated = { ...dndPrayers, [key]: val };
        setDndPrayers(updated);
        await AsyncStorage.setItem('dndPrayers', JSON.stringify(updated));
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>⚙️ {t('settings')}</Text>
            </View>

            {/* Dark Mode */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>{isDark ? '🌙' : '☀️'}</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
                </View>
                <View style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>Dark Mode</Text>
                        <Text style={[styles.settingHint, { color: colors.textMuted }]}>Switch between light and dark theme</Text>
                    </View>
                    <Switch
                        value={isDark}
                        onValueChange={toggleTheme}
                        trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                        thumbColor={isDark ? '#10b981' : '#9ca3af'}
                    />
                </View>
            </View>

            {/* Language */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🌐</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('language')}</Text>
                </View>
                <TouchableOpacity
                    style={styles.settingRow}
                    onPress={() => setShowLangPicker(!showLangPicker)}
                >
                    <View style={{ flex: 1 }}>
                        <Text style={styles.settingLabel} numberOfLines={2}>{t('selectLanguage')}</Text>
                    </View>
                    <Text style={styles.settingValue} numberOfLines={1}>{LANGUAGE_LABELS[language]} ▾</Text>
                </TouchableOpacity>

                {showLangPicker && (
                    <View style={styles.langGrid}>
                        {(Object.entries(languages) as [Language, string][]).map(([code, label]) => (
                            <TouchableOpacity
                                key={code}
                                style={[styles.langBtn, language === code && styles.langBtnActive]}
                                onPress={() => { setLanguage(code); setShowLangPicker(false); }}
                            >
                                <Text style={[styles.langBtnText, language === code && styles.langBtnTextActive]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Ramadan Mode */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🌙</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Ramadan Mode</Text>
                </View>
                <View style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>Enable Ramadan Mode</Text>
                        <Text style={[styles.settingHint, { color: colors.textMuted }]} numberOfLines={2}>
                            {autoRamadanOverride ? '⚙️ Manually overridden' : '🔄 Auto-detected by Hijri calendar'}
                        </Text>
                    </View>
                    <Switch
                        value={isRamadan}
                        onValueChange={toggleRamadan}
                        trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                        thumbColor={isRamadan ? '#059669' : '#9ca3af'}
                    />
                </View>
                {autoRamadanOverride && (
                    <TouchableOpacity style={styles.resetBtn} onPress={resetRamadanAuto}>
                        <Text style={styles.resetBtnText}>Reset to Auto-Detect</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Hijri Adjustment */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>📅</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('hijriAdjust')}</Text>
                </View>
                <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>{t('adjustMoonSighting')}</Text>
                <View style={styles.adjRow}>
                    <TouchableOpacity style={styles.adjBtn} onPress={() => updateHijriAdj(hijriAdj - 1)}>
                        <Text style={styles.adjBtnText}>−</Text>
                    </TouchableOpacity>
                    <Text style={styles.adjValue}>{hijriAdj}</Text>
                    <TouchableOpacity style={styles.adjBtn} onPress={() => updateHijriAdj(hijriAdj + 1)}>
                        <Text style={styles.adjBtnText}>+</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Notifications */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🔔</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('adhanNotifications')}</Text>
                </View>
                <View style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.settingLabel} numberOfLines={2}>{t('enableNotifications')}</Text>
                        <Text style={styles.settingHint} numberOfLines={2}>Adhan alerts + Iqamah 5-min reminders</Text>
                    </View>
                    <Switch
                        value={notifEnabled}
                        onValueChange={toggleNotifications}
                        trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                        thumbColor={notifEnabled ? '#059669' : '#9ca3af'}
                    />
                </View>
                {notifEnabled && (
                    <>
                        {/* Adhan Tone */}
                        <View style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
                            <Text style={[styles.settingLabel, { marginBottom: 8 }]}>🔊 Adhan Tone</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, adhanTone === 'custom' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('adhan', 'custom')}
                                    >
                                        <Text style={[styles.toneOptionText, adhanTone === 'custom' && styles.toneOptionTextActive]}>🕌 App Default</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playBundledTonePreview('adhan')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, adhanTone === 'default' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('adhan', 'default')}
                                    >
                                        <Text style={[styles.toneOptionText, adhanTone === 'default' && styles.toneOptionTextActive]}>📱 Device Default</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playDefaultTonePreview()} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <TouchableOpacity
                                    style={[styles.toneOption, adhanTone === 'user' && styles.toneOptionActive]}
                                    onPress={() => pickCustomTone('adhan')}
                                >
                                    <Text style={[styles.toneOptionText, adhanTone === 'user' && styles.toneOptionTextActive]}>📂 Pick Your Own</Text>
                                </TouchableOpacity>
                            </View>
                            {adhanTone === 'user' && adhanToneName && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
                                    <Text style={{ fontSize: 12, color: '#6b7280', flex: 1 }} numberOfLines={1}>🎵 {adhanToneName}</Text>
                                    {adhanToneUri && (
                                        <TouchableOpacity onPress={() => playTonePreview(adhanToneUri)} style={styles.previewBtn}>
                                            <Text style={styles.previewBtnText}>▶ Preview</Text>
                                        </TouchableOpacity>
                                    )}
                                    <TouchableOpacity onPress={() => pickCustomTone('adhan')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>🔄 Change</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        {/* Iqamah Tone */}
                        <View style={{ paddingVertical: 12 }}>
                            <Text style={[styles.settingLabel, { marginBottom: 8 }]}>🔔 Iqamah Tone</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, iqamahTone === 'custom' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('iqamah', 'custom')}
                                    >
                                        <Text style={[styles.toneOptionText, iqamahTone === 'custom' && styles.toneOptionTextActive]}>🕌 App Default</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playBundledTonePreview('iqamah')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, iqamahTone === 'default' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('iqamah', 'default')}
                                    >
                                        <Text style={[styles.toneOptionText, iqamahTone === 'default' && styles.toneOptionTextActive]}>📱 Device Default</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playDefaultTonePreview()} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <TouchableOpacity
                                    style={[styles.toneOption, iqamahTone === 'user' && styles.toneOptionActive]}
                                    onPress={() => pickCustomTone('iqamah')}
                                >
                                    <Text style={[styles.toneOptionText, iqamahTone === 'user' && styles.toneOptionTextActive]}>📂 Pick Your Own</Text>
                                </TouchableOpacity>
                            </View>
                            {iqamahTone === 'user' && iqamahToneName && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
                                    <Text style={{ fontSize: 12, color: '#6b7280', flex: 1 }} numberOfLines={1}>🎵 {iqamahToneName}</Text>
                                    {iqamahToneUri && (
                                        <TouchableOpacity onPress={() => playTonePreview(iqamahToneUri)} style={styles.previewBtn}>
                                            <Text style={styles.previewBtnText}>▶ Preview</Text>
                                        </TouchableOpacity>
                                    )}
                                    <TouchableOpacity onPress={() => pickCustomTone('iqamah')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>🔄 Change</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </>
                )}
            </View>

            {/* DND */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🔇</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('dndMode')}</Text>
                </View>
                <View style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>{t('enableAutoDnd')}</Text>
                    </View>
                    <Switch
                        value={dndEnabled}
                        onValueChange={toggleDnd}
                        trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                        thumbColor={dndEnabled ? '#059669' : '#9ca3af'}
                    />
                </View>
                {dndEnabled && (
                    <>
                        {/* Per-Prayer DND Toggles */}
                        <View style={styles.perPrayerContainer}>
                            <Text style={styles.perPrayerTitle}>DND per Prayer</Text>
                            {PRAYER_DND_LIST.map(prayer => (
                                <View key={prayer.key} style={styles.perPrayerRow}>
                                    <Text style={styles.perPrayerLabel}>
                                        {prayer.emoji} {prayer.name}
                                    </Text>
                                    <Switch
                                        value={dndPrayers[prayer.key] !== false}
                                        onValueChange={(val) => toggleDndPrayer(prayer.key, val)}
                                        trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                                        thumbColor={dndPrayers[prayer.key] !== false ? '#059669' : '#9ca3af'}
                                    />
                                </View>
                            ))}
                        </View>

                        <View style={styles.settingRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.settingLabel, { flexShrink: 1 }]} numberOfLines={2}>{t('activateDndBefore')}</Text>
                            </View>
                            <View style={styles.minuteSelector}>
                                <TouchableOpacity onPress={() => { const v = Math.max(0, dndBefore - 1); setDndBefore(v); AsyncStorage.setItem('dndBefore', v.toString()); }}>
                                    <Text style={styles.minBtn}>−</Text>
                                </TouchableOpacity>
                                <Text style={styles.minVal}>{dndBefore} {t('minutes')}</Text>
                                <TouchableOpacity onPress={() => { const v = dndBefore + 1; setDndBefore(v); AsyncStorage.setItem('dndBefore', v.toString()); }}>
                                    <Text style={styles.minBtn}>+</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        <View style={styles.settingRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.settingLabel, { flexShrink: 1 }]} numberOfLines={2}>{t('deactivateDndAfter')}</Text>
                            </View>
                            <View style={styles.minuteSelector}>
                                <TouchableOpacity onPress={() => { const v = Math.max(0, dndAfter - 1); setDndAfter(v); AsyncStorage.setItem('dndAfter', v.toString()); }}>
                                    <Text style={styles.minBtn}>−</Text>
                                </TouchableOpacity>
                                <Text style={styles.minVal}>{dndAfter} {t('minutes')}</Text>
                                <TouchableOpacity onPress={() => { const v = dndAfter + 1; setDndAfter(v); AsyncStorage.setItem('dndAfter', v.toString()); }}>
                                    <Text style={styles.minBtn}>+</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </>
                )}
            </View>

            {/* Mosque Admin */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🕌</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('mosqueAdmin')}</Text>
                </View>
                <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>{t('setHomeMosque')}</Text>
                <TouchableOpacity style={styles.adminBtn} onPress={onOpenAdmin}>
                    <Text style={styles.adminBtnText}>📋 {t('openAdminPanel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.adminBtn, styles.superAdminBtn]} onPress={onOpenSuperAdmin}>
                    <Text style={styles.adminBtnText}>🛡️ Super Admin Panel</Text>
                </TouchableOpacity>
            </View>

            <View style={{ height: 120 }} />
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f0fdf4' },
    header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: '#059669' },
    headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },

    // Section
    section: { marginHorizontal: 16, marginTop: 14, backgroundColor: '#fff', borderRadius: 18, padding: 16, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    sectionIcon: { fontSize: 18 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: '#1f2937' },
    sectionDesc: { fontSize: 13, color: '#6b7280', marginBottom: 12 },

    // Settings
    settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
    settingLabel: { fontSize: 14, color: '#374151', fontWeight: '500', flexShrink: 1 },
    settingValue: { fontSize: 14, color: '#059669', fontWeight: '700', flexShrink: 0, marginLeft: 8 },
    settingHint: { fontSize: 11, color: '#9ca3af', marginTop: 2, flexShrink: 1 },

    // Language
    langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    langBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: '#d1d5db', backgroundColor: '#fff' },
    langBtnActive: { backgroundColor: '#059669', borderColor: '#059669' },
    langBtnText: { fontSize: 14, color: '#374151' },
    langBtnTextActive: { color: '#fff', fontWeight: '700' },

    // Ramadan reset
    resetBtn: { marginTop: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#fef3c7', alignSelf: 'flex-start' },
    resetBtnText: { fontSize: 13, color: '#d97706', fontWeight: '600' },

    // Hijri
    adjRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20, marginTop: 12 },
    adjBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#d1fae5', justifyContent: 'center', alignItems: 'center' },
    adjBtnText: { fontSize: 22, fontWeight: '700', color: '#059669' },
    adjValue: { fontSize: 28, fontWeight: '800', color: '#1f2937', minWidth: 40, textAlign: 'center' },

    // Per-prayer DND
    perPrayerContainer: { marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
    perPrayerTitle: { fontSize: 13, fontWeight: '700', color: '#6b7280', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
    perPrayerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    perPrayerLabel: { fontSize: 14, color: '#374151', fontWeight: '500' },

    // DND minutes
    minuteSelector: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    minBtn: { fontSize: 20, fontWeight: '700', color: '#059669', paddingHorizontal: 12 },
    minVal: { fontSize: 14, color: '#374151' },

    // Admin
    adminBtn: { backgroundColor: '#059669', paddingVertical: 12, borderRadius: 12, alignItems: 'center', marginTop: 8 },
    superAdminBtn: { backgroundColor: '#7c3aed' },
    adminBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

    // Tone picker
    toneOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: '#d1d5db', backgroundColor: '#fff' },
    toneOptionActive: { backgroundColor: '#059669', borderColor: '#059669' },
    toneOptionText: { fontSize: 13, color: '#374151', fontWeight: '500' },
    toneOptionTextActive: { color: '#fff', fontWeight: '700' },
    previewBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#d1fae5' },
    previewBtnText: { fontSize: 12, color: '#059669', fontWeight: '600' },
});
