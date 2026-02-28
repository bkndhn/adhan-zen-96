import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const QURAN_CACHE_KEY = 'quranVerseOfDay';
const QURAN_DATE_KEY = 'quranVerseDate';

interface QuranVerse {
    arabic: string;
    translation: string;
    reference: string;
}

// Built-in collection of 30 beautiful Quran verses with translations
const VERSES: QuranVerse[] = [
    { arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', translation: 'In the name of Allah, the Most Gracious, the Most Merciful.', reference: 'Al-Fatiha 1:1' },
    { arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', translation: 'You alone we worship, and You alone we ask for help.', reference: 'Al-Fatiha 1:5' },
    { arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا', translation: 'Indeed, with hardship comes ease.', reference: 'Ash-Sharh 94:5' },
    { arabic: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ', translation: 'And your Lord is going to give you, and you will be satisfied.', reference: 'Ad-Duha 93:5' },
    { arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي', translation: 'My Lord, expand for me my chest.', reference: 'Ta-Ha 20:25' },
    { arabic: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ', translation: 'Indeed, Allah is with the patient.', reference: 'Al-Baqarah 2:153' },
    { arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ', translation: 'And whoever puts their trust in Allah, He will be sufficient for them.', reference: 'At-Talaq 65:3' },
    { arabic: 'وَنَحْنُ أَقْرَبُ إِلَيْهِ مِنْ حَبْلِ الْوَرِيدِ', translation: 'And We are closer to him than his jugular vein.', reference: 'Qaf 50:16' },
    { arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ', translation: 'So remember Me; I will remember you.', reference: 'Al-Baqarah 2:152' },
    { arabic: 'إِنَّ رَحْمَتَ اللَّهِ قَرِيبٌ مِّنَ الْمُحْسِنِينَ', translation: 'Indeed, the mercy of Allah is near to the doers of good.', reference: 'Al-A\'raf 7:56' },
    { arabic: 'لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا', translation: 'Do not grieve; indeed Allah is with us.', reference: 'At-Tawbah 9:40' },
    { arabic: 'وَاصْبِرْ فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ', translation: 'And be patient, for indeed Allah does not let the reward of the doers of good be wasted.', reference: 'Hud 11:115' },
    { arabic: 'ادْعُونِي أَسْتَجِبْ لَكُمْ', translation: 'Call upon Me; I will respond to you.', reference: 'Ghafir 40:60' },
    { arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا', translation: 'Allah does not burden a soul beyond that it can bear.', reference: 'Al-Baqarah 2:286' },
    { arabic: 'وَلَا تَيْأَسُوا مِن رَّوْحِ اللَّهِ', translation: 'And do not despair of relief from Allah.', reference: 'Yusuf 12:87' },
    { arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ', translation: 'Say, He is Allah, the One.', reference: 'Al-Ikhlas 112:1' },
    { arabic: 'وَعَسَىٰ أَن تَكْرَهُوا شَيْئًا وَهُوَ خَيْرٌ لَّكُمْ', translation: 'Perhaps you dislike a thing and it is good for you.', reference: 'Al-Baqarah 2:216' },
    { arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً', translation: 'Our Lord, give us in this world good and in the Hereafter good.', reference: 'Al-Baqarah 2:201' },
    { arabic: 'إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ', translation: 'Indeed actions are but by intentions.', reference: 'Hadith' },
    { arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ', translation: 'O you who believe, seek help through patience and prayer.', reference: 'Al-Baqarah 2:153' },
    { arabic: 'وَلَذِكْرُ اللَّهِ أَكْبَرُ', translation: 'And the remembrance of Allah is greater.', reference: 'Al-Ankabut 29:45' },
    { arabic: 'رَبِّ زِدْنِي عِلْمًا', translation: 'My Lord, increase me in knowledge.', reference: 'Ta-Ha 20:114' },
    { arabic: 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ', translation: 'Indeed we belong to Allah, and indeed to Him we will return.', reference: 'Al-Baqarah 2:156' },
    { arabic: 'وَاللَّهُ خَيْرُ الرَّازِقِينَ', translation: 'And Allah is the best of providers.', reference: 'Al-Jumu\'ah 62:11' },
    { arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', translation: 'Glory be to Allah and Praise be to Him.', reference: 'Tasbeeh' },
    { arabic: 'وَتَوَكَّلْ عَلَى الْحَيِّ الَّذِي لَا يَمُوتُ', translation: 'And rely upon the Ever-Living who does not die.', reference: 'Al-Furqan 25:58' },
    { arabic: 'إِنَّ اللَّهَ يُحِبُّ الْمُحْسِنِينَ', translation: 'Indeed, Allah loves the doers of good.', reference: 'Al-Baqarah 2:195' },
    { arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', translation: 'Sufficient for us is Allah, and He is the best Disposer of affairs.', reference: 'Aal-e-Imran 3:173' },
    { arabic: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', translation: 'Allah — there is no deity except Him, the Ever-Living, the Self-Sustaining.', reference: 'Al-Baqarah 2:255' },
    { arabic: 'وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ', translation: 'And He is with you wherever you are.', reference: 'Al-Hadid 57:4' },
];

function getDayIndex(): number {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const diff = now.getTime() - start.getTime();
    const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
    return dayOfYear % VERSES.length;
}

export function useQuranVerse() {
    const [verse, setVerse] = useState<QuranVerse | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadVerse();
    }, []);

    const loadVerse = async () => {
        try {
            const todayKey = new Date().toISOString().split('T')[0];
            const cachedDate = await AsyncStorage.getItem(QURAN_DATE_KEY);
            const cachedVerse = await AsyncStorage.getItem(QURAN_CACHE_KEY);

            if (cachedDate === todayKey && cachedVerse) {
                setVerse(JSON.parse(cachedVerse));
            } else {
                const v = VERSES[getDayIndex()];
                setVerse(v);
                await AsyncStorage.setItem(QURAN_DATE_KEY, todayKey);
                await AsyncStorage.setItem(QURAN_CACHE_KEY, JSON.stringify(v));
            }
        } catch (err) {
            setVerse(VERSES[getDayIndex()]);
        }
        setLoading(false);
    };

    return { verse, loading };
}
