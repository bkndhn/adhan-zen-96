import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Alert, ActivityIndicator
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../theme/ThemeContext';

interface Props {
    onBack: () => void;
}

export const ProfileScreen = ({ onBack }: Props) => {
    const { user, isAuthenticated, signIn, signUp, signOut, syncToCloud, restoreFromCloud } = useAuth();
    const { colors, isDark } = useTheme();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSignUp, setIsSignUp] = useState(false);
    const [loading, setLoading] = useState(false);
    const [syncing, setSyncing] = useState(false);

    const handleAuth = async () => {
        if (!email.trim() || !password.trim()) {
            Alert.alert('Error', 'Please enter email and password');
            return;
        }
        setLoading(true);
        const result = isSignUp
            ? await signUp(email.trim(), password)
            : await signIn(email.trim(), password);
        setLoading(false);
        if (result.error) {
            Alert.alert('Error', result.error);
        } else if (isSignUp) {
            Alert.alert('✅ Account Created', 'You can now sign in with your credentials.');
            setIsSignUp(false);
        }
    };

    const handleSync = async () => {
        setSyncing(true);
        const success = await syncToCloud();
        setSyncing(false);
        Alert.alert(success ? '✅ Synced!' : '❌ Failed', success
            ? 'Your preferences and prayer data are saved to the cloud.'
            : 'Sync failed. Please try again.');
    };

    const handleRestore = async () => {
        Alert.alert(
            '⚠️ Restore Data',
            'This will overwrite your local settings with cloud data. Continue?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Restore', onPress: async () => {
                        setSyncing(true);
                        const success = await restoreFromCloud();
                        setSyncing(false);
                        Alert.alert(success ? '✅ Restored!' : '❌ Failed', success
                            ? 'Your data has been restored from the cloud. Restart the app for full effect.'
                            : 'No cloud data found or restore failed.');
                    }
                },
            ]
        );
    };

    const handleSignOut = async () => {
        Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: async () => { await signOut(); } },
        ]);
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: colors.background }]} showsVerticalScrollIndicator={false}>
            <View style={[styles.header, { backgroundColor: colors.headerBg }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={styles.backText}>← Back</Text>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.headerText }]}>
                    👤 {isAuthenticated ? 'Account' : 'Sign In'}
                </Text>
            </View>

            {isAuthenticated ? (
                <>
                    {/* Account Info */}
                    <View style={[styles.section, { backgroundColor: colors.surface }]}>
                        <View style={styles.avatarRow}>
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>{user?.email?.[0]?.toUpperCase() || '?'}</Text>
                            </View>
                            <View style={{ flex: 1, marginLeft: 14 }}>
                                <Text style={[styles.emailText, { color: colors.text }]} numberOfLines={1}>
                                    {user?.email}
                                </Text>
                                <Text style={[styles.memberSince, { color: colors.textMuted }]}>
                                    Member since {new Date(user?.created_at || '').toLocaleDateString()}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Cloud Sync */}
                    <View style={[styles.section, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>☁️ Cloud Sync</Text>
                        <Text style={[styles.syncDesc, { color: colors.textMuted }]}>
                            Sync your prayer tracker data, mosque preference, and app settings across devices.
                        </Text>
                        {syncing ? (
                            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 12 }} />
                        ) : (
                            <View style={styles.syncButtons}>
                                <TouchableOpacity style={[styles.syncBtn, { backgroundColor: '#059669' }]} onPress={handleSync}>
                                    <Text style={styles.syncBtnText}>⬆️ Sync to Cloud</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.syncBtn, { backgroundColor: '#3b82f6' }]} onPress={handleRestore}>
                                    <Text style={styles.syncBtnText}>⬇️ Restore from Cloud</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    {/* Sign Out */}
                    <View style={[styles.section, { backgroundColor: colors.surface }]}>
                        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
                            <Text style={styles.signOutText}>🚪 Sign Out</Text>
                        </TouchableOpacity>
                    </View>
                </>
            ) : (
                <>
                    {/* Sign In / Sign Up Form */}
                    <View style={[styles.section, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>
                            {isSignUp ? '📝 Create Account' : '🔐 Sign In'}
                        </Text>
                        <Text style={[styles.syncDesc, { color: colors.textMuted }]}>
                            Sign in to sync your prayer data across devices. It's optional — the app works fully without an account.
                        </Text>
                        <TextInput
                            style={[styles.input, { backgroundColor: isDark ? '#1e293b' : '#f9fafb', color: colors.text, borderColor: colors.border }]}
                            placeholder="Email"
                            placeholderTextColor={colors.textMuted}
                            value={email}
                            onChangeText={setEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                        <TextInput
                            style={[styles.input, { backgroundColor: isDark ? '#1e293b' : '#f9fafb', color: colors.text, borderColor: colors.border }]}
                            placeholder="Password"
                            placeholderTextColor={colors.textMuted}
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                        />
                        <TouchableOpacity
                            style={[styles.authBtn, loading && { opacity: 0.6 }]}
                            onPress={handleAuth}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <Text style={styles.authBtnText}>
                                    {isSignUp ? 'Create Account' : 'Sign In'}
                                </Text>
                            )}
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setIsSignUp(!isSignUp)} style={{ marginTop: 12 }}>
                            <Text style={[styles.toggleText, { color: colors.primary }]}>
                                {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </>
            )}

            <View style={{ height: 80 }} />
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 16 },
    headerTitle: { fontSize: 24, fontWeight: '800', letterSpacing: 0.3 },
    backBtn: { marginBottom: 8 },
    backText: { color: '#fff', fontSize: 15, fontWeight: '600' },

    section: { marginHorizontal: 16, marginTop: 14, borderRadius: 18, padding: 16, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },

    avatarRow: { flexDirection: 'row', alignItems: 'center' },
    avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#059669', justifyContent: 'center', alignItems: 'center' },
    avatarText: { fontSize: 24, fontWeight: '800', color: '#fff' },
    emailText: { fontSize: 16, fontWeight: '700' },
    memberSince: { fontSize: 12, marginTop: 2 },

    syncDesc: { fontSize: 13, marginBottom: 14, lineHeight: 18 },
    syncButtons: { gap: 10 },
    syncBtn: { paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
    syncBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

    signOutBtn: { backgroundColor: '#ef4444', paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
    signOutText: { color: '#fff', fontWeight: '700', fontSize: 15 },

    input: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 10 },
    authBtn: { backgroundColor: '#059669', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    authBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    toggleText: { textAlign: 'center', fontSize: 14, fontWeight: '600' },
});
