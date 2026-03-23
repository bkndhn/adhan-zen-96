import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../integrations/supabase/client';
import { getPrayerDataFromCache, setPrayerDataInCache } from '../utils/prayerCache';
import { getOfflinePrayerData } from '../utils/offlineCache';
import { useAppSettings } from './useAppSettings';
import type { Prayer, ForbiddenTime } from '../types/prayer.types';

export const usePrayerTimes = (locationId?: string, selectedDate?: Date, hijriMonth?: number) => {
    const { isRamadan } = useAppSettings();
    const [showSahar, setShowSahar] = useState(false);
    const [prayerTimesData, setPrayerTimesData] = useState<any>(null);
    const [allPrayerTimes, setAllPrayerTimes] = useState<any[]>([]); // New state for full yearly schedule
    const [isLoading, setIsLoading] = useState(true);
    const [minuteTick, setMinuteTick] = useState(0);
    const [dayTick, setDayTick] = useState(0);
    const lastDateRef = useRef(new Date().toDateString());

    // Tick every 30 seconds so currentPrayer / nextPrayer / timeUntilNext stay live
    // Also detect midnight day change to force prayer data refresh
    useEffect(() => {
        const id = setInterval(() => {
            setMinuteTick(t => t + 1);
            const currentDate = new Date().toDateString();
            if (currentDate !== lastDateRef.current) {
                console.log(`📅 Day changed: ${lastDateRef.current} → ${currentDate}, refreshing prayer data`);
                lastDateRef.current = currentDate;
                setDayTick(d => d + 1);
            }
        }, 30_000);
        return () => clearInterval(id);
    }, []);

    // Load initial state from AsyncStorage
    useEffect(() => {
        const loadState = async () => {
            const savedSaharMode = await AsyncStorage.getItem('showSahar');
            if (savedSaharMode !== null) setShowSahar(savedSaharMode === 'true');
        };
        loadState();
    }, []);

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
                // Fetch ALL prayer times for this location to support the 12-month schedule view
                const { data, error } = await supabase
                    .from('prayer_times')
                    .select('*')
                    .eq('location_id', locationId)
                    // We need all months, so remove the .eq('month', currentMonth) filter
                    // We'll still extract the matching record for TODAY
                    ;

                if (error) throw error;

                if (data && data.length > 0) {
                    setAllPrayerTimes(data);
                    // Legacy cache still expects monthly chunks, but we can just cache the current month's slice
                    const currentMonthData = data.filter((d: any) => d.month === currentMonth);
                    setPrayerDataInCache(locationId, currentMonth, currentMonthData);
                } else {
                    setAllPrayerTimes([]);
                }

                const matchingRecord = data?.find((record: any) => {
                    const dateRange = record.date_range;
                    const rangeMatch = dateRange.match(/(\d+)-(\d+)/);
                    if (rangeMatch && record.month === currentMonth) {
                        const startDay = parseInt(rangeMatch[1]);
                        const endDay = parseInt(rangeMatch[2]);
                        return currentDay >= startDay && currentDay <= endDay;
                    }
                    return false;
                });

                setPrayerTimesData(matchingRecord || null);
            } catch (error) {
                console.error('Error fetching prayer times:', error);
                // Offline fallback chain: try offline pre-cached data first
                let found = false;

                // 1. Try offline pre-cached data (from prefetchMonthlyPrayerTimes)
                const dayNum = targetDate.getDate();
                const ranges = ['1-5', '6-11', '12-17', '18-23'];
                // Try standard ranges first, then compute last range
                const lastDay = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
                const allRanges = [...ranges, `24-${lastDay}`];
                for (const range of allRanges) {
                    const rangeMatch = range.match(/(\d+)-(\d+)/);
                    if (rangeMatch) {
                        const start = parseInt(rangeMatch[1]);
                        const end = parseInt(rangeMatch[2]);
                        if (dayNum >= start && dayNum <= end) {
                            const offlineData = await getOfflinePrayerData(locationId, currentMonth, range);
                            if (offlineData) {
                                setPrayerTimesData(offlineData);
                                found = true;
                                console.log('📦 Using offline pre-cached prayer data');
                            }
                            break;
                        }
                    }
                }

                // 2. Fallback to expired monthly cache
                if (!found) {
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
                }
            } finally {
                setIsLoading(false);
            }
        };

        fetchPrayerTimes();
    }, [locationId, targetDate.toISOString().split('T')[0], dayTick]);

    // Main 5 daily prayers (always returned)
    const prayerTimes: Prayer[] = useMemo(() => {
        if (!prayerTimesData) return [];

        const isFriday = targetDate.getDay() === 5;

        const result: Prayer[] = [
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
        return result;
    }, [prayerTimesData, isRamadan, targetDate]);

    // All prayers for notifications (includes both Zuhr and Jummah)
    const notificationPrayers = useMemo(() => {
        if (!prayerTimesData) return [];
        const result = [
            {
                name: 'Fajr', type: 'fajr',
                adhan: prayerTimesData.fajr_adhan,
                iqamah: isRamadan && prayerTimesData.fajr_ramadan_iqamah
                    ? prayerTimesData.fajr_ramadan_iqamah
                    : prayerTimesData.fajr_iqamah || '5:30'
            },
            {
                name: 'Zuhr', type: 'dhuhr',
                adhan: prayerTimesData.dhuhr_adhan,
                iqamah: prayerTimesData.dhuhr_iqamah || '1:00'
            },
            {
                name: 'Jummah', type: 'jummah',
                adhan: prayerTimesData.jummah_adhan || prayerTimesData.dhuhr_adhan || '12:30',
                iqamah: prayerTimesData.jummah_iqamah || prayerTimesData.dhuhr_iqamah || '1:00'
            },
            {
                name: 'Asr', type: 'asr',
                adhan: prayerTimesData.asr_adhan,
                iqamah: prayerTimesData.asr_iqamah || '5:00'
            },
            {
                name: 'Maghrib', type: 'maghrib',
                adhan: isRamadan && prayerTimesData.maghrib_ramadan_adhan
                    ? prayerTimesData.maghrib_ramadan_adhan
                    : prayerTimesData.maghrib_adhan,
                iqamah: isRamadan && prayerTimesData.maghrib_ramadan_iqamah
                    ? prayerTimesData.maghrib_ramadan_iqamah
                    : prayerTimesData.maghrib_iqamah || '6:15'
            },
            {
                name: 'Isha', type: 'isha',
                adhan: prayerTimesData.isha_adhan,
                iqamah: isRamadan && prayerTimesData.isha_ramadan_iqamah
                    ? prayerTimesData.isha_ramadan_iqamah
                    : prayerTimesData.isha_iqamah || '8:30'
            }
        ];
        return result.filter(p => p.adhan);
    }, [prayerTimesData, isRamadan]);

    // Jummah time — always available when data exists (used by MosqueDetailsScreen regardless of day)
    const jummahTime: Prayer | null = useMemo(() => {
        if (!prayerTimesData) return null;
        if (!prayerTimesData.jummah_adhan && !prayerTimesData.jummah_iqamah) return null;
        return {
            name: 'Jummah', type: 'jummah',
            adhan: prayerTimesData.jummah_adhan || prayerTimesData.dhuhr_adhan || '12:30',
            iqamah: prayerTimesData.jummah_iqamah || prayerTimesData.dhuhr_iqamah || '1:00'
        };
    }, [prayerTimesData]);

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

    // Extra prayers: Tahajjud and Ishraq — separate card (Tahajjud left, Ishraq right)
    const extraPrayers: Prayer[] = useMemo(() => {
        if (!prayerTimesData) return [];
        const extras: Prayer[] = [];

        // Tahajjud = last third of night (shown first / left)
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

        // Ishraq = sunrise + 15 min (shown second / right)
        if (prayerTimesData.sun_rise) {
            const srParts = prayerTimesData.sun_rise.split(':');
            if (srParts.length >= 2) {
                let ih = parseInt(srParts[0]);
                let im = parseInt(srParts[1]) + 15;
                if (im >= 60) { ih++; im -= 60; }
                extras.push({ name: 'Ishraq', type: 'ishraq', timeOnly: true, adhan: `${ih}:${im < 10 ? '0' + im : im}`, iqamah: `${ih}:${im < 10 ? '0' + im : im}` });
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

    // currentPrayer: prayer whose adhan has passed but iqamah hasn't started yet
    const currentPrayer = useMemo(() => {
        if (prayerTimes.length === 0) return null;
        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();

        for (let i = prayerTimes.length - 1; i >= 0; i--) {
            const prayer = prayerTimes[i];
            const [ah, am] = prayer.adhan.split(':').map(Number);
            const [ih, im] = prayer.iqamah.split(':').map(Number);
            const adhanMin = ah * 60 + am;
            const iqamahMin = ih * 60 + im;
            // Adhan has passed AND iqamah hasn't finished yet
            if (adhanMin <= currentTime && currentTime < iqamahMin) {
                return prayer;
            }
        }
        return null;
    }, [prayerTimes, minuteTick]);

    // nextPrayer: first prayer whose ADHAN hasn't passed yet
    const nextPrayer = useMemo(() => {
        if (prayerTimes.length === 0) return null;
        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();

        for (const prayer of prayerTimes) {
            const [ah, am] = prayer.adhan.split(':').map(Number);
            const adhanMin = ah * 60 + am;
            // The prayer is "next" if its adhan is still in the future
            if (adhanMin > currentTime) {
                return prayer;
            }
        }
        return prayerTimes[0] || null; // Wrap to first prayer (tomorrow)
    }, [prayerTimes, minuteTick]);

    const timeUntilNext = useMemo(() => {
        // Always show countdown to next prayer's ADHAN time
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
    }, [nextPrayer, minuteTick]);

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
        prayerTimes, jummahTime, notificationPrayers, ramadanEntries, extraPrayers, currentPrayer, nextPrayer, timeUntilNext, forbiddenTimes, prayerTimesData,
        allPrayerTimes, // Export the full list for MosqueDetailsScreen
        isRamadan,
        showSahar, toggleSahar, saharTime: prayerTimesData?.sahar_end,
        isLoading, refetch,
    };
};
