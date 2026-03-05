import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';
import type { Session, User } from '@supabase/supabase-js';

interface AuthContextType {
    user: User | null;
    session: Session | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    signIn: (email: string, password: string) => Promise<{ error?: string }>;
    signUp: (email: string, password: string) => Promise<{ error?: string }>;
    signOut: () => Promise<void>;
    syncToCloud: () => Promise<boolean>;
    restoreFromCloud: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    session: null,
    isAuthenticated: false,
    isLoading: true,
    signIn: async () => ({}),
    signUp: async () => ({}),
    signOut: async () => { },
    syncToCloud: async () => false,
    restoreFromCloud: async () => false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        // Check existing session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setUser(session?.user ?? null);
            setIsLoading(false);
        });

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
        });

        return () => subscription.unsubscribe();
    }, []);

    const signIn = useCallback(async (email: string, password: string) => {
        try {
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) return { error: error.message };
            return {};
        } catch (err: any) {
            return { error: err.message || 'Sign in failed' };
        }
    }, []);

    const signUp = useCallback(async (email: string, password: string) => {
        try {
            const { error } = await supabase.auth.signUp({ email, password });
            if (error) return { error: error.message };
            return {};
        } catch (err: any) {
            return { error: err.message || 'Sign up failed' };
        }
    }, []);

    const signOut = useCallback(async () => {
        await supabase.auth.signOut();
    }, []);

    const syncToCloud = useCallback(async (): Promise<boolean> => {
        if (!user) return false;
        try {
            const [
                locationId, theme, language,
                dndEnabled, dndBefore, dndAfter, dndPrayers,
                trackerData,
            ] = await Promise.all([
                AsyncStorage.getItem('selectedLocationId'),
                AsyncStorage.getItem('app_theme'),
                AsyncStorage.getItem('app_language'),
                AsyncStorage.getItem('dndEnabled'),
                AsyncStorage.getItem('dndBefore'),
                AsyncStorage.getItem('dndAfter'),
                AsyncStorage.getItem('dndPrayers'),
                AsyncStorage.getItem('prayer_tracker_data'),
            ]);

            const dndSettings = {
                enabled: dndEnabled === 'true',
                before: parseInt(dndBefore || '5'),
                after: parseInt(dndAfter || '10'),
                prayers: dndPrayers ? JSON.parse(dndPrayers) : {},
            };

            await supabase.from('user_preferences').upsert({
                user_id: user.id,
                preferred_location_id: locationId || null,
                theme: theme || 'light',
                language: language || 'en',
                dnd_settings: dndSettings,
                prayer_tracker: trackerData ? JSON.parse(trackerData) : {},
                updated_at: new Date().toISOString(),
            }, { onConflict: 'user_id' });

            return true;
        } catch (err) {
            console.warn('⚠️ Cloud sync failed:', err);
            return false;
        }
    }, [user]);

    const restoreFromCloud = useCallback(async (): Promise<boolean> => {
        if (!user) return false;
        try {
            const { data, error } = await supabase
                .from('user_preferences')
                .select('*')
                .eq('user_id', user.id)
                .single();

            if (error || !data) return false;

            // Restore to AsyncStorage
            if (data.preferred_location_id) {
                await AsyncStorage.setItem('selectedLocationId', data.preferred_location_id);
            }
            if (data.theme) await AsyncStorage.setItem('app_theme', data.theme);
            if (data.language) await AsyncStorage.setItem('app_language', data.language);

            if (data.dnd_settings && typeof data.dnd_settings === 'object') {
                const dnd = data.dnd_settings as any;
                if (dnd.enabled !== undefined) await AsyncStorage.setItem('dndEnabled', String(dnd.enabled));
                if (dnd.before !== undefined) await AsyncStorage.setItem('dndBefore', String(dnd.before));
                if (dnd.after !== undefined) await AsyncStorage.setItem('dndAfter', String(dnd.after));
                if (dnd.prayers) await AsyncStorage.setItem('dndPrayers', JSON.stringify(dnd.prayers));
            }

            if (data.prayer_tracker && typeof data.prayer_tracker === 'object') {
                await AsyncStorage.setItem('prayer_tracker_data', JSON.stringify(data.prayer_tracker));
            }

            return true;
        } catch (err) {
            console.warn('⚠️ Cloud restore failed:', err);
            return false;
        }
    }, [user]);

    return (
        <AuthContext.Provider value={{
            user,
            session,
            isAuthenticated: !!user,
            isLoading,
            signIn,
            signUp,
            signOut,
            syncToCloud,
            restoreFromCloud,
        }}>
            {children}
        </AuthContext.Provider>
    );
};
