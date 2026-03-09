import React, { useState, useEffect, useMemo } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
    ActivityIndicator, Alert, Switch, KeyboardAvoidingView, Platform,
    Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../integrations/supabase/client';
import { useLocations } from '../hooks/useLocations';
import { useCustomFilters, useLocationFilters, setLocationFilters } from '../hooks/useCustomFilters';
import { clearCacheForLocation, clearAllPrayerCache } from '../utils/prayerCache';
import { useTheme } from '../theme/ThemeContext';
import { sendPushToMosque } from '../native/pushService';
import { TimePicker12h } from '../components/TimePicker12h';

const SUPABASE_URL = "https://lhufqnokmdqkvzcxqwkl.supabase.co";

const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const dateRangeOptions = ['1-5', '6-11', '12-17', '18-23'];

function getMonthEndDay(monthName: string): number {
    const idx = monthNames.indexOf(monthName);
    if (idx === -1) return 31;
    return new Date(new Date().getFullYear(), idx + 1, 0).getDate();
}

function formatDateRangeDisplay(dateRange: string, monthName: string): string {
    if (!dateRange) return dateRange;
    const parts = dateRange.split('-');
    if (parts.length === 2) {
        const start = parseInt(parts[0]);
        const end = parseInt(parts[1]);
        const monthEnd = getMonthEndDay(monthName);
        // Cap both start and end to actual month-end
        const cappedStart = Math.min(start, monthEnd);
        const cappedEnd = Math.min(end, monthEnd);
        if (cappedStart !== start || cappedEnd !== end) {
            return `${cappedStart}-${cappedEnd}`;
        }
    }
    return dateRange;
}

