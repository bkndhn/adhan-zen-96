import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';

const LAST_ONLINE_KEY = 'adhan_zen_last_online';

export const useOnlineStatus = () => {
    const [isOnline, setIsOnline] = useState(true);
    const [lastSyncedText, setLastSyncedText] = useState<string | null>(null);

    useEffect(() => {
        // Load last online time
        AsyncStorage.getItem(LAST_ONLINE_KEY).then((saved) => {
            if (saved) {
                const d = new Date(parseInt(saved));
                setLastSyncedText(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            }
        });

        // Check network state
        const checkNetwork = async () => {
            try {
                const state = await Network.getNetworkStateAsync();
                const online = !!(state.isConnected && state.isInternetReachable !== false);
                setIsOnline(online);
                if (online) {
                    const now = Date.now();
                    AsyncStorage.setItem(LAST_ONLINE_KEY, now.toString());
                    const d = new Date(now);
                    setLastSyncedText(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
                }
            } catch {
                // Assume online if check fails
            }
        };

        checkNetwork();
        const interval = setInterval(checkNetwork, 30000);
        return () => clearInterval(interval);
    }, []);

    return { isOnline, lastSyncedText };
};
