import { useState, useEffect } from 'react';
import { supabase } from '../integrations/supabase/client';
import { loadCachedLocations, cacheLocations } from '../storage/prayerStore';
import type { Location } from '../types/prayer.types';

export const useLocations = (options?: { includePaused?: boolean }) => {
    const [data, setData] = useState<Location[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const fetchLocations = async () => {
        setIsLoading(true);
        try {
            let query = supabase
                .from('locations')
                .select('*')
                .order('mosque_name');

            if (!options?.includePaused) {
                query = query.not('is_paused', 'eq', true);
            }

            const { data: fetchedData, error: fetchError } = await query;

            if (fetchError) throw fetchError;

            if (fetchedData && fetchedData.length > 0) {
                cacheLocations(fetchedData).catch(console.error);
            }

            setData(fetchedData || []);
            setError(null);
        } catch (err: any) {
            console.error('Error fetching locations:', err);

            // Offline fallback
            const cachedLocations = await loadCachedLocations();
            if (cachedLocations && cachedLocations.length > 0) {
                setData(cachedLocations as Location[]);
            } else {
                setError(err);
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchLocations();
    }, [options?.includePaused]);

    return { data, isLoading, error, refetch: fetchLocations };
};
