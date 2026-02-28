import { useState, useEffect, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';
import { getPrayerDataFromCache, setPrayerDataInCache } from '../utils/prayerCache';
import type { Prayer, ForbiddenTime } from '../types/prayer.types';

export const usePrayerTimes = (locationId?: string, selectedDate?: Date, hijriMonth?: number) => {
    const [isRamadan, setIsRamadan] = useState(false);
    const [showSahar, setShowSahar] = useState(false);
    const [autoRamadanOverride, setAutoRamadanOverride] = useState(false);
    const [prayerTimesData, setPrayerTimesData] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Load initial state from AsyncStorage
    useEffect(() => {
        const loadState = async () => {
            const savedSaharMode = await AsyncStorage.getItem('showSahar');
            if (savedSaharMode !== null) setShowSahar(savedSaharMode === 'true');

            const savedAutoOverrideFlag = await AsyncStorage.getItem('autoRamadanOverride');
            setAutoRamadanOverride(savedAutoOverrideFlag === 'true');

            const savedRamadanMode = await AsyncStorage.getItem('isRamadan');
            if (savedRamadanMode !== null) setIsRamadan(savedRamadanMode === 'true');
        };
        loadState();
    }, []);

    // Ramadan auto-detection
    useEffect(() => {
        if (hijriMonth === undefined || hijriMonth === null) return;

        const checkAutoDetect = async () => {
            const savedAutoOverrideFlag = await AsyncStorage.getItem('autoRamadanOverride');
            const hasOverride = savedAutoOverrideFlag === 'true';

            if (hijriMonth === 9) {
                if (!hasOverride) {
                    setIsRamadan(true);
                    await AsyncStorage.setItem('isRamadan', 'true');
                }
                return;
            }

            if (hasOverride) return;

            setIsRamadan(false);
            await AsyncStorage.setItem('isRamadan', 'false');
        };
        checkAutoDetect();
    }, [hijriMonth]);

    const targetDate = selectedDate || new Date();

    // Fetch prayer times
    useEffect(() => {
        const fetchPrayerTimes = async () => {
            if (!locationId) {
                setIsLoading(false);
                return;
            }

            setIsLoading(true);
            const currentDay = targetDate.getDate();
            const currentMonth = targetDate.toLocaleString('en-US', { month: 'long' });

            try {
                const { data, error } = await supabase
                    .from('prayer_times')
                    .select('*')
                    .eq('location_id', locationId)
                    .eq('month', currentMonth);

                if (error) throw error;

                if (data && data.length > 0) {
                    setPrayerDataInCache(locationId, currentMonth, data);
                }

                const matchingRecord = data?.find((record: any) => {
                    const dateRange = record.date_range;
                    const rangeMatch = dateRange.match(/(\d+)-(\d+)/);
                    if (rangeMatch) {
                        const startDay = parseInt(rangeMatch[1]);
                        const endDay = parseInt(rangeMatch[2]);
                        return currentDay >= startDay && currentDay <= endDay;
                    }
                    return false;
                });

                setPrayerTimesData(matchingRecord || null);
            } catch (error) {
                console.error('Error fetching prayer times:', error);
                // Offline fallback
                const expiredCacheData = await getPrayerDataFromCache(locationId, currentMonth, true);
                if (expiredCacheData && expiredCacheData.length > 0) {
                    const matchingRecord = expiredCacheData.find((record: any) => {
                        const dateRange = record.date_range;
                        const rangeMatch = dateRange.match(/(\d+)-(\d+)/);
                        if (rangeMatch) {
                            const startDay = parseInt(rangeMatch[1]);
                            const endDay = parseInt(rangeMatch[2]);
                            return currentDay >= startDay && currentDay <= endDay;
                        }
                        return false;
                    });
                    if (matchingRecord) setPrayerTimesData(matchingRecord);
                }
            } finally {
                setIsLoading(false);
            }
        };

        fetchPrayerTimes();
    }, [locationId, targetDate.toISOString().split('T')[0]]);

    // Main 5 daily prayers (always returned)
    const prayerTimes: Prayer[] = useMemo(() => {
        if (!prayerTimesData) return [];

        const isFriday = targetDate.getDay() === 5;

        return [
            {
                name: 'Fajr', type: 'fajr',
                adhan: prayerTimesData.fajr_adhan || '5:00',
                iqamah: isRamadan && prayerTimesData.fajr_ramadan_iqamah
                    ? prayerTimesData.fajr_ramadan_iqamah
                    : prayerTimesData.fajr_iqamah || '5:30'
            },
            {
                name: isFriday ? 'Jummah' : 'Zuhr', type: isFriday ? 'jummah' : 'dhuhr',
                adhan: isFriday ? (prayerTimesData.jummah_adhan || prayerTimesData.dhuhr_adhan || '12:30') : (prayerTimesData.dhuhr_adhan || '12:30'),
                iqamah: isFriday ? (prayerTimesData.jummah_iqamah || prayerTimesData.dhuhr_iqamah || '1:00') : (prayerTimesData.dhuhr_iqamah || '1:00')
            },
            {
                name: 'Asr', type: 'asr',
                adhan: prayerTimesData.asr_adhan || '4:00',
                iqamah: prayerTimesData.asr_iqamah || '4:30'
            },
            {
                name: 'Maghrib', type: 'maghrib',
                adhan: isRamadan && prayerTimesData.maghrib_ramadan_adhan
                    ? prayerTimesData.maghrib_ramadan_adhan
                    : prayerTimesData.maghrib_adhan || '6:30',
                iqamah: isRamadan && prayerTimesData.maghrib_ramadan_iqamah
                    ? prayerTimesData.maghrib_ramadan_iqamah
                    : prayerTimesData.maghrib_iqamah || '6:35'
            },
            {
                name: 'Isha', type: 'isha',
                adhan: prayerTimesData.isha_adhan || '8:00',
                iqamah: isRamadan && prayerTimesData.isha_ramadan_iqamah
                    ? prayerTimesData.isha_ramadan_iqamah
                    : prayerTimesData.isha_iqamah || '8:30'
            }
        ];
    }, [prayerTimesData, isRamadan, targetDate]);

    // Ramadan-specific entries (Sahar End, Iftar, Tharaweeh) — separate card
    const ramadanEntries: Prayer[] = useMemo(() => {
        if (!prayerTimesData || !isRamadan) return [];
        const entries: Prayer[] = [];
        if (prayerTimesData.sahar_end) {
            entries.push({ name: 'Sahar End', type: 'sahar_end', timeOnly: true, adhan: prayerTimesData.sahar_end, iqamah: prayerTimesData.sahar_end });
        }
        if (prayerTimesData.ifthar_time) {
            entries.push({ name: 'Iftar', type: 'iftar', timeOnly: true, adhan: prayerTimesData.ifthar_time, iqamah: prayerTimesData.ifthar_time });
        }
        if (prayerTimesData.tharaweeh) {
            entries.push({ name: 'Tharaweeh', type: 'tharaweeh', timeOnly: true, adhan: prayerTimesData.tharaweeh, iqamah: prayerTimesData.tharaweeh });
        }
        return entries;
    }, [prayerTimesData, isRamadan]);

    // Extra prayers: Ishraq and Tahajjud — separate card
    const extraPrayers: Prayer[] = useMemo(() => {
        if (!prayerTimesData) return [];
        const extras: Prayer[] = [];

        // Ishraq = sunrise + 15 min
        if (prayerTimesData.sun_rise) {
            const srParts = prayerTimesData.sun_rise.split(':');
            if (srParts.length >= 2) {
                let ih = parseInt(srParts[0]);
                let im = parseInt(srParts[1]) + 15;
                if (im >= 60) { ih++; im -= 60; }
                extras.push({ name: 'Ishraq', type: 'ishraq', timeOnly: true, adhan: `${ih}:${im < 10 ? '0' + im : im}`, iqamah: `${ih}:${im < 10 ? '0' + im : im}` });
            }
        }

        // Tahajjud = last third of night
        if (prayerTimesData.isha_adhan && prayerTimesData.fajr_adhan) {
            const ishaParts = prayerTimesData.isha_adhan.split(':');
            const fajrParts = prayerTimesData.fajr_adhan.split(':');
            if (ishaParts.length >= 2 && fajrParts.length >= 2) {
                const ishaMin = parseInt(ishaParts[0]) * 60 + parseInt(ishaParts[1]);
                let fajrMin = parseInt(fajrParts[0]) * 60 + parseInt(fajrParts[1]);
                if (fajrMin <= ishaMin) fajrMin += 24 * 60;
                const nightDuration = fajrMin - ishaMin;
                const tahajjudStart = ishaMin + Math.floor(nightDuration * 2 / 3);
                const th = Math.floor((tahajjudStart % (24 * 60)) / 60);
                const tm = tahajjudStart % 60;
                extras.push({ name: 'Tahajjud', type: 'tahajjud', timeOnly: true, adhan: `${th}:${tm < 10 ? '0' + tm : tm}`, iqamah: prayerTimesData.fajr_adhan });
            }
        }

        return extras;
    }, [prayerTimesData]);

    const forbiddenTimes: ForbiddenTime[] = useMemo(() => {
        if (!prayerTimesData) return [];
        return [
            { name: 'Sunrise', time: prayerTimesData.sun_rise || '6:00', type: 'sunrise' },
            { name: 'Mid Noon', time: prayerTimesData.mid_noon || '12:00', type: 'noon' },
            { name: 'Sunset', time: prayerTimesData.sun_set || '6:00', type: 'sunset' },
        ];
    }, [prayerTimesData]);

    const nextPrayer = useMemo(() => {
        if (prayerTimes.length === 0) return null;
        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();

        for (const prayer of prayerTimes) {
            const timeStr = prayer.adhan.split(':');
            const hours = parseInt(timeStr[0], 10);
            const minutes = parseInt(timeStr[1], 10);
            const prayerTime = hours * 60 + minutes;
            if (prayerTime > currentTime) return prayer;
        }
        return prayerTimes[0] || null;
    }, [prayerTimes]);

    const timeUntilNext = useMemo(() => {
        if (!nextPrayer) return null;
        const now = new Date();
        const timeStr = nextPrayer.adhan.split(':');
        const hours = parseInt(timeStr[0], 10);
        const minutes = parseInt(timeStr[1], 10);

        const prayerTime = new Date(now);
        prayerTime.setHours(hours, minutes, 0, 0);
        if (prayerTime <= now) prayerTime.setDate(prayerTime.getDate() + 1);

        const diff = prayerTime.getTime() - now.getTime();
        const hoursLeft = Math.floor(diff / (1000 * 60 * 60));
        const minutesLeft = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

        return hoursLeft > 0 ? `${hoursLeft}h ${minutesLeft}m` : `${minutesLeft}m`;
    }, [nextPrayer]);

    const toggleRamadan = async () => {
        const newState = !isRamadan;
        setIsRamadan(newState);
        await AsyncStorage.setItem('isRamadan', newState.toString());
        setAutoRamadanOverride(true);
        await AsyncStorage.setItem('autoRamadanOverride', 'true');
    };

    const resetAutoRamadan = async () => {
        setAutoRamadanOverride(false);
        await AsyncStorage.removeItem('autoRamadanOverride');
        if (hijriMonth === 9) {
            setIsRamadan(true);
            await AsyncStorage.setItem('isRamadan', 'true');
        } else {
            setIsRamadan(false);
            await AsyncStorage.setItem('isRamadan', 'false');
        }
    };

    const toggleSahar = async () => {
        const newState = !showSahar;
        setShowSahar(newState);
        await AsyncStorage.setItem('showSahar', newState.toString());
    };

    const refetch = async () => {
        if (!locationId) return;
        setIsLoading(true);
        const currentMonth = targetDate.toLocaleString('en-US', { month: 'long' });
        const currentDay = targetDate.getDate();
        try {
            const { data, error } = await supabase
                .from('prayer_times')
                .select('*')
                .eq('location_id', locationId)
                .eq('month', currentMonth);
            if (error) throw error;
            const matchingRecord = data?.find((record: any) => {
                const rangeMatch = record.date_range.match(/(\d+)-(\d+)/);
                if (rangeMatch) {
                    return currentDay >= parseInt(rangeMatch[1]) && currentDay <= parseInt(rangeMatch[2]);
                }
                return false;
            });
            setPrayerTimesData(matchingRecord || null);
        } catch (e) {
            console.error('Refetch error:', e);
        } finally {
            setIsLoading(false);
        }
    };

    return {
        prayerTimes, ramadanEntries, extraPrayers, nextPrayer, timeUntilNext, forbiddenTimes, prayerTimesData,
        isRamadan, toggleRamadan, resetAutoRamadan, autoRamadanOverride,
        showSahar, toggleSahar, saharTime: prayerTimesData?.sahar_end,
        isLoading, refetch,
    };
};
