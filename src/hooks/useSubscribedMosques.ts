import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUBSCRIBED_KEY = 'subscribed_mosques';

export interface SubscribedMosque {
    id: string;
    name: string;
}

export function useSubscribedMosques() {
    const [subscribed, setSubscribed] = useState<SubscribedMosque[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSubscribed();
    }, []);

    const loadSubscribed = async () => {
        try {
            const stored = await AsyncStorage.getItem(SUBSCRIBED_KEY);
            if (stored) setSubscribed(JSON.parse(stored));
        } catch (err) {
            console.error('Failed to load subscribed mosques:', err);
        }
        setLoading(false);
    };

    const saveSubscribed = async (list: SubscribedMosque[]) => {
        setSubscribed(list);
        await AsyncStorage.setItem(SUBSCRIBED_KEY, JSON.stringify(list));
    };

    const subscribe = useCallback(async (id: string, name: string) => {
        const exists = subscribed.some(m => m.id === id);
        if (!exists) {
            await saveSubscribed([...subscribed, { id, name }]);
        }
    }, [subscribed]);

    const unsubscribe = useCallback(async (id: string) => {
        await saveSubscribed(subscribed.filter(m => m.id !== id));
    }, [subscribed]);

    const isSubscribed = useCallback((id: string): boolean => {
        return subscribed.some(m => m.id === id);
    }, [subscribed]);

    const toggleSubscription = useCallback(async (id: string, name: string) => {
        if (isSubscribed(id)) {
            await unsubscribe(id);
        } else {
            await subscribe(id, name);
        }
    }, [isSubscribed, subscribe, unsubscribe]);

    return {
        subscribed,
        loading,
        subscribe,
        unsubscribe,
        isSubscribed,
        toggleSubscription,
    };
}
