import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SUPABASE_URL = "https://lhufqnokmdqkvzcxqwkl.supabase.co";

export interface CustomFilter {
    id: string;
    name: string;
    icon: string;
    color: string;
    is_active: boolean;
    display_order: number;
    created_at: string;
}

// Fetch all active custom filters (for public use: NearbyScreen, AdminPanel)
export const useCustomFilters = () => {
    const [data, setData] = useState<CustomFilter[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetch_ = useCallback(async () => {
        try {
            setIsLoading(true);
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'list_filters' }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error);
            setData(json.filters || []);
            setError(null);
            await AsyncStorage.setItem('offline_custom_filters', JSON.stringify(json.filters || []));
        } catch (e: any) {
            try {
                const cached = await AsyncStorage.getItem('offline_custom_filters');
                if (cached) setData(JSON.parse(cached));
            } catch (ce) { console.error(ce); }
            setError(e.message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => { fetch_(); }, [fetch_]);

    return { data, isLoading, error, refetch: fetch_ };
};

// Fetch ALL custom filters including inactive (for super admin)
export const useAllCustomFilters = (superPassword: string | null) => {
    const [data, setData] = useState<CustomFilter[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetch_ = useCallback(async () => {
        if (!superPassword) {
            setData([]);
            return;
        }
        try {
            setIsLoading(true);
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'list_all_filters', super_password: superPassword }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error);
            setData(json.filters || []);
            setError(null);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setIsLoading(false);
        }
    }, [superPassword]);

    useEffect(() => { fetch_(); }, [fetch_]);

    return { data, isLoading, error, refetch: fetch_ };
};

// Fetch filter IDs for a specific location
export const useLocationFilters = (locationId: string | undefined) => {
    const [data, setData] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetch_ = useCallback(async () => {
        if (!locationId) { setData([]); return; }
        try {
            setIsLoading(true);
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get_location_filters', location_id: locationId }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error);
            setData(json.filter_ids || []);
        } catch {
            setData([]);
        } finally {
            setIsLoading(false);
        }
    }, [locationId]);

    useEffect(() => { fetch_(); }, [fetch_]);

    return { data, isLoading, refetch: fetch_ };
};

// Fetch ALL location-filter mappings (for NearbyScreen bulk filtering)
export const useAllLocationFilters = () => {
    const [data, setData] = useState<{ location_id: string; filter_id: string }[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetch_ = useCallback(async () => {
        try {
            setIsLoading(true);
            const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get_all_location_filters' }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error);
            setData(json.mappings || []);
            await AsyncStorage.setItem('offline_location_filters', JSON.stringify(json.mappings || []));
        } catch {
            try {
                const cached = await AsyncStorage.getItem('offline_location_filters');
                if (cached) setData(JSON.parse(cached));
                else setData([]);
            } catch (ce) { setData([]); }
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => { fetch_(); }, [fetch_]);

    return { data, isLoading, refetch: fetch_ };
};

// Set location filters (admin)
export const setLocationFilters = async (
    locationId: string,
    filterIds: string[],
    username: string,
    password: string,
) => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'set_location_filters',
            username,
            password,
            location_id: locationId,
            data: { filter_ids: filterIds },
        }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
};

// Super admin manage filter (create/update/delete)
export const manageFilter = async (
    superPassword: string,
    subAction: 'create' | 'update' | 'delete',
    filterId?: string,
    filterData?: Partial<CustomFilter>,
) => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/mosque-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: 'super_manage_filter',
            super_password: superPassword,
            data: {
                sub_action: subAction,
                filter_id: filterId,
                filter_data: filterData,
            },
        }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
};
