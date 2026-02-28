import React, { useState, useEffect, useMemo } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
    ActivityIndicator, Alert, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';
import { useLocations } from '../hooks/useLocations';
import { useCustomFilters, useLocationFilters, setLocationFilters } from '../hooks/useCustomFilters';
import { clearCacheForLocation, clearAllPrayerCache } from '../utils/prayerCache';
import { useTheme } from '../theme/ThemeContext';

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
        if (end >= 28) return `${start}-${monthEnd}`;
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
}

export const MosqueAdminPanel = ({ onBack }: MosqueAdminPanelProps) => {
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

    const { data: locations } = useLocations({ includePaused: true });
    const mosque = useMemo(() => locations?.find(l => l.id === locationId), [locations, locationId]);

    // Restore session
    useEffect(() => {
        AsyncStorage.getItem('mosqueAdminSession').then((saved) => {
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
            await AsyncStorage.setItem('mosqueAdminSession', JSON.stringify({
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
        await AsyncStorage.removeItem('mosqueAdminSession');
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
                        </View>
                    )}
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
                                                    <Text style={styles.timeLabel}>Adhan</Text>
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
                                                    <Text style={styles.timeLabel}>Adhan</Text>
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
                                                    <View><Text style={styles.timeLabel}>Magh R.Adhan</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.maghrib_ramadan_adhan)}</Text></View>
                                                )}
                                                {pt.maghrib_ramadan_iqamah && (
                                                    <View><Text style={styles.timeLabel}>Magh R.Iqamah</Text><Text style={[styles.timeValue, { color: '#7c3aed' }]}>{formatTime12h(pt.maghrib_ramadan_iqamah)}</Text></View>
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

    if (!editing) {
        return (
            <View style={[styles.fieldRow, { backgroundColor: colors.background }]}>
                <View>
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
                style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.primary }]}
                autoFocus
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
        { title: '🌅 Fajr', fields: [{ key: 'fajr_adhan', label: 'Adhan' }, { key: 'fajr_iqamah', label: 'Iqamah' }] },
        { title: '☀️ Zuhr', fields: [{ key: 'dhuhr_adhan', label: 'Adhan' }, { key: 'dhuhr_iqamah', label: 'Iqamah' }] },
        { title: '🌤️ Asr', fields: [{ key: 'asr_adhan', label: 'Adhan' }, { key: 'asr_iqamah', label: 'Iqamah' }] },
        { title: '🌇 Maghrib', fields: [{ key: 'maghrib_adhan', label: 'Adhan' }, { key: 'maghrib_iqamah', label: 'Iqamah' }] },
        { title: '🌙 Isha', fields: [{ key: 'isha_adhan', label: 'Adhan' }, { key: 'isha_iqamah', label: 'Iqamah' }] },
        { title: '🕌 Jummah', fields: [{ key: 'jummah_adhan', label: 'Adhan' }, { key: 'jummah_iqamah', label: 'Khutbah' }] },
        {
            title: '🌙 Ramadan', fields: [
                { key: 'sahar_end', label: 'Sahar End' },
                { key: 'ifthar_time', label: 'Iftar' },
                { key: 'tharaweeh', label: 'Tharaweeh' },
                { key: 'fajr_ramadan_iqamah', label: 'Fajr R.Iqamah' },
                { key: 'maghrib_ramadan_adhan', label: 'Magh R.Adhan' },
                { key: 'maghrib_ramadan_iqamah', label: 'Magh R.Iqamah' },
                { key: 'isha_ramadan_iqamah', label: 'Isha R.Iqamah' },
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
                <View key={group.title} style={[styles.editorGroup, group.title.includes('Ramadan') && { backgroundColor: '#faf5ff', borderColor: '#e9d5ff' }]}>
                    <Text style={[styles.editorGroupTitle, group.title.includes('Ramadan') && { color: '#7c3aed' }]}>{group.title}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {group.fields.map(f => (
                            <View key={f.key} style={{ width: '47%' }}>
                                <Text style={{ fontSize: 10, color: '#6b7280', marginBottom: 2 }}>{f.label}</Text>
                                <TextInput
                                    style={styles.timeInput}
                                    value={values[f.key]}
                                    onChangeText={v => setValues(prev => ({ ...prev, [f.key]: v }))}
                                    placeholder="HH:MM"
                                    placeholderTextColor="#9ca3af"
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

const styles = StyleSheet.create({
    container: { flex: 1 },
    loginHeader: { paddingTop: 56, paddingHorizontal: 16 },
    backBtn: { padding: 8 },
    loginCard: { marginHorizontal: 24, marginTop: 40, padding: 24, borderRadius: 20, backgroundColor: '#fff', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, alignItems: 'center' },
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
    timeInput: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, backgroundColor: '#fff', color: '#1f2937' },
    saveBtn: { backgroundColor: '#059669', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
    saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#e5e7eb', borderRadius: 10, alignItems: 'center' },
    cancelBtnText: { color: '#374151', fontWeight: '600', fontSize: 13 },
    filterChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
    filterChipText: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
});
