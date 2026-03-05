import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
    ActivityIndicator, Alert, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { supabase } from '../integrations/supabase/client';
import { useLocations } from '../hooks/useLocations';
import { useAllCustomFilters, manageFilter, type CustomFilter } from '../hooks/useCustomFilters';
import { useTheme } from '../theme/ThemeContext';
import { useAppSettings, updateAppSetting } from '../hooks/useAppSettings';

const SUPABASE_URL = "https://lhufqnokmdqkvzcxqwkl.supabase.co";

const EMOJI_OPTIONS = ['🏷️', '🍽️', '👩', '🅿️', '❄️', '♿', '🕌', '📖', '🎓', '🏥', '🚿', '🛏️', '📡', '🔊', '💡', '🏗️', '🌳', '🚰', '🧹', '🛡️'];

const COLOR_OPTIONS = [
    { name: 'emerald', hex: '#059669' },
    { name: 'purple', hex: '#7c3aed' },
    { name: 'amber', hex: '#d97706' },
    { name: 'cyan', hex: '#0891b2' },
    { name: 'blue', hex: '#3b82f6' },
    { name: 'rose', hex: '#e11d48' },
    { name: 'orange', hex: '#ea580c' },
    { name: 'teal', hex: '#0d9488' },
    { name: 'indigo', hex: '#4f46e5' },
    { name: 'pink', hex: '#db2777' },
];

interface SuperAdminPanelProps {
    onBack: () => void;
}