function formatTime12h(time: string): string {
    if (!time) return '';
    const parts = time.split(':');
    if (parts.length < 2) return time;
    let h = parseInt(parts[0]);
    const m = parts[1];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${m} ${ampm}`;
}

interface MosqueAdminPanelProps {
    onBack: () => void;
    onOpenAnalytics?: (locationId: string, mosqueName: string) => void;
}

export const MosqueAdminPanel = ({ onBack, onOpenAnalytics }: MosqueAdminPanelProps) => {
    const { colors } = useTheme();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [locationId, setLocationId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [editingPT, setEditingPT] = useState<string | null>(null);
    const [addingNewPT, setAddingNewPT] = useState(false);
    const [newDateRange, setNewDateRange] = useState('1-5');
    const [selectedMonth, setSelectedMonth] = useState(monthNames[new Date().getMonth()]);
    const [expandedSection, setExpandedSection] = useState<string | null>('mosque');
    const [prayerTimes, setPrayerTimes] = useState<any[]>([]);
    const [ptLoading, setPtLoading] = useState(false);
    const [pushTitle, setPushTitle] = useState('');
    const [pushBody, setPushBody] = useState('');
    const [pushSending, setPushSending] = useState(false);

    // Announcement state
    const [announcements, setAnnouncements] = useState<any[]>([]);
    const [annLoading, setAnnLoading] = useState(false);
    const [annTitle, setAnnTitle] = useState('');
    const [annBody, setAnnBody] = useState('');
    const [annType, setAnnType] = useState<'general' | 'event' | 'nikah' | 'janazah'>('general');
    const [annPosting, setAnnPosting] = useState(false);

    const { data: locations } = useLocations({ includePaused: true });
    const mosque = useMemo(() => locations?.find(l => l.id === locationId), [locations, locationId]);

    // Restore session
    useEffect(() => {
        SecureStore.getItemAsync('mosqueAdminSession').then((saved) => {
            if (saved) {
                try {
                    const session = JSON.parse(saved);
                    setUsername(session.username);
                    setPassword(session.password);
                    setLocationId(session.locationId);
                    setIsLoggedIn(true);
                } catch { }
            }
        });
    }, []);

    // Fetch prayer times
    const fetchPrayerTimes = async () => {
        if (!locationId || !isLoggedIn) return;
        setPtLoading(true);
        try {
            const { data, error } = await supabase
                .from('prayer_times')
                .select('*')
                .eq('location_id', locationId)
                .eq('month', selectedMonth);
            if (error) throw error;
            const sorted = (data || []).sort((a, b) => {
                const aStart = parseInt(a.date_range.match(/^(\d+)/)?.[1] || '999');
                const bStart = parseInt(b.date_range.match(/^(\d+)/)?.[1] || '999');
                return aStart - bStart;
            });
            setPrayerTimes(sorted);
        } catch (e: any) {
            Alert.alert('Error', e.message);
        } finally {
            setPtLoading(false);
        }
    };

    useEffect(() => { fetchPrayerTimes(); }, [locationId, isLoggedIn, selectedMonth]);

    const handleLogin = async () => {
        if (!username.trim() || !password.trim()) {
            Alert.alert('Missing Fields', 'Please enter your username and password');
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'login', username, password }),
            });
            const data = await res.json();
            if (!res.ok) {
                Alert.alert('Login Failed', data.error || 'Invalid credentials');
                return;
            }
            setLocationId(data.location_id);
            setIsLoggedIn(true);
            await SecureStore.setItemAsync('mosqueAdminSession', JSON.stringify({
                username, password, locationId: data.location_id
            }));
            Alert.alert('Success', 'Logged in successfully!');
        } catch (err: any) {
            Alert.alert('Error', err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        setIsLoggedIn(false);
        setLocationId(null);
        setUsername('');
        setPassword('');
        await SecureStore.deleteItemAsync('mosqueAdminSession');
    };

    const handleUpdateMosque = async (field: string, value: any) => {
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_location',
                    username, password, location_id: locationId,
                    data: { [field]: value }
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            Alert.alert('Success', `${field} updated!`);
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    const clearPrayerCaches = async () => {
        if (locationId) clearCacheForLocation(locationId);
        clearAllPrayerCache();
        fetchPrayerTimes();
    };

    const handleUpdatePrayerTime = async (ptId: string, fields: Record<string, any>) => {
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_prayer_times',
                    username, password, location_id: locationId,
                    data: { id: ptId, ...fields }
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            Alert.alert('Success', 'Prayer time updated!');
            clearPrayerCaches();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    const handleAddPrayerTime = async (fields: Record<string, any>) => {
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_prayer_times',
                    username, password, location_id: locationId,
                    data: { month: selectedMonth, date_range: newDateRange, ...fields }
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            Alert.alert('Success', `Prayer times added for ${newDateRange} ${selectedMonth}!`);
            setAddingNewPT(false);
            setNewDateRange('1-5');
            clearPrayerCaches();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    // --- Announcements CRUD ---
    const fetchAnnouncements = async () => {
        if (!locationId) return;
        setAnnLoading(true);
        try {
            const { data, error } = await supabase
                .from('mosque_announcements')
                .select('*')
                .eq('location_id', locationId)
                .order('created_at', { ascending: false })
                .limit(20);
            if (!error && data) setAnnouncements(data);
        } catch (err) {
            console.error('Failed to fetch announcements:', err);
        } finally {
            setAnnLoading(false);
        }
    };

    useEffect(() => { if (isLoggedIn && locationId) fetchAnnouncements(); }, [isLoggedIn, locationId]);

    const handlePostAnnouncement = async () => {
        if (!locationId || !annTitle.trim() || !annBody.trim()) return;
        setAnnPosting(true);
        try {
            const { error } = await supabase
                .from('mosque_announcements')
                .insert({
                    location_id: locationId,
                    title: annTitle.trim(),
                    body: annBody.trim(),
                });
            if (error) throw error;
            Alert.alert('✅ Posted!', 'Announcement posted successfully. Users following this mosque will be notified.');
            setAnnTitle('');
            setAnnBody('');
            setAnnType('general');
            fetchAnnouncements();
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to post announcement');
        } finally {
            setAnnPosting(false);
        }
    };

    const handleDeleteAnnouncement = async (annId: string) => {
        Alert.alert('Delete Announcement', 'Are you sure you want to delete this announcement?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                        const { error } = await supabase
                            .from('mosque_announcements')
                            .delete()
                            .eq('id', annId);
                        if (error) throw error;
                        fetchAnnouncements();
                    } catch (err: any) {
                        Alert.alert('Error', err.message || 'Failed to delete');
                    }
                }
            },
        ]);
    };

    // LOGIN SCREEN
    if (!isLoggedIn) {
        return (
            <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={styles.loginHeader}>
                    <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                        <Text style={{ fontSize: 20 }}>←</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.loginCard}>
                    <View style={[styles.loginIconCircle, { backgroundColor: colors.primarySurface }]}>
                        <Text style={{ fontSize: 28 }}>🔐</Text>
                    </View>
                    <Text style={[styles.loginTitle, { color: colors.text }]}>Mosque Admin Login</Text>
                    <Text style={[styles.loginSubtitle, { color: colors.textMuted }]}>Login to manage your mosque data</Text>

                    <TextInput
                        style={[styles.input, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder }]}
                        placeholder="Username"
                        placeholderTextColor={colors.inputPlaceholder}
                        value={username}
                        onChangeText={setUsername}
                        autoCapitalize="none"
                    />

                    <View style={styles.passwordRow}>
                        <TextInput
                            style={[styles.input, styles.passwordInput, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder }]}
                            placeholder="Password"
                            placeholderTextColor={colors.inputPlaceholder}
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                        />
                        <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                            <Text>{showPassword ? '🙈' : '👁️'}</Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        style={[styles.loginBtn, { opacity: loading || !username || !password ? 0.5 : 1 }]}
                        onPress={handleLogin}
                        disabled={loading || !username || !password}
                    >
                        <Text style={styles.loginBtnText}>{loading ? 'Logging in...' : 'Login'}</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        );
    }

    // ADMIN PANEL
    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.adminHeader, { backgroundColor: colors.headerBg }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={{ fontSize: 18, color: '#fff' }}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.adminTitle, { color: colors.headerText }]} numberOfLines={1}>
                    {mosque?.mosque_name || 'Admin Panel'}
                </Text>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
                    <Text style={{ fontSize: 14 }}>🚪</Text>
                </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
                {/* Quick Actions */}
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    {onOpenAnalytics && locationId && (
                        <TouchableOpacity
                            style={{ flex: 1, backgroundColor: '#3b82f6', borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}
                            onPress={() => onOpenAnalytics(locationId, mosque?.mosque_name || 'Mosque')}
                        >
                            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>📊 Analytics</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Push Notification Section */}
                <View style={[styles.sectionCard, { backgroundColor: colors.cardBg, borderColor: colors.border, marginBottom: 12 }]}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>📢 Notify Subscribers</Text>
                    </View>
                    <View style={styles.sectionBody}>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder }]}
                            placeholder="Notification Title"
                            placeholderTextColor={colors.inputPlaceholder}
                            value={pushTitle}
                            onChangeText={setPushTitle}
                        />
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder, height: 60, textAlignVertical: 'top' }]}
                            placeholder="Notification Body"
                            placeholderTextColor={colors.inputPlaceholder}
                            value={pushBody}
                            onChangeText={setPushBody}
                            multiline
                        />
                        <TouchableOpacity
                            style={[styles.loginBtn, { opacity: pushSending || !pushTitle || !pushBody ? 0.5 : 1, marginTop: 0 }]}
                            disabled={pushSending || !pushTitle || !pushBody}
                            onPress={async () => {
                                if (!locationId) return;
                                setPushSending(true);
                                const result = await sendPushToMosque(locationId, pushTitle, pushBody, password);
                                setPushSending(false);
                                if (result.success) {
                                    Alert.alert('✅ Sent!', `Notification sent to ${result.sent} subscribers.`);
                                    setPushTitle('');
                                    setPushBody('');
                                } else {
                                    Alert.alert('❌ Failed', result.error || 'Could not send notification');
                                }
                            }}
                        >
                            <Text style={styles.loginBtnText}>{pushSending ? 'Sending...' : '📢 Send Push Notification'}</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Mosque Info Section */}
                <CollapsibleSection
                    title="🕌 Mosque Info"
                    expanded={expandedSection === 'mosque'}
                    onToggle={() => setExpandedSection(expandedSection === 'mosque' ? null : 'mosque')}
                    colors={colors}
                >
                    {mosque && (
                        <View style={{ gap: 8 }}>
                            <EditableField label="Mosque Name" value={mosque.mosque_name} onSave={v => handleUpdateMosque('mosque_name', v)} colors={colors} />
                            <EditableField label="District" value={mosque.district} onSave={v => handleUpdateMosque('district', v)} colors={colors} />
                            <EditableField label="Capacity" value={mosque.mosque_capacity || ''} onSave={v => handleUpdateMosque('mosque_capacity', v)} colors={colors} />
                            <EditableField label="Sahar Food Contact" value={mosque.sahar_food_contact_number || ''} onSave={v => handleUpdateMosque('sahar_food_contact_number', v)} colors={colors} />
                            <EditableField label="Sahar Food Time" value={mosque.sahar_food_time || ''} onSave={v => handleUpdateMosque('sahar_food_time', v)} colors={colors} />

                            <View style={[styles.fieldRow, { borderBottomColor: colors.border }]}>
                                <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>Show Monthly Schedule</Text>
                                <Switch
                                    value={mosque.show_month_schedule || false}
                                    onValueChange={v => handleUpdateMosque('show_month_schedule', v)}
                                    trackColor={{ false: '#d1d5db', true: '#34d399' }}
                                    thumbColor={mosque.show_month_schedule ? '#059669' : '#f3f4f6'}
                                />
                            </View>
                        </View>
                    )}
                </CollapsibleSection>

                {/* Mosque Images */}
                <CollapsibleSection
                    title="📸 Mosque Images"
                    expanded={expandedSection === 'images'}
                    onToggle={() => setExpandedSection(expandedSection === 'images' ? null : 'images')}
                    colors={colors}
                >
                    {locationId && (
                        <MosqueImagesAdmin locationId={locationId} colors={colors} />
                    )}
                </CollapsibleSection>

                {/* Announcements Section */}
                <CollapsibleSection
                    title="📢 Announcements"
                    expanded={expandedSection === 'announcements'}
                    onToggle={() => setExpandedSection(expandedSection === 'announcements' ? null : 'announcements')}
                    colors={colors}
                >
                    {/* Post New Announcement */}
                    <View style={{ gap: 10, marginBottom: 16 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Post New Announcement</Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder }]}
                            placeholder="Announcement Title"
                            placeholderTextColor={colors.inputPlaceholder}
                            value={annTitle}
                            onChangeText={setAnnTitle}
                        />
                        <TextInput
                            style={[styles.input, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder, height: 80, textAlignVertical: 'top' }]}
                            placeholder="Announcement details..."
                            placeholderTextColor={colors.inputPlaceholder}
                            value={annBody}
                            onChangeText={setAnnBody}
                            multiline
                        />
                        {/* Type selector */}
                        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                            {(['general', 'event', 'nikah', 'janazah'] as const).map(type => (
                                <TouchableOpacity
                                    key={type}
                                    onPress={() => setAnnType(type)}
                                    style={[
                                        styles.monthChip,
                                        annType === type && styles.monthChipActive,
                                    ]}
                                >
                                    <Text style={[
                                        styles.monthChipText,
                                        annType === type && styles.monthChipTextActive,
                                    ]}>
                                        {type === 'general' ? '📋 General' : type === 'event' ? '🎉 Event' : type === 'nikah' ? '💍 Nikah' : '🕊️ Janazah'}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TouchableOpacity
                            style={[styles.loginBtn, { opacity: annPosting || !annTitle || !annBody ? 0.5 : 1, marginTop: 0 }]}
                            disabled={annPosting || !annTitle.trim() || !annBody.trim()}
                            onPress={handlePostAnnouncement}
                        >
                            <Text style={styles.loginBtnText}>{annPosting ? 'Posting...' : '📢 Post Announcement'}</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Existing Announcements */}
                    {annLoading && <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />}
                    {!annLoading && announcements.length === 0 && (
                        <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                            <Text style={{ fontSize: 24, marginBottom: 8 }}>📭</Text>
                            <Text style={{ color: colors.textMuted, fontSize: 13 }}>No announcements posted yet</Text>
                        </View>
                    )}
                    {announcements.map(ann => (
                        <View key={ann.id} style={{ backgroundColor: colors.background, borderRadius: 12, padding: 14, marginBottom: 8 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <View style={{ flex: 1, marginRight: 8 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
                                            {ann.type === 'event' ? '🎉' : ann.type === 'nikah' ? '💍' : ann.type === 'janazah' ? '🕊️' : '📋'}
                                            {' '}{(ann.type || 'general').charAt(0).toUpperCase() + (ann.type || 'general').slice(1)}
                                        </Text>
                                    </View>
                                    <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 2 }}>{ann.title}</Text>
                                    <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 18 }}>{ann.body}</Text>
                                    <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                                        {new Date(ann.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={() => handleDeleteAnnouncement(ann.id)}
                                    style={{ padding: 6, backgroundColor: '#fee2e2', borderRadius: 8 }}
                                >
                                    <Text style={{ fontSize: 12 }}>🗑️</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
                </CollapsibleSection>

                {/* Amenities & Filters */}
                <CollapsibleSection
                    title="🏷️ Amenities & Filters"
                    expanded={expandedSection === 'filters'}
                    onToggle={() => setExpandedSection(expandedSection === 'filters' ? null : 'filters')}
                    colors={colors}
                >
                    {mosque && (
                        <View style={{ marginBottom: 16 }}>
                            {/* Hardcoded amenities removed: everything is managed via Custom Filters below */}
                        </View>
                    )}
                    <AmenitiesFiltersSection locationId={locationId!} username={username} password={password} colors={colors} />
                </CollapsibleSection>

                {/* Prayer Times Section */}
                <CollapsibleSection
                    title="🕐 Prayer Times"
                    expanded={expandedSection === 'prayer'}
                    onToggle={() => setExpandedSection(expandedSection === 'prayer' ? null : 'prayer')}
                    colors={colors}
                >
                    {/* Month selector */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                        {monthNames.map(m => (
                            <TouchableOpacity
                                key={m}
                                onPress={() => setSelectedMonth(m)}
                                style={[
                                    styles.monthChip,
                                    selectedMonth === m && styles.monthChipActive,
                                ]}
                            >
                                <Text style={[
                                    styles.monthChipText,
                                    selectedMonth === m && styles.monthChipTextActive,
                                ]}>{m.slice(0, 3)}</Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>

                    {/* Add New Date Range */}
                    <TouchableOpacity
                        style={styles.addPTBtn}
                        onPress={() => setAddingNewPT(!addingNewPT)}
                    >
                        <Text style={styles.addPTBtnText}>
                            {addingNewPT ? '✕ Cancel Adding' : '＋ Add New Date Range'}
                        </Text>
                    </TouchableOpacity>

                    {/* New Prayer Time Form */}
                    {addingNewPT && (
                        <View style={[styles.addPTForm, { backgroundColor: colors.primarySurface }]}>
                            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary, marginBottom: 8 }}>
                                Date Range:
                            </Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                                {[...dateRangeOptions, `24-${getMonthEndDay(selectedMonth)}`].map(dr => (
                                    <TouchableOpacity
                                        key={dr}
                                        onPress={() => setNewDateRange(dr)}
                                        style={[
                                            styles.dateRangeChip,
                                            newDateRange === dr && { backgroundColor: colors.primary },
                                        ]}
                                    >
                                        <Text style={[
                                            styles.dateRangeChipText,
                                            newDateRange === dr && { color: '#fff' },
                                        ]}>{dr}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                            <Text style={{ fontSize: 11, color: colors.primary, marginBottom: 8 }}>
                                Adding for <Text style={{ fontWeight: '700' }}>{newDateRange} {selectedMonth}</Text>
                            </Text>
                            <PrayerTimeEditor
                                prayerTime={{}}
                                onSave={(fields: Record<string, any>) => handleAddPrayerTime(fields)}
                                onCancel={() => setAddingNewPT(false)}
                                colors={colors}
                            />
                        </View>
                    )}

                    {/* Existing prayer times */}
                    {ptLoading && <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />}

                    {!ptLoading && prayerTimes.length === 0 && !addingNewPT && (
                        <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                            <Text style={{ fontSize: 28, marginBottom: 8 }}>🕐</Text>
                            <Text style={{ fontSize: 14, color: colors.textMuted }}>No prayer times for {selectedMonth}</Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>Tap "Add New Date Range" to add</Text>
                        </View>
                    )}

                    {prayerTimes.map(pt => (
                        <View key={pt.id} style={[styles.ptCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                            <View style={styles.ptCardHeader}>
                                <Text style={[styles.ptCardTitle, { color: colors.text }]}>
                                    {formatDateRangeDisplay(pt.date_range, selectedMonth)} {selectedMonth}
                                </Text>
                                <TouchableOpacity
                                    onPress={() => setEditingPT(editingPT === pt.id ? null : pt.id)}
                                    style={[styles.editBtn, { backgroundColor: colors.primarySurface }]}
                                >
                                    <Text style={{ fontSize: 12 }}>✏️</Text>
                                </TouchableOpacity>
                            </View>

                            {editingPT === pt.id ? (
                                <PrayerTimeEditor
                                    prayerTime={pt}
                                    onSave={(fields: Record<string, any>) => { handleUpdatePrayerTime(pt.id, fields); setEditingPT(null); }}
                                    onCancel={() => setEditingPT(null)}
                                    colors={colors}
                                />
                            ) : (
                                <View style={{ gap: 6 }}>
                                    {[
                                        { name: 'Fajr', icon: '🌅', adhan: 'fajr_adhan', iqamah: 'fajr_iqamah', bg: '#eef2ff' },
                                        { name: 'Zuhr', icon: '☀️', adhan: 'dhuhr_adhan', iqamah: 'dhuhr_iqamah', bg: '#fffbeb' },
                                        { name: 'Asr', icon: '🌤️', adhan: 'asr_adhan', iqamah: 'asr_iqamah', bg: '#fff7ed' },
                                        { name: 'Maghrib', icon: '🌇', adhan: 'maghrib_adhan', iqamah: 'maghrib_iqamah', bg: '#fff1f2' },
                                        { name: 'Isha', icon: '🌙', adhan: 'isha_adhan', iqamah: 'isha_iqamah', bg: '#faf5ff' },
                                    ].map(prayer => (
                                        <View key={prayer.name} style={[styles.prayerRow, { backgroundColor: prayer.bg }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Text style={{ fontSize: 14 }}>{prayer.icon}</Text>
                                                <Text style={styles.prayerName}>{prayer.name}</Text>
                                            </View>
                                            <View style={{ flexDirection: 'row', gap: 16 }}>
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={styles.timeLabel}>Azaan</Text>
                                                    <Text style={[styles.timeValue, { color: '#3b82f6' }]}>{formatTime12h(pt[prayer.adhan])}</Text>
                                                </View>
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={styles.timeLabel}>Iqamah</Text>
                                                    <Text style={[styles.timeValue, { color: '#059669' }]}>{formatTime12h(pt[prayer.iqamah])}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    ))}
                                    {/* Jummah */}
                                    {pt.jummah_adhan && (
                                        <View style={[styles.prayerRow, { backgroundColor: '#f0fdfa' }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Text style={{ fontSize: 14 }}>🕌</Text>
                                                <Text style={styles.prayerName}>Jummah</Text>
                                            </View>
                                            <View style={{ flexDirection: 'row', gap: 16 }}>
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={styles.timeLabel}>Azaan</Text>
                                                    <Text style={[styles.timeValue, { color: '#3b82f6' }]}>{formatTime12h(pt.jummah_adhan)}</Text>
                                                </View>
                                                <View style={{ alignItems: 'center' }}>
                                                    <Text style={styles.timeLabel}>Khutbah</Text>
                                                    <Text style={[styles.timeValue, { color: '#059669' }]}>{formatTime12h(pt.jummah_iqamah)}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    )}
                                    {/* Ramadan */}
                                    {(pt.sahar_end || pt.ifthar_time || pt.tharaweeh || pt.maghrib_ramadan_adhan) && (
                                        <View style={[styles.prayerRow, { backgroundColor: '#faf5ff', flexDirection: 'column', alignItems: 'flex-start' }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                                <Text style={{ fontSize: 14 }}>🌙</Text>
                                                <Text style={[styles.prayerName, { color: '#7c3aed' }]}>Ramadan</Text>
                                            </View>
                                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                                                {pt.sahar_end && (
                                                    <View><Text style={styles.timeLabel}>Sahar End</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.sahar_end)}</Text></View>
                                                )}
                                                {pt.ifthar_time && (
                                                    <View><Text style={styles.timeLabel}>Iftar</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.ifthar_time)}</Text></View>
                                                )}
                                                {pt.tharaweeh && (
                                                    <View><Text style={styles.timeLabel}>Tharaweeh</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.tharaweeh)}</Text></View>
                                                )}
                                                {pt.maghrib_ramadan_adhan && (
                                                    <View><Text style={styles.timeLabel}>Magh R.Azaan</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.maghrib_ramadan_adhan)}</Text></View>
                                                )}
                                                {pt.maghrib_ramadan_iqamah && (
                                                    <View><Text style={styles.timeLabel}>Magh R.Iqamah</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.maghrib_ramadan_iqamah)}</Text></View>
                                                )}
                                                {pt.fajr_ramadan_iqamah && (
                                                    <View><Text style={styles.timeLabel}>Fajr R.Iqamah</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.fajr_ramadan_iqamah)}</Text></View>
                                                )}
                                                {pt.isha_ramadan_iqamah && (
                                                    <View><Text style={styles.timeLabel}>Isha R.Iqamah</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.isha_ramadan_iqamah)}</Text></View>
                                                )}
                                            </View>
                                        </View>
                                    )}
                                    {/* Tahajjud & Ishraq — always show, computed from isha/fajr/sunrise if DB empty */}
                                    {(() => {
                                        // Compute tahajjud from isha/fajr if DB columns are empty
                                        let tahajjudStart = pt.tahajjud_start || '';
                                        let tahajjudEnd = pt.tahajjud_end || '';
                                        let ishraqTime = pt.ishraq_time || '';
                                        let tahajjudComputed = false;
                                        let ishraqComputed = false;

                                        if (!tahajjudStart && pt.isha_adhan && pt.fajr_adhan) {
                                            const ishaParts = pt.isha_adhan.split(':');
                                            const fajrParts = pt.fajr_adhan.split(':');
                                            if (ishaParts.length >= 2 && fajrParts.length >= 2) {
                                                const ishaMin = parseInt(ishaParts[0]) * 60 + parseInt(ishaParts[1]);
                                                let fajrMin = parseInt(fajrParts[0]) * 60 + parseInt(fajrParts[1]);
                                                if (fajrMin <= ishaMin) fajrMin += 24 * 60;
                                                const nightDuration = fajrMin - ishaMin;
                                                const tahajjudStartMin = ishaMin + Math.floor(nightDuration * 2 / 3);
                                                const th = Math.floor((tahajjudStartMin % (24 * 60)) / 60);
                                                const tm = tahajjudStartMin % 60;
                                                tahajjudStart = `${th}:${tm < 10 ? '0' + tm : tm}`;
                                                tahajjudEnd = pt.fajr_adhan;
                                                tahajjudComputed = true;
                                            }
                                        }

                                        if (!ishraqTime && pt.sun_rise) {
                                            const srParts = pt.sun_rise.split(':');
                                            if (srParts.length >= 2) {
                                                let ih = parseInt(srParts[0]);
                                                let im = parseInt(srParts[1]) + 15;
                                                if (im >= 60) { ih++; im -= 60; }
                                                ishraqTime = `${ih}:${im < 10 ? '0' + im : im}`;
                                                ishraqComputed = true;
                                            }
                                        }

                                        if (!tahajjudStart && !ishraqTime) return null;

                                        return (
                                            <View style={[styles.prayerRow, { backgroundColor: '#f0f9ff', flexDirection: 'column', alignItems: 'flex-start' }]}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                                    <Text style={{ fontSize: 14 }}>🌌</Text>
                                                    <Text style={[styles.prayerName, { color: '#1e40af' }]}>Tahajjud & Ishraq</Text>
                                                </View>
                                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                                                    {tahajjudStart ? (
                                                        <View>
                                                            <Text style={styles.timeLabel}>Tahajjud Start{tahajjudComputed ? ' ✦' : ''}</Text>
                                                            <Text style={[styles.timeValue, { color: '#1e40af' }]}>{formatTime12h(tahajjudStart)}</Text>
                                                        </View>
                                                    ) : null}
                                                    {tahajjudEnd ? (
                                                        <View>
                                                            <Text style={styles.timeLabel}>Tahajjud End{tahajjudComputed ? ' ✦' : ''}</Text>
                                                            <Text style={[styles.timeValue, { color: '#1e40af' }]}>{formatTime12h(tahajjudEnd)}</Text>
                                                        </View>
                                                    ) : null}
                                                    {ishraqTime ? (
                                                        <View>
                                                            <Text style={styles.timeLabel}>Ishraq{ishraqComputed ? ' ✦' : ''}</Text>
                                                            <Text style={[styles.timeValue, { color: '#1e40af' }]}>{formatTime12h(ishraqTime)}</Text>
                                                        </View>
                                                    ) : null}
                                                </View>
                                                {(tahajjudComputed || ishraqComputed) && (
                                                    <Text style={{ fontSize: 9, color: '#6b7280', marginTop: 4, fontStyle: 'italic' }}>✦ Auto-calculated from prayer times</Text>
                                                )}
                                            </View>
                                        );
                                    })()}
                                    {/* Sun Times */}
                                    {(pt.sun_rise || pt.mid_noon || pt.sun_set) && (
                                        <View style={[styles.prayerRow, { backgroundColor: '#fefce8', flexDirection: 'column', alignItems: 'flex-start' }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                                <Text style={{ fontSize: 14 }}>☀️</Text>
                                                <Text style={[styles.prayerName, { color: '#b45309' }]}>Sun Times</Text>
                                            </View>
                                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                                                {pt.sun_rise && (
                                                    <View><Text style={styles.timeLabel}>Sunrise</Text><Text style={[styles.timeValue, { color: '#b45309' }]}>{formatTime12h(pt.sun_rise)}</Text></View>
                                                )}
                                                {pt.mid_noon && (
                                                    <View><Text style={styles.timeLabel}>Noon</Text><Text style={[styles.timeValue, { color: '#b45309' }]}>{formatTime12h(pt.mid_noon)}</Text></View>
                                                )}
                                                {pt.sun_set && (
                                                    <View><Text style={styles.timeLabel}>Sunset</Text><Text style={[styles.timeValue, { color: '#b45309' }]}>{formatTime12h(pt.sun_set)}</Text></View>
                                                )}
                                            </View>
                                        </View>
                                    )}
                                </View>
                            )}
                        </View>
                    ))}
                </CollapsibleSection>
            </ScrollView>
        </View>
    );
};

// === HELPER COMPONENTS ===

const CollapsibleSection = ({ title, expanded, onToggle, children, colors }: any) => (
    <View style={[styles.sectionCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
        <TouchableOpacity onPress={onToggle} style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
            <Text style={{ fontSize: 14, color: colors.textMuted }}>{expanded ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        {expanded && <View style={styles.sectionBody}>{children}</View>}
    </View>
);

const EditableField = ({ label, value, onSave, colors }: { label: string; value: string; onSave: (v: string) => void; colors: any }) => {
    const [editing, setEditing] = useState(false);
    const [val, setVal] = useState(value);

    // Sync val with latest prop value when not editing
    useEffect(() => {
        if (!editing) setVal(value);
    }, [value, editing]);

    if (!editing) {
        return (
            <View style={[styles.fieldRow, { backgroundColor: colors.background }]}>
                <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</Text>
                    <Text style={[styles.fieldValue, { color: colors.text }]}>{value || '-'}</Text>
                </View>
                <TouchableOpacity onPress={() => { setVal(value); setEditing(true); }} style={[styles.editFieldBtn, { borderColor: colors.border }]}>
                    <Text style={{ fontSize: 12 }}>✏️</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={[styles.fieldRow, { backgroundColor: colors.primarySurface, flexDirection: 'column', alignItems: 'stretch' }]}>
            <Text style={[styles.fieldLabel, { color: colors.primary }]}>{label}</Text>
            <TextInput
                value={val}
                onChangeText={setVal}
                style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.primary, minHeight: 44, textAlignVertical: 'top' }]}
                autoFocus
                multiline
                scrollEnabled
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <TouchableOpacity onPress={() => { onSave(val); setEditing(false); }} style={[styles.saveBtn, { flex: 1 }]}>
                    <Text style={styles.saveBtnText}>💾 Save</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditing(false)} style={styles.cancelBtn}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const ToggleField = ({ label, value, onSave }: { label: string; value: boolean; onSave: (v: boolean) => void }) => (
    <View style={styles.toggleRow}>
        <Text style={styles.toggleLabel}>{label}</Text>
        <Switch
            value={value}
            onValueChange={() => onSave(!value)}
            trackColor={{ false: '#d1d5db', true: '#34d399' }}
            thumbColor={value ? '#059669' : '#f4f4f5'}
        />
    </View>
);

const PrayerTimeEditor = ({ prayerTime, onSave, onCancel, colors }: any) => {
    const prayerGroups = [
        { title: '🌅 Fajr', fields: [{ key: 'fajr_adhan', label: 'Azaan' }, { key: 'fajr_iqamah', label: 'Iqamah' }] },
        { title: '☀️ Zuhr', fields: [{ key: 'dhuhr_adhan', label: 'Azaan' }, { key: 'dhuhr_iqamah', label: 'Iqamah' }] },
        { title: '🌤️ Asr', fields: [{ key: 'asr_adhan', label: 'Azaan' }, { key: 'asr_iqamah', label: 'Iqamah' }] },
        { title: '🌇 Maghrib', fields: [{ key: 'maghrib_adhan', label: 'Azaan' }, { key: 'maghrib_iqamah', label: 'Iqamah' }] },
        { title: '🌙 Isha', fields: [{ key: 'isha_adhan', label: 'Azaan' }, { key: 'isha_iqamah', label: 'Iqamah' }] },
        { title: '🕌 Jummah', fields: [{ key: 'jummah_adhan', label: 'Azaan' }, { key: 'jummah_iqamah', label: 'Khutbah' }] },
        {
            title: '🌙 Ramadan', fields: [
                { key: 'sahar_end', label: 'Sahar End' },
                { key: 'ifthar_time', label: 'Iftar' },
                { key: 'tharaweeh', label: 'Tharaweeh' },
                { key: 'fajr_ramadan_iqamah', label: 'Fajr R.Iqamah' },
                { key: 'maghrib_ramadan_adhan', label: 'Magh R.Azaan' },
                { key: 'maghrib_ramadan_iqamah', label: 'Magh R.Iqamah' },
                { key: 'isha_ramadan_iqamah', label: 'Isha R.Iqamah' },
            ]
        },
        {
            title: '🌌 Tahajjud / Ishraq', fields: [
                { key: 'tahajjud_start', label: 'Tahajjud Start' },
                { key: 'tahajjud_end', label: 'Tahajjud End' },
                { key: 'ishraq_time', label: 'Ishraq Time' },
            ]
        },
        {
            title: '🌞 Sun Times', fields: [
                { key: 'sun_rise', label: 'Sunrise' },
                { key: 'mid_noon', label: 'Mid Noon' },
                { key: 'sun_set', label: 'Sunset' },
            ]
        },
    ];

    const allFields = prayerGroups.flatMap(g => g.fields);
    const [values, setValues] = useState<Record<string, string>>(() => {
        const v: Record<string, string> = {};
        allFields.forEach(f => { v[f.key] = prayerTime[f.key] || ''; });
        return v;
    });

    return (
        <View style={{ gap: 10 }}>
            {prayerGroups.map(group => (
                <View key={group.title} style={[styles.editorGroup,
                { backgroundColor: colors?.surface || '#fff', borderColor: colors?.borderLight || '#e5e7eb' },
                group.title.includes('Ramadan') && { backgroundColor: colors?.surfaceElevated || '#faf5ff', borderColor: '#e9d5ff' },
                group.title.includes('Tahajjud') && { backgroundColor: colors?.surfaceElevated || '#f0f9ff', borderColor: '#bae6fd' },
                ]}>
                    <Text style={[styles.editorGroupTitle,
                    { color: colors?.text || '#1f2937' },
                    group.title.includes('Ramadan') && { color: '#7c3aed' },
                    group.title.includes('Tahajjud') && { color: '#0369a1' },
                    ]}>{group.title}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {group.fields.map(f => (
                            <View key={f.key} style={{ width: '47%' }}>
                                <Text style={{ fontSize: 10, color: colors?.textMuted || '#6b7280', marginBottom: 2 }}>{f.label}</Text>
                                <TimePicker12h
                                    value={values[f.key]}
                                    onChange={v => setValues(prev => ({ ...prev, [f.key]: v }))}
                                    label={f.label}
                                    colors={colors}
                                />
                            </View>
                        ))}
                    </View>
                </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <TouchableOpacity
                    style={[styles.saveBtn, { flex: 1 }]}
                    onPress={() => {
                        const changed: Record<string, any> = {};
                        if (!prayerTime.id) {
                            Object.entries(values).forEach(([k, v]) => { changed[k] = v; });
                        } else {
                            Object.entries(values).forEach(([k, v]) => {
                                if (v !== (prayerTime[k] || '')) changed[k] = v;
                            });
                        }
                        if (Object.keys(changed).length > 0) onSave(changed);
                        else onCancel();
                    }}
                >
                    <Text style={styles.saveBtnText}>💾 Save Changes</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const AmenitiesFiltersSection = ({ locationId, username, password, colors }: any) => {
    const { data: filters, isLoading: filtersLoading } = useCustomFilters();
    const { data: activeFilterIds, isLoading: locationFiltersLoading, refetch } = useLocationFilters(locationId);
    const [saving, setSaving] = useState(false);

    const toggleFilter = async (filterId: string) => {
        if (!activeFilterIds) return;
        const isActive = activeFilterIds.includes(filterId);
        const newIds = isActive
            ? activeFilterIds.filter((id: string) => id !== filterId)
            : [...activeFilterIds, filterId];

        setSaving(true);
        try {
            await setLocationFilters(locationId, newIds, username, password);
            refetch();
            Alert.alert('Success', isActive ? 'Filter removed' : 'Filter added');
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to update filters');
        } finally {
            setSaving(false);
        }
    };

    if (filtersLoading || locationFiltersLoading) {
        return <ActivityIndicator color={colors.primary} />;
    }

    if (!filters || filters.length === 0) {
        return (
            <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                <Text style={{ fontSize: 14, color: colors.textMuted }}>No custom filters available</Text>
                <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>Ask super admin to add filters</Text>
            </View>
        );
    }

    return (
        <View>
            <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 8 }}>Tap to toggle amenities your mosque offers:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {filters.map((filter: any) => {
                    const isActive = activeFilterIds?.includes(filter.id) || false;
                    return (
                        <TouchableOpacity
                            key={filter.id}
                            onPress={() => toggleFilter(filter.id)}
                            disabled={saving}
                            style={[
                                styles.filterChip,
                                isActive ? { backgroundColor: colors.primarySurface, borderColor: colors.primary } : { backgroundColor: '#f3f4f6', borderColor: '#e5e7eb' },
                            ]}
                        >
                            <Text style={{ fontSize: 14 }}>{filter.icon}</Text>
                            <Text style={[styles.filterChipText, isActive && { color: colors.primary }]}>{filter.name}</Text>
                            {isActive && <Text style={{ color: colors.primary }}>✓</Text>}
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
};

const MosqueImagesAdmin = ({ locationId, colors }: { locationId: string, colors: any }) => {
    const [images, setImages] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (locationId) fetchImages();
    }, [locationId]);

    const fetchImages = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase.storage.from('mosque-images').list(locationId, { limit: 20 });
            if (error) throw error;
            if (data) {
                const validImages = data.filter(f => f.name.match(/\.(jpg|jpeg|png|webp)$/i));
                setImages(validImages);
            }
        } catch (e) {
            console.error('Failed to fetch images', e);
        } finally {
            setLoading(false);
        }
    };

    const deleteImage = async (filename: string) => {
        Alert.alert('Delete Image', 'Are you sure you want to delete this image?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    setLoading(true);
                    const { error } = await supabase.storage.from('mosque-images').remove([`${locationId}/${filename}`]);
                    if (error) Alert.alert('Error', 'Failed to delete image');
                    else fetchImages();
                }
            }
        ]);
    };

    const uploadAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
        setUploading(true);
        let successCount = 0;
        let failCount = 0;
        let lastError = '';

        for (let i = 0; i < assets.length; i++) {
            const asset = assets[i];
            try {
                let base64Data: string | undefined;

                // Try ImageManipulator first for compression
                try {
                    const manipResult = await ImageManipulator.manipulateAsync(
                        asset.uri,
                        [{ resize: { width: 1024 } }],
                        { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
                    );
                    base64Data = manipResult.base64 || undefined;
                } catch (manipErr) {
                    console.warn('ImageManipulator failed, trying FileSystem fallback', manipErr);
                }

                // Fallback: read file directly as base64 via expo-file-system
                if (!base64Data) {
                    try {
                        const FileSystem = require('expo-file-system');
                        const fileResult = await FileSystem.readAsStringAsync(asset.uri, {
                            encoding: FileSystem.EncodingType.Base64,
                        });
                        base64Data = fileResult;
                    } catch (fsErr) {
                        console.error('FileSystem fallback also failed', fsErr);
                        throw new Error('Could not read image data. Please try a different image.');
                    }
                }

                // Convert base64 to arraybuffer for supabase upload
                if (!base64Data) {
                    throw new Error('No image data available to upload.');
                }

                let buffer: ArrayBuffer;
                try {
                    buffer = decode(base64Data);
                } catch (decodeErr: any) {
                    console.error('base64 decode failed', decodeErr);
                    throw new Error(`Base64 decode error: ${decodeErr.message || 'Unknown'}`);
                }

                const fileName = `${Date.now()}_${i}.jpg`;
                const filePath = `${locationId}/${fileName}`;

                const { error } = await supabase.storage
                    .from('mosque-images')
                    .upload(filePath, buffer, {
                        contentType: 'image/jpeg',
                        upsert: true
                    });

                if (error) throw error;
                successCount++;
            } catch (err: any) {
                const errMsg = err?.message || err?.error || JSON.stringify(err);
                console.error(`Image Upload Error (${i + 1}/${assets.length}):`, errMsg);
                lastError = errMsg;
                failCount++;
            }
        }

        setUploading(false);
        fetchImages();

        if (failCount === 0) {
            Alert.alert('✅ Success', `${successCount} image${successCount > 1 ? 's' : ''} uploaded successfully!`);
        } else if (successCount > 0) {
            Alert.alert('⚠️ Partial Upload', `${successCount} uploaded, ${failCount} failed.\n\nError: ${lastError}`);
        } else {
            Alert.alert('❌ Upload Failed', `Could not upload images.\n\nError: ${lastError}\n\nPlease ensure the mosque-images storage bucket exists and allows uploads.`);
        }
    };

    const pickSingleImage = async () => {
        const remaining = 7 - images.length;
        if (remaining <= 0) {
            Alert.alert('Limit Reached', 'You can only upload a maximum of 7 images per mosque.');
            return;
        }

        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            Alert.alert('Permission required', 'Please allow access to your photo library to upload images.');
            return;
        }

        const pickerResult = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: false,
            allowsEditing: true,
            quality: 0.8,
        });

        if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) return;
        await uploadAssets(pickerResult.assets.slice(0, 1));
    };

    const pickMultipleImages = async () => {
        const remaining = 7 - images.length;
        if (remaining <= 0) {
            Alert.alert('Limit Reached', 'You can only upload a maximum of 7 images per mosque.');
            return;
        }

        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            Alert.alert('Permission required', 'Please allow access to your photo library to upload images.');
            return;
        }

        const pickerResult = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            selectionLimit: remaining,
            quality: 0.8,
        });

        if (pickerResult.canceled || !pickerResult.assets || pickerResult.assets.length === 0) return;
        await uploadAssets(pickerResult.assets.slice(0, remaining));
    };

    const pickAndUploadImage = () => {
        const remaining = 7 - images.length;
        if (remaining <= 0) {
            Alert.alert('Limit Reached', 'You can only upload a maximum of 7 images per mosque.');
            return;
        }

        Alert.alert(
            '📷 Upload Photos',
            `You can add ${remaining} more image${remaining > 1 ? 's' : ''}.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: '📷 Pick One Image',
                    onPress: pickSingleImage,
                },
                ...(remaining > 1 ? [{
                    text: `📸 Select Multiple (up to ${remaining})`,
                    onPress: pickMultipleImages,
                }] : []),
            ]
        );
    };

    return (
        <View style={{ gap: 12 }}>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
                Add up to 7 photos of the mosque to display on the details page.
            </Text>

            {loading && <ActivityIndicator size="small" color={colors.primary} />}

            {!loading && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {images.map(img => {
                        const { data: urlData } = supabase.storage.from('mosque-images').getPublicUrl(`${locationId}/${img.name}`);

                        return (
                            <View key={img.name} style={{ width: 80, height: 80, borderRadius: 8, overflow: 'hidden' }}>
                                <Image source={{ uri: urlData?.publicUrl }} style={{ width: '100%', height: '100%' }} />
                                <TouchableOpacity
                                    style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 12, padding: 4 }}
                                    onPress={() => deleteImage(img.name)}
                                >
                                    <Text style={{ fontSize: 10, color: 'white' }}>✕</Text>
                                </TouchableOpacity>
                            </View>
                        );
                    })}

                    {images.length < 7 && (
                        <TouchableOpacity
                            onPress={pickAndUploadImage}
                            disabled={uploading}
                            style={{
                                width: 80, height: 80, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed',
                                borderColor: colors.primary, alignItems: 'center', justifyContent: 'center',
                                backgroundColor: colors.primarySurface, opacity: uploading ? 0.5 : 1
                            }}
                        >
                            {uploading ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={{ fontSize: 24, color: colors.primary }}>+</Text>}
                        </TouchableOpacity>
                    )}
                </View>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                    {images.length} / 7 uploaded
                </Text>
                {images.length >= 7 && (
                    <Text style={{ fontSize: 11, color: '#ef4444', fontWeight: '600' }}>Limit Reached</Text>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    loginHeader: { paddingTop: 56, paddingHorizontal: 16 },
    backBtn: { padding: 8 },
    loginCard: { marginHorizontal: 24, marginTop: 40, padding: 24, borderRadius: 20, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, alignItems: 'center' },
    loginIconCircle: { width: 60, height: 60, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
    loginTitle: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
    loginSubtitle: { fontSize: 12, marginBottom: 20 },
    input: { width: '100%', borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, marginBottom: 10 },
    passwordRow: { width: '100%', position: 'relative' },
    passwordInput: { paddingRight: 44 },
    eyeBtn: { position: 'absolute', right: 12, top: 12 },
    loginBtn: { width: '100%', backgroundColor: '#059669', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
    loginBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    adminHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16 },
    adminTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
    logoutBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8 },
    sectionCard: { borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
    sectionTitle: { fontSize: 15, fontWeight: '700' },
    sectionBody: { paddingHorizontal: 16, paddingBottom: 16 },
    fieldRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 12 },
    fieldLabel: { fontSize: 10, textTransform: 'uppercase', fontWeight: '500' },
    fieldValue: { fontSize: 14, marginTop: 2 },
    editFieldBtn: { padding: 6, borderRadius: 8, borderWidth: 1 },
    toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, backgroundColor: '#f9fafb', borderRadius: 12 },
    toggleLabel: { fontSize: 14, color: '#374151' },
    monthChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#f3f4f6', marginRight: 6 },
    monthChipActive: { backgroundColor: '#059669' },
    monthChipText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
    monthChipTextActive: { color: '#fff' },
    addPTBtn: { backgroundColor: '#059669', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginBottom: 12 },
    addPTBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    addPTForm: { padding: 12, borderRadius: 12, marginBottom: 12 },
    dateRangeChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e5e7eb', marginRight: 6 },
    dateRangeChipText: { fontSize: 13, fontWeight: '600', color: '#374151' },
    ptCard: { borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 10 },
    ptCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    ptCardTitle: { fontSize: 14, fontWeight: '700' },
    editBtn: { padding: 6, borderRadius: 8 },
    prayerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
    prayerName: { fontSize: 13, fontWeight: '700', color: '#374151' },
    timeLabel: { fontSize: 9, color: '#9ca3af', fontWeight: '500' },
    timeValue: { fontSize: 12, fontWeight: '700' },
    editorGroup: { backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 10 },
    editorGroupTitle: { fontSize: 12, fontWeight: '700', color: '#374151', marginBottom: 8 },
    timeInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 },
    saveBtn: { backgroundColor: '#059669', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
    saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#e5e7eb', borderRadius: 10, alignItems: 'center' },
    cancelBtnText: { color: '#374151', fontWeight: '600', fontSize: 13 },
    filterChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
    filterChipText: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
});
