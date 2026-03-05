/**
 * Azaan Reciter Catalog — multiple muezzin options for azaan notifications
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const RECITER_KEY = 'selected_azaan_reciter';

export interface AzaanReciter {
    id: string;
    name: string;
    locale: string;
    description: string;
    emoji: string;
    soundFile: string; // bundled asset filename or URL
}

export const AZAAN_RECITERS: AzaanReciter[] = [
    {
        id: 'default',
        name: 'Hayya Lasala',
        locale: 'Arabic',
        description: 'Default app azaan — classic call to prayer',
        emoji: '🕌',
        soundFile: 'hayya_lasala.wav',
    },
    {
        id: 'hayya_falah',
        name: 'Hayya Lalfalah',
        locale: 'Arabic',
        description: 'Alternate azaan — come to success',
        emoji: '🌙',
        soundFile: 'hayya_lalfalah.wav',
    },
    {
        id: 'makkah',
        name: 'Makkah Style',
        locale: 'Arabic',
        description: 'Inspired by the Masjid al-Haram muezzin',
        emoji: '🕋',
        soundFile: 'makkah_azaan.wav',
    },
    {
        id: 'madinah',
        name: 'Madinah Style',
        locale: 'Arabic',
        description: 'Inspired by the Masjid an-Nabawi muezzin',
        emoji: '💚',
        soundFile: 'madinah_azaan.wav',
    },
    {
        id: 'turkish',
        name: 'Turkish Style',
        locale: 'Turkish',
        description: 'Ottoman-style melodic azaan',
        emoji: '🇹🇷',
        soundFile: 'turkish_azaan.wav',
    },
    {
        id: 'nasheed',
        name: 'Nasheed Style',
        locale: 'Arabic',
        description: 'Gentle nasheed-inspired reminder',
        emoji: '🎵',
        soundFile: 'nasheed_azaan.wav',
    },
];

/**
 * Get the currently selected reciter
 */
export async function getSelectedReciter(): Promise<AzaanReciter> {
    try {
        const id = await AsyncStorage.getItem(RECITER_KEY);
        if (id) {
            const found = AZAAN_RECITERS.find(r => r.id === id);
            if (found) return found;
        }
    } catch { }
    return AZAAN_RECITERS[0]; // default
}

/**
 * Set the selected reciter  
 */
export async function setSelectedReciter(id: string): Promise<void> {
    await AsyncStorage.setItem(RECITER_KEY, id);
}

/**
 * Get the sound file name for the currently selected reciter
 */
export async function getReciterSoundFile(): Promise<string> {
    const reciter = await getSelectedReciter();
    return reciter.soundFile;
}