export const SuperAdminPanel = ({ onBack }: SuperAdminPanelProps) => {
    const { colors } = useTheme();
    const [superPassword, setSuperPassword] = useState('');
    const [showSuperPassword, setShowSuperPassword] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<'mosques' | 'filters' | 'settings'>('mosques');
    const [search, setSearch] = useState('');

    // Mosque management
    const { data: locations, refetch: refetchLocations } = useLocations({ includePaused: true });
    const [settingCredentials, setSettingCredentials] = useState<string | null>(null);
    const [newUsername, setNewUsername] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
    const [deleteTyped, setDeleteTyped] = useState('');

    // New mosque
    const [addingMosque, setAddingMosque] = useState(false);
    const [newMosqueName, setNewMosqueName] = useState('');
    const [newMosqueDistrict, setNewMosqueDistrict] = useState('');
    const [newMosqueLat, setNewMosqueLat] = useState('');
    const [newMosqueLon, setNewMosqueLon] = useState('');

    // Filters
    const { data: allFilters, refetch: refetchFilters } = useAllCustomFilters(isAuthenticated ? superPassword : null);
    const [addingFilter, setAddingFilter] = useState(false);
    const [newFilterName, setNewFilterName] = useState('');
    const [newFilterIcon, setNewFilterIcon] = useState('🏷️');
    const [newFilterColor, setNewFilterColor] = useState('emerald');

    const [editingFilterId, setEditingFilterId] = useState<string | null>(null);
    const [editFilterName, setEditFilterName] = useState('');
    const [editFilterIcon, setEditFilterIcon] = useState('🏷️');
    const [editFilterColor, setEditFilterColor] = useState('emerald');

    // App Settings (Hijri + Ramadan)
    const { hijriAdjustment, isRamadan, isLoading: settingsLoading, refetch: refetchSettings } = useAppSettings();
    const [localHijriAdj, setLocalHijriAdj] = useState<number>(-1);
    const [localIsRamadan, setLocalIsRamadan] = useState(false);
    const [settingsSaving, setSettingsSaving] = useState(false);

    useEffect(() => {
        setLocalHijriAdj(hijriAdjustment);
        setLocalIsRamadan(isRamadan);
    }, [hijriAdjustment, isRamadan]);

    const handleSuperLogin = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'super_verify', super_password: superPassword }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            setIsAuthenticated(true);
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Invalid super admin password');
        } finally {
            setLoading(false);
        }
    };

    const handleSetCredentials = async (locationId: string) => {
        if (!newUsername.trim()) {
            Alert.alert('Missing Field', 'Please enter a username.');
            return;
        }
        if (!newPassword.trim()) {
            Alert.alert('Missing Field', 'Please enter a password.');
            return;
        }
        if (newPassword.trim().length < 4) {
            Alert.alert('Weak Password', 'Password must be at least 4 characters.');
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'super_set_credentials',
                    super_password: superPassword,
                    data: { location_id: locationId, username: newUsername, password: newPassword },
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            Alert.alert('Success', 'Credentials set!');
            setSettingCredentials(null);
            setNewUsername('');
            setNewPassword('');
            refetchLocations();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteCredentials = async (locationId: string) => {
        Alert.alert('Confirm', 'Remove admin credentials?', [
            { text: 'Cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: 'super_delete_credentials',
                                super_password: superPassword,
                                data: { location_id: locationId },
                            }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error);
                        Alert.alert('Success', 'Credentials removed');
                        refetchLocations();
                    } catch (err: any) {
                        Alert.alert('Error', err.message);
                    }
                }
            },
        ]);
    };



    const toggleAdminPause = (location: any) => {
        const action = location.is_paused ? 'Resume' : 'Pause';
        Alert.alert(`${action} Mosque`, `Are you sure you want to ${action.toLowerCase()} "${location.mosque_name}"?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: action, style: location.is_paused ? 'default' : 'destructive',
                onPress: async () => {
                    setLoading(true);
                    try {
                        const edgeAction = location.is_paused ? 'super_resume_mosque' : 'super_pause_mosque';
                        const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                action: edgeAction,
                                super_password: superPassword,
                                location_id: location.id,
                                data: { is_paused: !location.is_paused }
                            }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error);
                        Alert.alert('Success', `Mosque ${action.toLowerCase()}d!`);
                        refetchLocations();
                    } catch (err: any) {
                        Alert.alert('Error', err.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const handleDeleteMosque = async (location: any) => {
        if (deleteTyped !== location.mosque_name) {
            Alert.alert('Error', 'Type the mosque name exactly to confirm');
            return;
        }
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'super_delete_mosque', super_password: superPassword, location_id: location.id }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            Alert.alert('Success', 'Mosque deleted');
            setDeleteConfirmId(null);
            setDeleteTyped('');
            refetchLocations();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    const handleAddMosque = async () => {
        if (!newMosqueName || !newMosqueDistrict || !newMosqueLat || !newMosqueLon) {
            Alert.alert('Error', 'Please fill all fields');
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'super_add_mosque',
                    super_password: superPassword,
                    data: {
                        mosque_name: newMosqueName,
                        district: newMosqueDistrict,
                        latitude: parseFloat(newMosqueLat),
                        longitude: parseFloat(newMosqueLon),
                    }
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);

            Alert.alert('Success', 'Mosque added!');
            setAddingMosque(false);
            setNewMosqueName('');
            setNewMosqueDistrict('');
            setNewMosqueLat('');
            setNewMosqueLon('');
            refetchLocations();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleAddFilter = async () => {
        if (!newFilterName) { Alert.alert('Error', 'Filter name is required'); return; }
        try {
            await manageFilter(superPassword, 'create', undefined, {
                name: newFilterName,
                icon: newFilterIcon,
                color: newFilterColor,
                is_active: true,
            });
            Alert.alert('Success', 'Filter added!');
            setAddingFilter(false);
            setNewFilterName('');
            refetchFilters();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    const startEditingFilter = (filter: CustomFilter) => {
        setEditingFilterId(filter.id);
        setEditFilterName(filter.name);
        setEditFilterIcon(filter.icon || '🏷️');
        setEditFilterColor(filter.color || 'emerald');
    };

    const handleSaveEditFilter = async () => {
        if (!editFilterName) { Alert.alert('Error', 'Filter name is required'); return; }
        if (!editingFilterId) return;
        try {
            await manageFilter(superPassword, 'update', editingFilterId, {
                name: editFilterName,
                icon: editFilterIcon,
                color: editFilterColor,
            });
            Alert.alert('Success', 'Filter updated!');
            setEditingFilterId(null);
            refetchFilters();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    const handleToggleFilter = async (filter: CustomFilter) => {
        try {
            await manageFilter(superPassword, 'update', filter.id, { is_active: !filter.is_active });
            refetchFilters();
        } catch (err: any) {
            Alert.alert('Error', err.message);
        }
    };

    const handleDeleteFilter = async (filter: CustomFilter) => {
        Alert.alert('Delete Filter', `Delete "${filter.name}"?`, [
            { text: 'Cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                        await manageFilter(superPassword, 'delete', filter.id);
                        refetchFilters();
                    } catch (err: any) {
                        Alert.alert('Error', err.message);
                    }
                }
            },
        ]);
    };

    const filteredLocations = (locations || []).filter(l => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return l.mosque_name.toLowerCase().includes(q) || l.district.toLowerCase().includes(q);
    });

    const handleUpdateHijriAdj = async (val: number) => {
        setLocalHijriAdj(val);
        setSettingsSaving(true);
        try {
            await updateAppSetting(superPassword, 'hijri_adjustment', val.toString());
            refetchSettings();
        } catch (err: any) {
            Alert.alert('Error', err.message);
            setLocalHijriAdj(hijriAdjustment); // revert
        } finally {
            setSettingsSaving(false);
        }
    };

    const handleToggleRamadan = async (val: boolean) => {
        setLocalIsRamadan(val);
        setSettingsSaving(true);
        try {
            await updateAppSetting(superPassword, 'is_ramadan', val.toString());
            refetchSettings();
            Alert.alert('✅ Updated', `Ramadan mode ${val ? 'enabled' : 'disabled'} for all users.`);
        } catch (err: any) {
            Alert.alert('Error', err.message);
            setLocalIsRamadan(isRamadan); // revert
        } finally {
            setSettingsSaving(false);
        }
    };

    // LOGIN
    if (!isAuthenticated) {
        return (
            <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={styles.loginHeader}>
                    <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                        <Text style={{ fontSize: 20 }}>←</Text>
                    </TouchableOpacity>
                </View>
                <View style={[styles.loginCard, { backgroundColor: colors.cardBg }]}>
                    <Text style={{ fontSize: 40, marginBottom: 12 }}>🛡️</Text>
                    <Text style={[styles.loginTitle, { color: colors.text }]}>Super Admin</Text>
                    <Text style={[styles.loginSubtitle, { color: colors.textMuted }]}>Manage all mosques and filters</Text>
                    <TextInput
                        style={[styles.input, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder }]}
                        placeholder="Super Admin Password"
                        placeholderTextColor={colors.inputPlaceholder}
                        value={superPassword}
                        onChangeText={setSuperPassword}
                        secureTextEntry={!showSuperPassword}
                    />
                    <TouchableOpacity
                        style={{ position: 'absolute', right: 50, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 14 }}
                        onPress={() => setShowSuperPassword(!showSuperPassword)}
                    >
                        <Text style={{ fontSize: 18 }}>{showSuperPassword ? '🙈' : '👁️'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.loginBtn} onPress={handleSuperLogin}>
                        <Text style={styles.loginBtnText}>Login</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        );
    }

    // ADMIN DASHBOARD
    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.adminHeader, { backgroundColor: colors.headerBg }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={{ fontSize: 18, color: '#fff' }}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.adminTitle, { color: colors.headerText }]}>🛡️ Super Admin</Text>
                <View style={{ width: 36 }} />
            </View>

            {/* Tabs */}
            <View style={styles.tabRow}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'mosques' && styles.tabActive]}
                    onPress={() => setActiveTab('mosques')}
                >
                    <Text style={[styles.tabText, activeTab === 'mosques' && styles.tabTextActive]}>🕌 Mosques</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'filters' && styles.tabActive]}
                    onPress={() => setActiveTab('filters')}
                >
                    <Text style={[styles.tabText, activeTab === 'filters' && styles.tabTextActive]}>🏷️ Filters</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'settings' && styles.tabActive]}
                    onPress={() => setActiveTab('settings')}
                >
                    <Text style={[styles.tabText, activeTab === 'settings' && styles.tabTextActive]}>⚙️ Settings</Text>
                </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
                {activeTab === 'mosques' && (
                    <>
                        {/* Search */}
                        <TextInput
                            style={[styles.searchInput, { backgroundColor: colors.inputBg, color: colors.inputText, borderColor: colors.inputBorder }]}
                            placeholder="Search mosques..."
                            placeholderTextColor={colors.inputPlaceholder}
                            value={search}
                            onChangeText={setSearch}
                        />

                        {/* Add Mosque */}
                        <TouchableOpacity style={styles.addBtn} onPress={() => setAddingMosque(!addingMosque)}>
                            <Text style={styles.addBtnText}>{addingMosque ? '✕ Cancel' : '＋ Add Mosque'}</Text>
                        </TouchableOpacity>

                        {addingMosque && (
                            <View style={[styles.formCard, { backgroundColor: colors.primarySurface }]}>
                                <TextInput style={styles.formInput} placeholder="Mosque Name" placeholderTextColor="#9ca3af" value={newMosqueName} onChangeText={setNewMosqueName} />
                                <TextInput style={styles.formInput} placeholder="District" placeholderTextColor="#9ca3af" value={newMosqueDistrict} onChangeText={setNewMosqueDistrict} />
                                <View style={{ flexDirection: 'row', gap: 8 }}>
                                    <TextInput style={[styles.formInput, { flex: 1 }]} placeholder="Latitude" placeholderTextColor="#9ca3af" value={newMosqueLat} onChangeText={setNewMosqueLat} keyboardType="numeric" />
                                    <TextInput style={[styles.formInput, { flex: 1 }]} placeholder="Longitude" placeholderTextColor="#9ca3af" value={newMosqueLon} onChangeText={setNewMosqueLon} keyboardType="numeric" />
                                </View>
                                <TouchableOpacity style={styles.saveBtn} onPress={handleAddMosque} disabled={loading}>
                                    <Text style={styles.saveBtnText}>{loading ? 'Adding...' : '💾 Add Mosque'}</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {/* Mosque List */}
                        <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 8 }}>
                            {filteredLocations.length} mosques
                        </Text>

                        {filteredLocations.map(loc => (
                            <View key={loc.id} style={[styles.mosqueCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                                <View style={styles.mosqueCardHeader}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.mosqueName, { color: colors.text }]} numberOfLines={1}>{loc.mosque_name}</Text>
                                        <Text style={{ fontSize: 12, color: colors.textMuted }}>{loc.district}</Text>
                                    </View>
                                    {loc.is_paused && (
                                        <View style={styles.pausedBadge}>
                                            <Text style={styles.pausedBadgeText}>⏸ PAUSED</Text>
                                        </View>
                                    )}
                                </View>

                                <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 8 }}>
                                    Admin: {loc.admin_username || '(No credentials)'}
                                </Text>

                                {/* Actions */}
                                <View style={styles.actionsRow}>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, { backgroundColor: loc.is_paused ? '#d1fae5' : '#fef3c7' }]}
                                        onPress={() => toggleAdminPause(loc)}
                                    >
                                        <Text style={{ fontSize: 11, fontWeight: '600' }}>{loc.is_paused ? '▶ Resume' : '⏸ Pause'}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, { backgroundColor: '#e0e7ff' }]}
                                        onPress={() => {
                                            setSettingCredentials(settingCredentials === loc.id ? null : loc.id);
                                            setNewUsername(loc.admin_username || '');
                                            setNewPassword('');
                                        }}
                                    >
                                        <Text style={{ fontSize: 11, fontWeight: '600' }}>🔑 Credentials</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, { backgroundColor: '#fee2e2' }]}
                                        onPress={() => {
                                            setDeleteConfirmId(deleteConfirmId === loc.id ? null : loc.id);
                                            setDeleteTyped('');
                                        }}
                                    >
                                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#dc2626' }}>🗑️ Delete</Text>
                                    </TouchableOpacity>
                                </View>

                                {/* Set Credentials Form */}
                                {settingCredentials === loc.id && (
                                    <View style={[styles.formCard, { backgroundColor: '#eff6ff', marginTop: 8 }]}>
                                        <TextInput style={styles.formInput} placeholder="Username" placeholderTextColor="#9ca3af" value={newUsername} onChangeText={setNewUsername} autoCapitalize="none" />
                                        <View style={{ position: 'relative' }}>
                                            <TextInput style={styles.formInput} placeholder="Password" placeholderTextColor="#9ca3af" value={newPassword} onChangeText={setNewPassword} secureTextEntry={!showNewPassword} />
                                            <TouchableOpacity
                                                style={{ position: 'absolute', right: 12, top: 10 }}
                                                onPress={() => setShowNewPassword(!showNewPassword)}
                                            >
                                                <Text style={{ fontSize: 16 }}>{showNewPassword ? '🙈' : '👁️'}</Text>
                                            </TouchableOpacity>
                                        </View>
                                        <View style={{ flexDirection: 'row', gap: 8 }}>
                                            <TouchableOpacity style={[styles.saveBtn, { flex: 1 }]} onPress={() => handleSetCredentials(loc.id)}>
                                                <Text style={styles.saveBtnText}>💾 Save</Text>
                                            </TouchableOpacity>
                                            {loc.admin_username && (
                                                <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: '#fee2e2' }]} onPress={() => handleDeleteCredentials(loc.id)}>
                                                    <Text style={[styles.cancelBtnText, { color: '#dc2626' }]}>Remove</Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    </View>
                                )}

                                {/* Delete Confirm */}
                                {deleteConfirmId === loc.id && (
                                    <View style={[styles.formCard, { backgroundColor: '#fef2f2', marginTop: 8 }]}>
                                        <Text style={{ fontSize: 12, color: '#dc2626', fontWeight: '600', marginBottom: 6 }}>
                                            Type "{loc.mosque_name}" to confirm deletion:
                                        </Text>
                                        <TextInput
                                            style={[styles.formInput, { borderColor: '#fca5a5' }]}
                                            placeholder={loc.mosque_name}
                                            placeholderTextColor="#fca5a5"
                                            value={deleteTyped}
                                            onChangeText={setDeleteTyped}
                                        />
                                        <TouchableOpacity
                                            style={[styles.saveBtn, { backgroundColor: '#dc2626', opacity: deleteTyped === loc.mosque_name ? 1 : 0.4 }]}
                                            onPress={() => handleDeleteMosque(loc)}
                                            disabled={deleteTyped !== loc.mosque_name}
                                        >
                                            <Text style={styles.saveBtnText}>🗑️ Permanently Delete</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        ))}
                    </>
                )}

                {activeTab === 'filters' && (
                    <>
                        <TouchableOpacity style={styles.addBtn} onPress={() => setAddingFilter(!addingFilter)}>
                            <Text style={styles.addBtnText}>{addingFilter ? '✕ Cancel' : '＋ Add Filter'}</Text>
                        </TouchableOpacity>

                        {addingFilter && (
                            <View style={[styles.formCard, { backgroundColor: colors.primarySurface }]}>
                                <TextInput style={styles.formInput} placeholder="Filter Name" placeholderTextColor="#9ca3af" value={newFilterName} onChangeText={setNewFilterName} />
                                <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>Icon:</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                                    {EMOJI_OPTIONS.map(e => (
                                        <TouchableOpacity
                                            key={e}
                                            onPress={() => setNewFilterIcon(e)}
                                            style={[styles.emojiOption, newFilterIcon === e && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                                        >
                                            <Text style={{ fontSize: 18 }}>{e}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                                <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>Color:</Text>
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                                    {COLOR_OPTIONS.map(c => (
                                        <TouchableOpacity
                                            key={c.name}
                                            onPress={() => setNewFilterColor(c.name)}
                                            style={[styles.colorOption, { backgroundColor: c.hex }, newFilterColor === c.name && { borderWidth: 3, borderColor: '#fff' }]}
                                        />
                                    ))}
                                </View>
                                <TouchableOpacity style={styles.saveBtn} onPress={handleAddFilter}>
                                    <Text style={styles.saveBtnText}>💾 Add Filter</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {(allFilters || []).map((filter: CustomFilter) => (
                            <View key={filter.id} style={[styles.filterCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                                {editingFilterId === filter.id ? (
                                    <View style={{ width: '100%' }}>
                                        <TextInput style={[styles.formInput, { marginBottom: 8 }]} placeholder="Filter Name" placeholderTextColor="#9ca3af" value={editFilterName} onChangeText={setEditFilterName} />
                                        <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>Icon:</Text>
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                                            {EMOJI_OPTIONS.map(e => (
                                                <TouchableOpacity
                                                    key={e}
                                                    onPress={() => setEditFilterIcon(e)}
                                                    style={[styles.emojiOption, editFilterIcon === e && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                                                >
                                                    <Text style={{ fontSize: 18 }}>{e}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </ScrollView>
                                        <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>Color:</Text>
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                                            {COLOR_OPTIONS.map(c => (
                                                <TouchableOpacity
                                                    key={c.name}
                                                    onPress={() => setEditFilterColor(c.name)}
                                                    style={[styles.colorOption, { backgroundColor: c.hex }, editFilterColor === c.name && { borderWidth: 3, borderColor: '#374151' }]}
                                                />
                                            ))}
                                        </View>
                                        <View style={{ flexDirection: 'row', gap: 8 }}>
                                            <TouchableOpacity style={[styles.saveBtn, { flex: 1 }]} onPress={handleSaveEditFilter}>
                                                <Text style={styles.saveBtnText}>💾 Update</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={[styles.cancelBtn, { flex: 1, backgroundColor: '#f3f4f6' }]} onPress={() => setEditingFilterId(null)}>
                                                <Text style={[styles.cancelBtnText, { color: '#374151', textAlign: 'center', fontWeight: '600' }]}>Cancel</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ) : (
                                    <>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                                            <Text style={{ fontSize: 20 }}>{filter.icon}</Text>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.filterName, { color: colors.text }]} numberOfLines={1}>{filter.name}</Text>
                                                <Text style={{ fontSize: 10, color: colors.textMuted }}>{filter.color}</Text>
                                            </View>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            <Switch
                                                value={filter.is_active}
                                                onValueChange={() => handleToggleFilter(filter)}
                                                trackColor={{ false: '#d1d5db', true: '#34d399' }}
                                                thumbColor={filter.is_active ? '#059669' : '#f4f4f5'}
                                            />
                                            <TouchableOpacity onPress={() => startEditingFilter(filter)} style={{ padding: 4 }}>
                                                <Text style={{ color: '#3b82f6' }}>✏️</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => handleDeleteFilter(filter)} style={{ padding: 4 }}>
                                                <Text style={{ color: '#dc2626' }}>🗑️</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </>
                                )}
                            </View>
                        ))}
                    </>
                )}

                {activeTab === 'settings' && (
                    <>
                        {/* Hijri Calendar Adjustment */}
                        <View style={[styles.mosqueCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                                <Text style={{ fontSize: 20 }}>📅</Text>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.mosqueName, { color: colors.text }]}>Hijri Calendar Adjustment</Text>
                                    <Text style={{ fontSize: 12, color: colors.textMuted }}>Adjust moon sighting for all users</Text>
                                </View>
                            </View>
                            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20, marginTop: 4 }}>
                                <TouchableOpacity
                                    style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#d1fae5', justifyContent: 'center', alignItems: 'center' }}
                                    onPress={() => handleUpdateHijriAdj(localHijriAdj - 1)}
                                    disabled={settingsSaving}
                                >
                                    <Text style={{ fontSize: 24, fontWeight: '700', color: '#059669' }}>−</Text>
                                </TouchableOpacity>
                                <Text style={{ fontSize: 32, fontWeight: '800', color: colors.text, minWidth: 50, textAlign: 'center' }}>
                                    {localHijriAdj}
                                </Text>
                                <TouchableOpacity
                                    style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#d1fae5', justifyContent: 'center', alignItems: 'center' }}
                                    onPress={() => handleUpdateHijriAdj(localHijriAdj + 1)}
                                    disabled={settingsSaving}
                                >
                                    <Text style={{ fontSize: 24, fontWeight: '700', color: '#059669' }}>+</Text>
                                </TouchableOpacity>
                            </View>
                            {settingsSaving && (
                                <Text style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: colors.textMuted }}>Saving...</Text>
                            )}
                        </View>

                        {/* Ramadan Mode */}
                        <View style={[styles.mosqueCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                <Text style={{ fontSize: 20 }}>🌙</Text>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.mosqueName, { color: colors.text }]}>Ramadan Mode</Text>
                                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                                        {localIsRamadan ? '✅ Active for all users' : 'Inactive — regular prayer times shown'}
                                    </Text>
                                </View>
                            </View>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8 }}>
                                <Text style={{ fontSize: 14, fontWeight: '500', color: colors.text }}>Enable Ramadan Mode</Text>
                                <Switch
                                    value={localIsRamadan}
                                    onValueChange={handleToggleRamadan}
                                    trackColor={{ false: '#d1d5db', true: '#a7f3d0' }}
                                    thumbColor={localIsRamadan ? '#059669' : '#9ca3af'}
                                    disabled={settingsSaving}
                                />
                            </View>
                            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                                ⚠️ This setting affects ALL users of the app. Enable during Ramadan to show Sahar, Iftar, and Tharaweeh timings.
                            </Text>
                        </View>

                        {settingsLoading && (
                            <ActivityIndicator size="small" color="#059669" style={{ marginTop: 20 }} />
                        )}
                    </>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    loginHeader: { paddingTop: 56, paddingHorizontal: 16 },
    backBtn: { padding: 8 },
    loginCard: { marginHorizontal: 24, marginTop: 40, padding: 24, borderRadius: 20, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, alignItems: 'center' },
    loginTitle: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
    loginSubtitle: { fontSize: 12, marginBottom: 20 },
    input: { width: '100%', borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, marginBottom: 10 },
    loginBtn: { width: '100%', backgroundColor: '#7c3aed', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
    loginBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    adminHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16 },
    adminTitle: { fontSize: 18, fontWeight: '700' },
    tabRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 4 },
    tab: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: '#f3f4f6', alignItems: 'center' },
    tabActive: { backgroundColor: '#059669' },
    tabText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
    tabTextActive: { color: '#fff' },
    searchInput: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, marginBottom: 12 },
    addBtn: { backgroundColor: '#059669', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginBottom: 12 },
    addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    formCard: { padding: 12, borderRadius: 14, marginBottom: 12, gap: 8 },
    formInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
    mosqueCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
    mosqueCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
    mosqueName: { fontSize: 16, fontWeight: '700' },
    pausedBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
    pausedBadgeText: { fontSize: 10, fontWeight: '700', color: '#92400e' },
    actionsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    actionBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
    saveBtn: { backgroundColor: '#059669', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
    saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    cancelBtn: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#e5e7eb', borderRadius: 10, alignItems: 'center' },
    cancelBtnText: { color: '#374151', fontWeight: '600', fontSize: 13 },
    filterCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 8 },
    filterName: { fontSize: 15, fontWeight: '600' },
    emojiOption: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: '#d1d5db', justifyContent: 'center', alignItems: 'center', marginRight: 6 },
    colorOption: { width: 30, height: 30, borderRadius: 8 },
});
