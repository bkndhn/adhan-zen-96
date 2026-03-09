import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, Animated } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGE_LABELS, type Language } from '../i18n/translations';
import { setNotificationsEnabled as updateNotifEnabled, isNotificationsEnabled, getTonePreferences, setTonePreference, setCustomToneUri, playTonePreview, playBundledTonePreview, playDefaultTonePreview, stopTonePreview, schedulePrayerNotifications } from '../native/notifications';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import * as DocumentPicker from 'expo-document-picker';

interface SettingsScreenProps {
    onOpenAdmin?: () => void;
    onOpenSuperAdmin?: () => void;
    onOpenProfile?: () => void;
}

const PRAYER_DND_LIST = [
    { key: 'fajr', name: 'Fajr', emoji: '🌅' },
    { key: 'dhuhr', name: 'Zuhr', emoji: '☀️' },
    { key: 'asr', name: 'Asr', emoji: '🌤️' },
    { key: 'maghrib', name: 'Maghrib', emoji: '🌇' },
    { key: 'isha', name: 'Isha', emoji: '🌙' },
];

export const SettingsScreen = ({ onOpenAdmin, onOpenSuperAdmin, onOpenProfile }: SettingsScreenProps) => {
    const { language, setLanguage, t, languages } = useLanguage();
    const { colors, isDark, toggleTheme } = useTheme();
    const { isAuthenticated, user } = useAuth();
    const [showLangPicker, setShowLangPicker] = useState(false);
    const [showAdmin, setShowAdmin] = useState(false);
    const tapCountRef = useRef(0);
    const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const adminRevealAnim = useRef(new Animated.Value(0)).current;

    // Load persisted admin reveal state
    useEffect(() => {
        AsyncStorage.getItem('adminRevealed').then(val => {
            if (val === 'true') {
                setShowAdmin(true);
                adminRevealAnim.setValue(1);
            }
        });
    }, []);

    const handleHeaderTap = () => {
        tapCountRef.current += 1;
        if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
        if (tapCountRef.current >= 4) {
            tapCountRef.current = 0;
            if (!showAdmin) {
                setShowAdmin(true);
                AsyncStorage.setItem('adminRevealed', 'true');
                Animated.timing(adminRevealAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: false,
                }).start();
            }
        } else {
            tapTimerRef.current = setTimeout(() => {
                tapCountRef.current = 0;
            }, 2000);
        }
    };
    const [dndEnabled, setDndEnabled] = useState(false);
    const [notifEnabled, setNotifEnabled] = useState(false);
    const [dndBefore, setDndBefore] = useState(5);
    const [dndAfter, setDndAfter] = useState<number>(10);
    const [showSahar, setShowSahar] = useState(false);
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
            const savedDnd = await AsyncStorage.getItem('dndEnabled');
            if (savedDnd) setDndEnabled(savedDnd === 'true');
            const notifOn = await isNotificationsEnabled();
            setNotifEnabled(notifOn);
            const savedBefore = await AsyncStorage.getItem('dndBefore');
            if (savedBefore) setDndBefore(parseInt(savedBefore));
            const savedAfter = await AsyncStorage.getItem('dndAfter');
            if (savedAfter) setDndAfter(parseInt(savedAfter));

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
            const savedShowSahar = await AsyncStorage.getItem('showSahar');
            if (savedShowSahar !== null) setShowSahar(savedShowSahar === 'true');
        };
        loadSettings();
    }, []);

    const toggleDnd = async (val: boolean) => {
        setDndEnabled(val);
        await AsyncStorage.setItem('dndEnabled', val.toString());
        // Re-schedule notifications so DND alarms are updated
        rescheduleNotifications();
    };

    // Helper: re-schedule notifications (and DND alarms) after any DND setting change
    const rescheduleNotifications = async () => {
        try {
            const notifOn = await isNotificationsEnabled();
            if (!notifOn) return;
            const mosqueName = await AsyncStorage.getItem('selectedMosqueName') || 'Your Mosque';
            const locationId = await AsyncStorage.getItem('selectedLocationId');
            if (!locationId) return;
            // Read cached prayer data to build prayer list
            const cached = await AsyncStorage.getItem(`prayer_cache_${locationId}`);
            if (!cached) return;
            const data = JSON.parse(cached);
            const isRamadanStr = await AsyncStorage.getItem('app_settings_is_ramadan');
            const isRamadan = isRamadanStr === 'true';
            const prayers = [
                { name: 'Fajr', type: 'fajr', adhan: data.fajr_adhan, iqamah: isRamadan && data.fajr_ramadan_iqamah ? data.fajr_ramadan_iqamah : data.fajr_iqamah },
                { name: 'Zuhr', type: 'dhuhr', adhan: data.dhuhr_adhan, iqamah: data.dhuhr_iqamah },
                { name: 'Jummah', type: 'jummah', adhan: data.jummah_adhan || data.dhuhr_adhan, iqamah: data.jummah_iqamah || data.dhuhr_iqamah },
                { name: 'Asr', type: 'asr', adhan: data.asr_adhan, iqamah: data.asr_iqamah },
                { name: 'Maghrib', type: 'maghrib', adhan: isRamadan && data.maghrib_ramadan_adhan ? data.maghrib_ramadan_adhan : data.maghrib_adhan, iqamah: isRamadan && data.maghrib_ramadan_iqamah ? data.maghrib_ramadan_iqamah : data.maghrib_iqamah },
                { name: 'Isha', type: 'isha', adhan: data.isha_adhan, iqamah: isRamadan && data.isha_ramadan_iqamah ? data.isha_ramadan_iqamah : data.isha_iqamah },
            ].filter(p => p.adhan);
            await schedulePrayerNotifications(prayers, mosqueName);
            console.log('🔄 Notifications re-scheduled after DND settings change');
        } catch (err) {
            console.error('Failed to re-schedule notifications after DND change:', err);
        }
    };

    const toggleNotifications = async (val: boolean) => {
        const success = await updateNotifEnabled(val);
        if (success) {
            setNotifEnabled(val);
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
                Alert.alert('✅ Tone Set', `${file.name} will be used for ${type === 'adhan' ? 'Azaan' : 'Iqamah'} alerts.`);
            }
        } catch (err) {
            Alert.alert('Error', 'Failed to pick audio file.');
        }
    };

    const toggleShowSahar = async (val: boolean) => {
        setShowSahar(val);
        await AsyncStorage.setItem('showSahar', val.toString());
    };

    const toggleDndPrayer = async (key: string, val: boolean) => {
        const updated = { ...dndPrayers, [key]: val };
        setDndPrayers(updated);
        await AsyncStorage.setItem('dndPrayers', JSON.stringify(updated));
        // Re-schedule notifications so per-prayer DND alarms are updated
        rescheduleNotifications();
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
            {/* Header — tap 4 times to reveal admin */}
            <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleHeaderTap}
                style={[styles.header, { backgroundColor: colors.headerBg }]}
            >
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>⚙️ {t('settings')}</Text>
            </TouchableOpacity>

            {/* Account */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>👤</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('account') || 'Account'}</Text>
                </View>
                {isAuthenticated ? (
                    <TouchableOpacity style={[styles.adminBtn, { backgroundColor: '#3b82f6' }]} onPress={onOpenProfile}>
                        <Text style={styles.adminBtnText}>✉️ {user?.email || t('manageAccount') || 'Manage Account'}</Text>
                    </TouchableOpacity>
                ) : (
                    <>
                        <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>
                            {t('signInSync') || 'Sign in to sync your prayer data across devices'}
                        </Text>
                        <TouchableOpacity style={[styles.adminBtn, { backgroundColor: '#059669' }]} onPress={onOpenProfile}>
                            <Text style={styles.adminBtnText}>🔐 {t('signInCreate') || 'Sign In / Create Account'}</Text>
                        </TouchableOpacity>
                    </>
                )}
            </View>

            {/* Dark Mode */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>{isDark ? '🌙' : '☀️'}</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('appearance') || 'Appearance'}</Text>
                </View>
                <View style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>{t('darkMode') || 'Dark Mode'}</Text>
                        <Text style={[styles.settingHint, { color: colors.textMuted }]}>{t('themeHint') || 'Switch between light and dark theme'}</Text>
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
                    style={[styles.settingRow, { borderBottomColor: colors.borderLight }]}
                    onPress={() => setShowLangPicker(!showLangPicker)}
                >
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>{t('selectLanguage')}</Text>
                    </View>
                    <Text style={[styles.settingValue, { color: colors.primary }]} numberOfLines={1}>{LANGUAGE_LABELS[language]} ▾</Text>
                </TouchableOpacity>

                {showLangPicker && (
                    <View style={styles.langGrid}>
                        {(Object.entries(languages) as [Language, string][]).map(([code, label]) => (
                            <TouchableOpacity
                                key={code}
                                style={[styles.langBtn, { borderColor: colors.border, backgroundColor: colors.surface }, language === code && styles.langBtnActive]}
                                onPress={() => { setLanguage(code); setShowLangPicker(false); }}
                            >
                                <Text style={[styles.langBtnText, { color: colors.text }, language === code && styles.langBtnTextActive]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Show Sahar End */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🍽️</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('saharTime') || 'Sahar Time'}</Text>
                </View>
                <View style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>{t('showSaharTime') || 'Show Sahar End Time'}</Text>
                        <Text style={[styles.settingHint, { color: colors.textMuted }]} numberOfLines={2}>
                            {t('saharTimeHint') || 'Display Sahar (Sehri) end time for voluntary fasting'}
                        </Text>
                    </View>
                    <Switch
                        value={showSahar}
                        onValueChange={toggleShowSahar}
                        trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                        thumbColor={showSahar ? '#059669' : '#9ca3af'}
                    />
                </View>
            </View>



            {/* Notifications */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionIcon}>🔔</Text>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('adhanNotifications')}</Text>
                </View>
                <View style={[styles.settingRow, { borderBottomColor: colors.borderLight }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.settingLabel, { color: colors.text }]} numberOfLines={2}>{t('enableNotifications')}</Text>
                        <Text style={[styles.settingHint, { color: colors.textMuted }]} numberOfLines={2}>{t('adhanNotifications') || 'Azaan alerts + Iqamah 5-min reminders'}</Text>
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
                        {/* Azaan Tone */}
                        <View style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}>
                            <Text style={[styles.settingLabel, { marginBottom: 8, color: colors.text }]}>🔊 {t('azaanTone') || 'Azaan Tone'}</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, { borderColor: colors.border, backgroundColor: colors.surface }, adhanTone === 'custom' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('adhan', 'custom')}
                                    >
                                        <Text style={[styles.toneOptionText, { color: colors.text }, adhanTone === 'custom' && styles.toneOptionTextActive]}>🕌 {t('appDefault') || 'App Default'}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playBundledTonePreview('adhan')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, { borderColor: colors.border, backgroundColor: colors.surface }, adhanTone === 'default' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('adhan', 'default')}
                                    >
                                        <Text style={[styles.toneOptionText, { color: colors.text }, adhanTone === 'default' && styles.toneOptionTextActive]}>📱 {t('deviceDefault') || 'Device Default'}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playDefaultTonePreview()} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <TouchableOpacity
                                    style={[styles.toneOption, { borderColor: colors.border, backgroundColor: colors.surface }, adhanTone === 'user' && styles.toneOptionActive]}
                                    onPress={() => pickCustomTone('adhan')}
                                >
                                    <Text style={[styles.toneOptionText, { color: colors.text }, adhanTone === 'user' && styles.toneOptionTextActive]}>📂 {t('pickYourOwn') || 'Pick Your Own'}</Text>
                                </TouchableOpacity>
                            </View>
                            {adhanTone === 'user' && adhanToneName && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
                                    <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }} numberOfLines={1}>🎵 {adhanToneName}</Text>
                                    {adhanToneUri && (
                                        <TouchableOpacity onPress={() => playTonePreview(adhanToneUri)} style={styles.previewBtn}>
                                            <Text style={styles.previewBtnText}>▶ {t('preview') || 'Preview'}</Text>
                                        </TouchableOpacity>
                                    )}
                                    <TouchableOpacity onPress={() => pickCustomTone('adhan')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>🔄 {t('change') || 'Change'}</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        {/* Iqamah Tone */}
                        <View style={{ paddingVertical: 12 }}>
                            <Text style={[styles.settingLabel, { marginBottom: 8, color: colors.text }]}>🔔 {t('iqamahTone') || 'Iqamah Tone'}</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, { borderColor: colors.border, backgroundColor: colors.surface }, iqamahTone === 'custom' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('iqamah', 'custom')}
                                    >
                                        <Text style={[styles.toneOptionText, { color: colors.text }, iqamahTone === 'custom' && styles.toneOptionTextActive]}>🕌 {t('appDefault') || 'App Default'}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playBundledTonePreview('iqamah')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                    <TouchableOpacity
                                        style={[styles.toneOption, { borderColor: colors.border, backgroundColor: colors.surface }, iqamahTone === 'default' && styles.toneOptionActive]}
                                        onPress={() => handleToneToggle('iqamah', 'default')}
                                    >
                                        <Text style={[styles.toneOptionText, { color: colors.text }, iqamahTone === 'default' && styles.toneOptionTextActive]}>📱 {t('deviceDefault') || 'Device Default'}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => playDefaultTonePreview()} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>▶</Text>
                                    </TouchableOpacity>
                                </View>
                                <TouchableOpacity
                                    style={[styles.toneOption, { borderColor: colors.border, backgroundColor: colors.surface }, iqamahTone === 'user' && styles.toneOptionActive]}
                                    onPress={() => pickCustomTone('iqamah')}
                                >
                                    <Text style={[styles.toneOptionText, { color: colors.text }, iqamahTone === 'user' && styles.toneOptionTextActive]}>📂 {t('pickYourOwn') || 'Pick Your Own'}</Text>
                                </TouchableOpacity>
                            </View>
                            {iqamahTone === 'user' && iqamahToneName && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
                                    <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }} numberOfLines={1}>🎵 {iqamahToneName}</Text>
                                    {iqamahToneUri && (
                                        <TouchableOpacity onPress={() => playTonePreview(iqamahToneUri)} style={styles.previewBtn}>
                                            <Text style={styles.previewBtnText}>▶ {t('preview') || 'Preview'}</Text>
                                        </TouchableOpacity>
                                    )}
                                    <TouchableOpacity onPress={() => pickCustomTone('iqamah')} style={styles.previewBtn}>
                                        <Text style={styles.previewBtnText}>🔄 {t('change') || 'Change'}</Text>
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
                        <View style={[styles.perPrayerContainer, { borderTopColor: colors.borderLight }]}>
                            <Text style={[styles.perPrayerTitle, { color: colors.textMuted }]}>{t('dndPerPrayer') || 'DND per Prayer'}</Text>
                            {PRAYER_DND_LIST.map(prayer => (
                                <View key={prayer.key} style={styles.perPrayerRow}>
                                    <Text style={[styles.perPrayerLabel, { color: colors.text }]}>
                                        {prayer.emoji} {t(prayer.key)}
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

                        <View style={[styles.settingRow, { borderBottomColor: colors.borderLight }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.settingLabel, { flexShrink: 1, color: colors.text }]} numberOfLines={2}>{t('activateDndBefore')}</Text>
                            </View>
                            <View style={styles.minuteSelector}>
                                <TouchableOpacity onPress={() => { const v = Math.max(0, dndBefore - 1); setDndBefore(v); AsyncStorage.setItem('dndBefore', v.toString()).then(() => rescheduleNotifications()); }}>
                                    <Text style={[styles.minBtn, { color: colors.primary }]}>−</Text>
                                </TouchableOpacity>
                                <Text style={[styles.minVal, { color: colors.text }]}>{dndBefore} {t('minutes')}</Text>
                                <TouchableOpacity onPress={() => { const v = dndBefore + 1; setDndBefore(v); AsyncStorage.setItem('dndBefore', v.toString()).then(() => rescheduleNotifications()); }}>
                                    <Text style={[styles.minBtn, { color: colors.primary }]}>+</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        <View style={[styles.settingRow, { borderBottomColor: colors.borderLight }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.settingLabel, { flexShrink: 1, color: colors.text }]} numberOfLines={2}>{t('deactivateDndAfter')}</Text>
                            </View>
                            <View style={styles.minuteSelector}>
                                <TouchableOpacity onPress={() => { const v = Math.max(0, dndAfter - 1); setDndAfter(v); AsyncStorage.setItem('dndAfter', v.toString()).then(() => rescheduleNotifications()); }}>
                                    <Text style={[styles.minBtn, { color: colors.primary }]}>−</Text>
                                </TouchableOpacity>
                                <Text style={[styles.minVal, { color: colors.text }]}>{dndAfter} {t('minutes')}</Text>
                                <TouchableOpacity onPress={() => { const v = dndAfter + 1; setDndAfter(v); AsyncStorage.setItem('dndAfter', v.toString()).then(() => rescheduleNotifications()); }}>
                                    <Text style={[styles.minBtn, { color: colors.primary }]}>+</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </>
                )}
            </View>

            {/* Mosque Admin — hidden behind 4-tap gesture */}
            {showAdmin && (
                <Animated.View style={[styles.section, { backgroundColor: colors.surface, opacity: adminRevealAnim }]}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionIcon}>🕌</Text>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('mosqueAdmin')}</Text>
                    </View>
                    <Text style={[styles.sectionDesc, { color: colors.textSecondary }]}>{t('setHomeMosque')}</Text>
                    <TouchableOpacity style={styles.adminBtn} onPress={onOpenAdmin}>
                        <Text style={styles.adminBtnText}>📋 {t('openAdminPanel')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.adminBtn, styles.superAdminBtn]} onPress={onOpenSuperAdmin}>
                        <Text style={styles.adminBtnText}>🛡️ {t('superAdmin') || 'Super Admin Panel'}</Text>
                    </TouchableOpacity>
                </Animated.View>
            )}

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
