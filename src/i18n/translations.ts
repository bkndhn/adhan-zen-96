export type Language = 'en' | 'hi' | 'ur' | 'ta' | 'ml' | 'te' | 'kn' | 'bn' | 'gu' | 'mr';

export const LANGUAGE_LABELS: Record<Language, string> = {
    en: 'English',
    hi: 'हिन्दी',
    ur: 'اردو',
    ta: 'தமிழ்',
    ml: 'മലയാളം',
    te: 'తెలుగు',
    kn: 'ಕನ್ನಡ',
    bn: 'বাংলা',
    gu: 'ગુજરાતી',
    mr: 'मराठी',
};

type TranslationKeys = {
    home: string; nearby: string; qibla: string; tracker: string; settings: string;
    nextPrayer: string; adhan: string; iqamah: string; khutbah: string;
    fajr: string; dhuhr: string; jummah: string; asr: string; maghrib: string; isha: string; witr: string;
    islamicCalendar: string; nearbyMosques: string; qiblaDirection: string;
    left: string; salah: string; forbiddenTimes: string;
    sunrise: string; midNoon: string; sunset: string;
    location: string; notifications: string; volume: string; language: string;
    darkMode: string; dndMode: string; beforePrayer: string; afterPrayer: string;
    selectLanguage: string; minutes: string;
    myMohalla: string; dateSelection: string; prayerSettings: string;
    ramadanMode: string; saharEndTime: string; today: string; tomorrow: string;
    hijriAdjust: string; mosqueAdmin: string; adhanNotifications: string;
    enableNotifications: string; fullScreenAlarm: string;
    enableAutoDnd: string; activateDndBefore: string; deactivateDndAfter: string;
    enableDndPerPrayer: string; resetAutoDetect: string;
    setHomeMosque: string; openAdminPanel: string; superAdmin: string;
    adjustMoonSighting: string; selectDate: string;
    specialPrayers: string; tahajjud: string; ishraq: string;
    saharEnd: string; iftar: string; tharaweeh: string;
    specialTimingsActive: string; tapEnableRamadan: string;
    showSaharTime: string; saharTimeEnabled: string; saharTimeVisible: string; tapShowSahar: string;
    totalMissed: string; prayers: string; missedQaza: string; history: string;
    markPerformedPrayers: string; selectDateHistory: string;
    offline: string; lastSynced: string; online: string;
    login: string; logout: string; save: string; cancel: string; edit: string;
    mosqueInfo: string; prayerTimes: string; photos: string;
    searchMosques: string; sortByTime: string; saharFood: string; womenHall: string;
    parking: string; ac: string; directions: string; loadMore: string;
    mosquesFound: string; noMosquesFound: string; noMosquesMatch: string;
    locationRequired: string; enableLocation: string;
    selectForPrayer: string; share: string; facilities: string; distance: string; wheelchair: string;
    // New keys for full translation coverage
    loadingPrayerTimes: string; selectMosque: string; noPrayerTimes: string; selectMosqueHint: string;
    dndOn: string; dndOff: string; dndEnableHint: string; saharSehri: string;
    prayerTracker: string; dayStreak: string; month: string; total: string;
    thisWeek: string; achievements: string; showLess: string; showAll: string;
    todaysPrayers: string; prayersCompleted: string; monthlyProgress: string;
    noMosquesOnMap: string; found: string; nearest: string;
    facingQibla: string; compass: string; kmToMecca: string; calibrating: string;
    select: string; details: string; all: string; map: string;
    account?: string; manageAccount?: string; signInSync?: string; signInCreate?: string;
    appearance?: string; themeHint?: string; saharTimeHint?: string; saharTime?: string;
    azaanTone?: string; iqamahTone?: string; appDefault?: string; deviceDefault?: string; pickYourOwn?: string;
    dndPerPrayer?: string; preview?: string; change?: string;
};

const en: TranslationKeys = {
    home: 'Home', nearby: 'Mosques', qibla: 'Qibla', tracker: 'Tracker', settings: 'Settings',
    nextPrayer: 'Next Prayer', adhan: 'Azaan', iqamah: 'Iqamah', khutbah: 'Khutbah',
    fajr: 'Fajr', dhuhr: 'Zuhr', jummah: 'Jummah', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', witr: 'Witr',
    islamicCalendar: 'Islamic Calendar', nearbyMosques: 'Mosques', qiblaDirection: 'Qibla Direction',
    left: 'left', salah: 'Salah', forbiddenTimes: 'Forbidden Prayer Times',
    sunrise: 'Sunrise', midNoon: 'Mid Noon', sunset: 'Sunset',
    location: 'Location', notifications: 'Notifications', volume: 'Volume', language: 'Language',
    darkMode: 'Dark Mode', dndMode: 'DND Mode', beforePrayer: 'Before Prayer', afterPrayer: 'After Prayer',
    selectLanguage: 'Select Language', minutes: 'minutes',
    myMohalla: 'My Mohalla', dateSelection: 'Date Selection', prayerSettings: 'Prayer Settings',
    ramadanMode: 'Ramadan Mode', saharEndTime: 'Sahar End Time', today: 'Today', tomorrow: 'Tomorrow',
    hijriAdjust: 'Hijri Date Adjustment', mosqueAdmin: 'Mosque Admin', adhanNotifications: 'Azaan Notifications',
    enableNotifications: 'Enable Notifications', fullScreenAlarm: 'Full-screen Prayer Alarm',
    enableAutoDnd: 'Enable Auto DND', activateDndBefore: 'Activate DND before Iqamah',
    deactivateDndAfter: 'Deactivate DND after Iqamah', enableDndPerPrayer: 'Enable DND for each prayer:',
    resetAutoDetect: 'Reset to Auto-detect', setHomeMosque: 'Set your home mosque to get notified when prayer times change.',
    openAdminPanel: 'Open Admin Panel', superAdmin: 'Super Admin',
    adjustMoonSighting: 'Adjust to match local moon sighting', selectDate: 'Select date',
    specialPrayers: 'Special Prayers', tahajjud: 'Tahajjud', ishraq: 'Ishraq',
    saharEnd: 'Sahar End', iftar: 'Iftar', tharaweeh: 'Tharaweeh',
    specialTimingsActive: 'Special timings active', tapEnableRamadan: 'Tap to enable Ramadan mode',
    showSaharTime: 'Show Sahar Time', saharTimeEnabled: 'Sahar Time Enabled',
    saharTimeVisible: 'Sahar end time is visible', tapShowSahar: 'Tap to show Sahar end time',
    totalMissed: 'Total Missed', prayers: 'prayers', missedQaza: 'Missed (Qaza)', history: 'History',
    markPerformedPrayers: 'Mark performed prayers', selectDateHistory: 'Select a date to view history',
    offline: 'Offline', lastSynced: 'Last synced', online: 'Online',
    login: 'Login', logout: 'Logout', save: 'Save', cancel: 'Cancel', edit: 'Edit',
    mosqueInfo: 'Mosque Info', prayerTimes: 'Prayer Times', photos: 'Photos',
    searchMosques: 'Search mosques by name or district...', sortByTime: 'Sort by Time',
    saharFood: 'Sahar Food', womenHall: 'Women Hall', parking: 'Parking', ac: 'AC',
    directions: 'Directions', loadMore: 'Load More Mosques',
    mosquesFound: 'mosques found near you', noMosquesFound: 'No mosques found nearby',
    noMosquesMatch: 'No mosques match your filters',
    locationRequired: 'Location Access Required', enableLocation: 'Enable in device settings',
    selectForPrayer: 'Select for Prayer', share: 'Share', facilities: 'Facilities', distance: 'km', wheelchair: 'Wheelchair',
    loadingPrayerTimes: 'Loading prayer times...', selectMosque: 'Select Mosque',
    noPrayerTimes: 'No prayer times', selectMosqueHint: 'Tap the mosque selector above to choose your mosque',
    dndOn: 'ON', dndOff: 'OFF', dndEnableHint: 'Tap Settings → DND to enable', saharSehri: 'Sahar End (Sehri)',
    prayerTracker: 'Prayer Tracker', dayStreak: 'Day Streak', month: 'Month', total: 'Total',
    thisWeek: 'This Week', achievements: 'Achievements', showLess: 'Show Less', showAll: 'Show All',
    todaysPrayers: "Today's Prayers", prayersCompleted: 'prayers completed', monthlyProgress: 'Monthly Progress',
    noMosquesOnMap: 'No mosques found', found: 'Found', nearest: 'Nearest',
    facingQibla: 'Facing Qibla', compass: 'Compass', kmToMecca: 'km to Mecca', calibrating: 'Calibrating compass...',
    select: 'Select', details: 'Details', all: 'All', map: 'Map',
    account: 'Account', manageAccount: 'Manage Account', signInSync: 'Sign in to sync your prayer data across devices', signInCreate: 'Sign In / Create Account',
    appearance: 'Appearance', themeHint: 'Switch between light and dark theme', saharTimeHint: 'Display Sahar (Sehri) end time for voluntary fasting',
    saharTime: 'Sahar Time', azaanTone: 'Azaan Tone', iqamahTone: 'Iqamah Tone', appDefault: 'App Default', deviceDefault: 'Device Default', pickYourOwn: 'Pick Your Own',
    dndPerPrayer: 'DND per Prayer', preview: 'Preview', change: 'Change',
};

const hi: TranslationKeys = {
    home: 'होम', nearby: 'मस्जिदें', qibla: 'क़िबला', tracker: 'ट्रैकर', settings: 'सेटिंग्स',
    nextPrayer: 'अगली नमाज़', adhan: 'अज़ान', iqamah: 'इक़ामत', khutbah: 'ख़ुतबा',
    fajr: 'फज्र', dhuhr: 'ज़ुहर', jummah: 'जुमा', asr: 'अस्र', maghrib: 'मग़रिब', isha: 'ईशा', witr: 'वित्र',
    islamicCalendar: 'इस्लामी कैलेंडर', nearbyMosques: 'मस्जिदें', qiblaDirection: 'क़िबला दिशा',
    left: 'बाक़ी', salah: 'सलाह', forbiddenTimes: 'नमाज़ का मना समय',
    sunrise: 'सूर्योदय', midNoon: 'दोपहर', sunset: 'सूर्यास्त',
    location: 'स्थान', notifications: 'सूचनाएँ', volume: 'आवाज़', language: 'भाषा',
    darkMode: 'डार्क मोड', dndMode: 'डीएनडी मोड', beforePrayer: 'नमाज़ से पहले', afterPrayer: 'नमाज़ के बाद',
    selectLanguage: 'भाषा चुनें', minutes: 'मिनट',
    myMohalla: 'मेरा मोहल्ला', dateSelection: 'तिथि चयन', prayerSettings: 'नमाज़ सेटिंग्स',
    ramadanMode: 'रमज़ान मोड', saharEndTime: 'सहरी समाप्ति', today: 'आज', tomorrow: 'कल',
    hijriAdjust: 'हिज्री तिथि समायोजन', mosqueAdmin: 'मस्जिद एडमिन', adhanNotifications: 'अज़ान सूचनाएँ',
    enableNotifications: 'सूचनाएँ सक्षम करें', fullScreenAlarm: 'फ़ुल-स्क्रीन अलार्म',
    enableAutoDnd: 'ऑटो DND सक्षम करें', activateDndBefore: 'इक़ामत से पहले DND',
    deactivateDndAfter: 'इक़ामत के बाद DND बंद', enableDndPerPrayer: 'हर नमाज़ के लिए DND:',
    resetAutoDetect: 'ऑटो-डिटेक्ट रीसेट', setHomeMosque: 'नमाज़ के समय बदलने पर सूचना के लिए मस्जिद सेट करें।',
    openAdminPanel: 'एडमिन पैनल खोलें', superAdmin: 'सुपर एडमिन',
    adjustMoonSighting: 'चाँद देखने के अनुसार समायोजित करें', selectDate: 'तिथि चुनें',
    specialPrayers: 'विशेष नमाज़ें', tahajjud: 'तहज्जुद', ishraq: 'इशराक़',
    saharEnd: 'सहरी समाप्ति', iftar: 'इफ़्तार', tharaweeh: 'तरावीह',
    specialTimingsActive: 'विशेष समय सक्रिय', tapEnableRamadan: 'रमज़ान मोड सक्षम करें',
    showSaharTime: 'सहरी समय दिखाएँ', saharTimeEnabled: 'सहरी समय सक्षम',
    saharTimeVisible: 'सहरी समाप्ति दिख रहा है', tapShowSahar: 'सहरी समय दिखाने के लिए टैप करें',
    totalMissed: 'कुल छूटी', prayers: 'नमाज़ें', missedQaza: 'छूटी (क़ज़ा)', history: 'इतिहास',
    markPerformedPrayers: 'अदा की गई नमाज़ें चिह्नित करें', selectDateHistory: 'इतिहास देखने के लिए तिथि चुनें',
    offline: 'ऑफ़लाइन', lastSynced: 'अंतिम सिंक', online: 'ऑनलाइन',
    login: 'लॉगिन', logout: 'लॉगआउट', save: 'सहेजें', cancel: 'रद्द करें', edit: 'संपादित करें',
    mosqueInfo: 'मस्जिद जानकारी', prayerTimes: 'नमाज़ के समय', photos: 'फ़ोटो',
    searchMosques: 'नाम या जिले से मस्जिद खोजें...', sortByTime: 'समय अनुसार',
    saharFood: 'सहरी भोजन', womenHall: 'महिला हॉल', parking: 'पार्किंग', ac: 'एसी',
    directions: 'दिशा-निर्देश', loadMore: 'और मस्जिदें लोड करें',
    mosquesFound: 'मस्जिदें आपके पास मिलीं', noMosquesFound: 'पास में कोई मस्जिद नहीं मिली',
    noMosquesMatch: 'कोई मस्जिद आपके फ़िल्टर से मेल नहीं खाती',
    locationRequired: 'स्थान अनुमति आवश्यक', enableLocation: 'डिवाइस सेटिंग्स में सक्षम करें',
    selectForPrayer: 'नमाज़ के लिए चुनें', share: 'शेयर', facilities: 'सुविधाएँ', distance: 'कि.मी.', wheelchair: 'व्हीलचेयर',
    loadingPrayerTimes: 'नमाज़ के समय लोड हो रहे हैं...', selectMosque: 'मस्जिद चुनें',
    noPrayerTimes: 'नमाज़ के समय नहीं', selectMosqueHint: 'अपनी मस्जिद चुनने के लिए ऊपर टैप करें',
    dndOn: 'चालू', dndOff: 'बंद', dndEnableHint: 'सेटिंग्स → DND में सक्षम करें', saharSehri: 'सहरी समाप्ति',
    prayerTracker: 'नमाज़ ट्रैकर', dayStreak: 'दिन लगातार', month: 'महीना', total: 'कुल',
    thisWeek: 'इस हफ़्ते', achievements: 'उपलब्धियाँ', showLess: 'कम दिखाएँ', showAll: 'सब दिखाएँ',
    todaysPrayers: 'आज की नमाज़ें', prayersCompleted: 'नमाज़ें पूरी', monthlyProgress: 'मासिक प्रगति',
    noMosquesOnMap: 'कोई मस्जिद नहीं मिली', found: 'पाई गईं', nearest: 'निकटतम',
    facingQibla: 'क़िबला की ओर', compass: 'कंपास', kmToMecca: 'कि.मी. मक्का तक', calibrating: 'कंपास कैलिब्रेट हो रहा है...',
    select: 'चुनें', details: 'विवरण', all: 'सभी', map: 'मानचित्र',
    account: 'खाता', manageAccount: 'खाता प्रबंधित करें', signInSync: 'अपने उपकरणों में डेटा सिंक करने के लिए साइन इन करें', signInCreate: 'साइन इन / खाता बनाएँ',
    appearance: 'दिखावट', themeHint: 'लाइट और डार्क थीम के बीच बदलें', saharTimeHint: 'नफ़ल रोज़े के लिए सहरी समाप्ति समय दिखाएँ',
    saharTime: 'सहरी समय', azaanTone: 'अज़ान टोन', iqamahTone: 'इक़ामत टोन', appDefault: 'ऐप डिफ़ॉल्ट', deviceDefault: 'डिवाइस डिफ़ॉल्ट', pickYourOwn: 'अपनी पसंद चुनें',
    dndPerPrayer: 'हर नमाज़ के लिए DND', preview: 'सुनें', change: 'बदलें',
};

const ur: TranslationKeys = {
    home: 'ہوم', nearby: 'مسجدیں', qibla: 'قبلہ', tracker: 'ٹریکر', settings: 'ترتیبات',
    nextPrayer: 'اگلی نماز', adhan: 'اذان', iqamah: 'اقامت', khutbah: 'خطبہ',
    fajr: 'فجر', dhuhr: 'ظہر', jummah: 'جمعہ', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء', witr: 'وتر',
    islamicCalendar: 'اسلامی تقویم', nearbyMosques: 'مسجدیں', qiblaDirection: 'قبلہ کی سمت',
    left: 'باقی', salah: 'صلاۃ', forbiddenTimes: 'ممنوع نماز اوقات',
    sunrise: 'طلوع آفتاب', midNoon: 'زوال', sunset: 'غروب آفتاب',
    location: 'مقام', notifications: 'اطلاعات', volume: 'آواز', language: 'زبان',
    darkMode: 'ڈارک موڈ', dndMode: 'ڈی این ڈی', beforePrayer: 'نماز سے پہلے', afterPrayer: 'نماز کے بعد',
    selectLanguage: 'زبان منتخب کریں', minutes: 'منٹ',
    myMohalla: 'میرا محلہ', dateSelection: 'تاریخ کا انتخاب', prayerSettings: 'نماز ترتیبات',
    ramadanMode: 'رمضان موڈ', saharEndTime: 'سحری اختتام', today: 'آج', tomorrow: 'کل',
    hijriAdjust: 'ہجری تاریخ ایڈجسٹمنٹ', mosqueAdmin: 'مسجد ایڈمن', adhanNotifications: 'اذان اطلاعات',
    enableNotifications: 'اطلاعات فعال کریں', fullScreenAlarm: 'فل سکرین الارم',
    enableAutoDnd: 'آٹو DND فعال', activateDndBefore: 'اقامت سے پہلے DND',
    deactivateDndAfter: 'اقامت کے بعد DND بند', enableDndPerPrayer: 'ہر نماز کے لیے DND:',
    resetAutoDetect: 'آٹو ڈیٹیکٹ ری سیٹ', setHomeMosque: 'نماز اوقات تبدیل ہونے پر اطلاع کے لیے مسجد مقرر کریں۔',
    openAdminPanel: 'ایڈمن پینل کھولیں', superAdmin: 'سپر ایڈمن',
    adjustMoonSighting: 'چاند دیکھنے کے مطابق ایڈجسٹ کریں', selectDate: 'تاریخ منتخب کریں',
    specialPrayers: 'خصوصی نمازیں', tahajjud: 'تہجد', ishraq: 'اشراق',
    saharEnd: 'سحری اختتام', iftar: 'افطار', tharaweeh: 'تراویح',
    specialTimingsActive: 'خصوصی اوقات فعال', tapEnableRamadan: 'رمضان موڈ فعال کریں',
    showSaharTime: 'سحری وقت دکھائیں', saharTimeEnabled: 'سحری وقت فعال',
    saharTimeVisible: 'سحری اختتام وقت نظر آ رہا ہے', tapShowSahar: 'سحری وقت دکھانے کے لیے ٹیپ کریں',
    totalMissed: 'کل چھوٹی', prayers: 'نمازیں', missedQaza: 'چھوٹی (قضا)', history: 'تاریخ',
    markPerformedPrayers: 'ادا شدہ نمازیں نشان زد کریں', selectDateHistory: 'تاریخ منتخب کریں',
    offline: 'آف لائن', lastSynced: 'آخری مطابقت', online: 'آن لائن',
    login: 'لاگ ان', logout: 'لاگ آؤٹ', save: 'محفوظ', cancel: 'منسوخ', edit: 'ترمیم',
    mosqueInfo: 'مسجد معلومات', prayerTimes: 'نماز اوقات', photos: 'تصاویر',
    searchMosques: 'نام یا ضلع سے مسجد تلاش...', sortByTime: 'وقت کے مطابق',
    saharFood: 'سحری کا کھانا', womenHall: 'خواتین ہال', parking: 'پارکنگ', ac: 'اے سی',
    directions: 'ہدایات', loadMore: 'مزید مسجدیں',
    mosquesFound: 'مسجدیں آپ کے قریب ملیں', noMosquesFound: 'قریب کوئی مسجد نہیں',
    noMosquesMatch: 'فلٹر سے مماثل نہیں',
    locationRequired: 'مقام رسائی ضروری', enableLocation: 'ڈیوائس سیٹنگز میں فعال کریں',
    selectForPrayer: 'نماز کے لیے منتخب', share: 'شیئر', facilities: 'سہولیات', distance: 'کلومیٹر', wheelchair: 'وہیل چیئر',
    loadingPrayerTimes: 'نماز اوقات لوڈ ہو رہے ہیں...', selectMosque: 'مسجد منتخب کریں',
    noPrayerTimes: 'نماز اوقات نہیں', selectMosqueHint: 'اپنی مسجد منتخب کرنے کے لیے اوپر ٹیپ کریں',
    dndOn: 'فعال', dndOff: 'غیر فعال', dndEnableHint: 'ترتیبات → DND میں فعال کریں', saharSehri: 'سحری اختتام',
    prayerTracker: 'نماز ٹریکر', dayStreak: 'مسلسل دن', month: 'مہینا', total: 'کل',
    thisWeek: 'اس ہفتے', achievements: 'کامیابیاں', showLess: 'کم دکھائیں', showAll: 'سب دکھائیں',
    todaysPrayers: 'آج کی نمازیں', prayersCompleted: 'نمازیں مکمل', monthlyProgress: 'ماہانہ پیشرفت',
    noMosquesOnMap: 'کوئی مسجد نہیں ملی', found: 'ملیں', nearest: 'قریب ترین',
    facingQibla: 'قبلہ رخ', compass: 'کمپاس', kmToMecca: 'کلومیٹر مکہ تک', calibrating: 'کمپاس کیلبریٹ ہو رہا ہے...',
    select: 'منتخب', details: 'تفصیلات', all: 'سب', map: 'نقشہ',
    account: 'اکاؤنٹ', manageAccount: 'اکاؤنٹ کا انتظام', signInSync: 'اپنے آلات پر ڈیٹا مطابقت کے لیے سائن ان کریں', signInCreate: 'سائن ان / اکاؤنٹ بنائیں',
    appearance: 'ظاہری شکل', themeHint: 'لائٹ اور ڈارک تھیم کے درمیان تبدیل کریں', saharTimeHint: 'نفل روزے کے لیے سحری اختتام وقت دکھائیں',
    saharTime: 'سحری وقت', azaanTone: 'اذان ٹون', iqamahTone: 'اقامت ٹون', appDefault: 'ایپ ڈیفالٹ', deviceDefault: 'ڈیوائس ڈیفالٹ', pickYourOwn: 'اپنی پسند چنیں',
    dndPerPrayer: 'ہر نماز کے لیے DND', preview: 'سنیں', change: 'تبدیل',
};

const ta: TranslationKeys = {
    home: 'முகப்பு', nearby: 'மஸ்ஜித்கள்', qibla: 'கிப்லா', tracker: 'கண்காணிப்பு', settings: 'அமைப்புகள்',
    nextPrayer: 'அடுத்த தொழுகை', adhan: 'பாங்கு', iqamah: 'இகாமத்', khutbah: 'குத்பா',
    fajr: 'ஃபஜ்ர்', dhuhr: 'லுஹர்', jummah: 'ஜும்ஆ', asr: 'அஸர்', maghrib: 'மஃரிப்', isha: 'இஷா', witr: 'வித்ர்',
    islamicCalendar: 'இஸ்லாமிய நாட்காட்டி', nearbyMosques: 'மஸ்ஜித்கள்', qiblaDirection: 'கிப்லா திசை',
    left: 'மீதம்', salah: 'தொழுகை', forbiddenTimes: 'தொழக்கூடாத நேரங்கள்',
    sunrise: 'உதயம்', midNoon: 'உச்சம்', sunset: 'அஸ்தமனம்',
    location: 'இடம்', notifications: 'அறிவிப்புகள்', volume: 'ஒலி', language: 'மொழி',
    darkMode: 'இருள் பயன்முறை', dndMode: 'தொந்தரவு செய்யாதே', beforePrayer: 'தொழுகைக்கு முன்', afterPrayer: 'தொழுகைக்கு பின்',
    selectLanguage: 'மொழியை தேர்ந்தெடு', minutes: 'நிமிடங்கள்',
    myMohalla: 'என் மஹல்லா', dateSelection: 'தேதி தேர்வு', prayerSettings: 'தொழுகை அமைப்புகள்',
    ramadanMode: 'ரமலான் பயன்முறை', saharEndTime: 'சஹர் முடிவு நேரம்', today: 'இன்று', tomorrow: 'நாளை',
    hijriAdjust: 'ஹிஜ்ரி தேதி சரிசெய்தல்', mosqueAdmin: 'மஸ்ஜித் நிர்வாகி', adhanNotifications: 'பாங்கு அறிவிப்புகள்',
    enableNotifications: 'அறிவிப்புகள் இயக்கு', fullScreenAlarm: 'முழு திரை அலாரம்',
    enableAutoDnd: 'தானியங்கி DND இயக்கு', activateDndBefore: 'இகாமத்திற்கு முன் DND',
    deactivateDndAfter: 'இகாமத்திற்கு பின் DND நிறுத்து', enableDndPerPrayer: 'ஒவ்வொரு தொழுகைக்கும் DND:',
    resetAutoDetect: 'தானியங்கி கண்டறிதல் மீட்டமை', setHomeMosque: 'தொழுகை நேரம் மாறும்போது அறிவிப்பு பெற உங்கள் மஸ்ஜித்தை அமைக்கவும்.',
    openAdminPanel: 'நிர்வாக பேனல் திற', superAdmin: 'சூப்பர் நிர்வாகி',
    adjustMoonSighting: 'பிறை பார்வைக்கு ஏற்ப சரிசெய்', selectDate: 'தேதி தேர்ந்தெடு',
    specialPrayers: 'சிறப்பு தொழுகைகள்', tahajjud: 'தஹஜ்ஜுத்', ishraq: 'இஷ்ராக்',
    saharEnd: 'ஸஹர் முடிவு', iftar: 'இஃப்தார்', tharaweeh: 'தராவீஹ்',
    specialTimingsActive: 'சிறப்பு நேரங்கள் செயலில்', tapEnableRamadan: 'ரமலான் பயன்முறை இயக்க தட்டவும்',
    showSaharTime: 'சஹர் நேரம் காட்டு', saharTimeEnabled: 'சஹர் நேரம் இயக்கப்பட்டது',
    saharTimeVisible: 'சஹர் முடிவு நேரம் தெரிகிறது', tapShowSahar: 'சஹர் நேரம் காட்ட தட்டவும்',
    totalMissed: 'மொத்தம் தவறியவை', prayers: 'தொழுகைகள்', missedQaza: 'தவறியவை (கழா)', history: 'வரலாறு',
    markPerformedPrayers: 'நிறைவேற்றிய தொழுகைகளை குறிக்கவும்', selectDateHistory: 'வரலாறு காண தேதி தேர்ந்தெடு',
    offline: 'ஆஃப்லைன்', lastSynced: 'கடைசி ஒத்திசைவு', online: 'ஆன்லைன்',
    login: 'உள்நுழை', logout: 'வெளியேறு', save: 'சேமி', cancel: 'ரத்து', edit: 'திருத்து',
    mosqueInfo: 'மஸ்ஜித் தகவல்', prayerTimes: 'தொழுகை நேரம்', photos: 'புகைப்படங்கள்',
    searchMosques: 'பெயர் அல்லது மாவட்டம்...', sortByTime: 'நேரப்படி',
    saharFood: 'சஹர் உணவு', womenHall: 'பெண்கள் ஹால்', parking: 'பார்க்கிங்', ac: 'ஏசி',
    directions: 'வழிகாட்டி', loadMore: 'மேலும் ஏற்று',
    mosquesFound: 'மஸ்ஜித்கள் கண்டறியப்பட்டன', noMosquesFound: 'அருகில் மஸ்ஜித் இல்லை',
    noMosquesMatch: 'வடிப்பானுக்கு பொருந்தவில்லை',
    locationRequired: 'இட அணுகல் தேவை', enableLocation: 'அமைப்புகளில் இயக்கவும்',
    selectForPrayer: 'தொழுகைக்கு தேர்வு', share: 'பகிர்', facilities: 'வசதிகள்', distance: 'கி.மீ', wheelchair: 'சக்கர நாற்காலி',
    loadingPrayerTimes: 'தொழுகை நேரங்கள் ஏற்றப்படுகின்றன...', selectMosque: 'மஸ்ஜித் தேர்வு',
    noPrayerTimes: 'தொழுகை நேரம் இல்லை', selectMosqueHint: 'உங்கள் மஸ்ஜித்தை தேர்வு செய்ய மேலே தட்டவும்',
    dndOn: 'இயக்கம்', dndOff: 'நிறுத்தம்', dndEnableHint: 'அமைப்புகள் → DND இயக்கு', saharSehri: 'சஹர் முடிவு',
    prayerTracker: 'தொழுகை கண்காணிப்பு', dayStreak: 'தொடர் நாள்கள்', month: 'மாதம்', total: 'மொத்தம்',
    thisWeek: 'இந்த வாரம்', achievements: 'சாதனைகள்', showLess: 'குறைவாக', showAll: 'அனைத்தும்',
    todaysPrayers: 'இன்றைய தொழுகைகள்', prayersCompleted: 'தொழுகைகள் நிறைவு', monthlyProgress: 'மாதாந்திர முன்னேற்றம்',
    noMosquesOnMap: 'மஸ்ஜித் இல்லை', found: 'கண்டறிந்தது', nearest: 'அருகில்',
    facingQibla: 'கிப்லா நோக்கி', compass: 'திசைகாட்டி', kmToMecca: 'கி.மீ மக்காவுக்கு', calibrating: 'திசைகாட்டி அளவீடு...',
    select: 'தேர்வு', details: 'விவரங்கள்', all: 'அனைத்தும்', map: 'வரைபடம்',
    account: 'கணக்கு', manageAccount: 'கணக்கை நிர்வகிக்க', signInSync: 'சாதனங்களில் தரவை ஒத்திசைக்க உள்நுழையவும்', signInCreate: 'உள்நுழையவும் / கணக்கு உருவாக்கவும்',
    appearance: 'தோற்றம்', themeHint: 'லைட் மற்றும் டார்க் தீம் மாற்றவும்', saharTimeHint: 'நஃபில் நோன்பிற்கு சஹர் முடிவு நேரம் காட்டவும்',
    saharTime: 'சஹர் நேரம்', azaanTone: 'பாங்கு ஒலி', iqamahTone: 'இகாமத் ஒலி', appDefault: 'ஆப் இயல்பு', deviceDefault: 'சாதன இயல்பு', pickYourOwn: 'உங்கள் சொந்தம் தேர்வு',
    dndPerPrayer: 'ஒவ்வொரு தொழுகைக்கும் DND', preview: 'கேளுங்கள்', change: 'மாற்றவும்',
};

const ml: TranslationKeys = { ...en, home: 'ഹോം', nearby: 'മസ്ജിദുകൾ', qibla: 'ഖിബ്ല', tracker: 'ട്രാക്കർ', settings: 'ക്രമീകരണം', nextPrayer: 'അടുത്ത നമസ്കാരം', adhan: 'അദാൻ', iqamah: 'ഇഖാമത്ത്', khutbah: 'ഖുത്ബ', fajr: 'ഫജ്ര്', dhuhr: 'ദുഹ്ര്', jummah: 'ജുമുഅ', asr: 'അസ്ര്', maghrib: 'മഗ്‌രിബ്', isha: 'ഇശാ', witr: 'വിത്ര്', islamicCalendar: 'ഇസ്ലാമിക കലണ്ടർ', nearbyMosques: 'മസ്ജിദുകൾ', qiblaDirection: 'ഖിബ്ല ദിശ', left: 'ബാക്കി', salah: 'സ്വലാത്ത്', forbiddenTimes: 'നിഷിദ്ധ സമയം', sunrise: 'സൂര്യോദയം', midNoon: 'ഉച്ച', sunset: 'സൂര്യാസ്തമയം', location: 'സ്ഥലം', notifications: 'അറിയിപ്പുകൾ', volume: 'ശബ്ദം', language: 'ഭാഷ', darkMode: 'ഡാർക്ക് മോഡ്', dndMode: 'ശല്യപ്പെടുത്തരുത്', beforePrayer: 'നമസ്കാരത്തിന് മുമ്പ്', afterPrayer: 'നമസ്കാരത്തിന് ശേഷം', selectLanguage: 'ഭാഷ തിരഞ്ഞെടുക്കുക', minutes: 'മിനിറ്റ്', myMohalla: 'എന്റെ മഹല്ല', dateSelection: 'തീയതി തിരഞ്ഞെടുക്കൽ', prayerSettings: 'നമസ്കാര ക്രമീകരണം', ramadanMode: 'റമദാൻ മോഡ്', saharEndTime: 'സഹർ സമയം', today: 'ഇന്ന്', tomorrow: 'നാളെ', hijriAdjust: 'ഹിജ്‌രി തീയതി ക്രമീകരണം', mosqueAdmin: 'മസ്ജിദ് അഡ്മിൻ', adhanNotifications: 'അദാൻ അറിയിപ്പുകൾ', enableNotifications: 'അറിയിപ്പുകൾ സജീവമാക്കുക', fullScreenAlarm: 'ഫുൾ സ്ക്രീൻ അലാറം', enableAutoDnd: 'ഓട്ടോ DND സജീവമാക്കുക', activateDndBefore: 'ഇഖാമത്തിന് മുമ്പ് DND', deactivateDndAfter: 'ഇഖാമത്തിന് ശേഷം DND നിർത്തുക', enableDndPerPrayer: 'ഓരോ നമസ്കാരത്തിനും DND:', resetAutoDetect: 'ഓട്ടോ-ഡിറ്റക്ട് റീസെറ്റ്', setHomeMosque: 'നമസ്കാര സമയം മാറുമ്പോൾ അറിയിപ്പ് ലഭിക്കാൻ മസ്ജിദ് സെറ്റ് ചെയ്യുക.', openAdminPanel: 'അഡ്മിൻ പാനൽ തുറക്കുക', superAdmin: 'സൂപ്പർ അഡ്മിൻ', adjustMoonSighting: 'ചന്ദ്ര ദർശനത്തിന് അനുസരിച്ച് ക്രമീകരിക്കുക', selectDate: 'തീയതി തിരഞ്ഞെടുക്കുക', specialPrayers: 'പ്രത്യേക നമസ്കാരം', tahajjud: 'തഹജ്ജുദ്', ishraq: 'ഇശ്‌റാഖ്', saharEnd: 'സഹർ അവസാനം', iftar: 'ഇഫ്താർ', tharaweeh: 'തറാവീഹ്', specialTimingsActive: 'പ്രത്യേക സമയം സജീവം', tapEnableRamadan: 'റമദാൻ മോഡ് ഓൺ ചെയ്യുക', showSaharTime: 'സഹർ സമയം കാണിക്കുക', saharTimeEnabled: 'സഹർ സമയം ഓൺ', saharTimeVisible: 'സഹർ സമയം ദൃശ്യമാണ്', tapShowSahar: 'സഹർ സമയം കാണാൻ ടാപ്പ് ചെയ്യുക', totalMissed: 'ആകെ നഷ്ടമായത്', prayers: 'നമസ്കാരങ്ങൾ', missedQaza: 'നഷ്ടമായത് (ഖളാ)', history: 'ചരിത്രം', markPerformedPrayers: 'നിർവഹിച്ച നമസ്കാരങ്ങൾ അടയാളപ്പെടുത്തുക', selectDateHistory: 'ചരിത്രം കാണാൻ തീയതി തിരഞ്ഞെടുക്കുക', offline: 'ഓഫ്‌ലൈൻ', lastSynced: 'അവസാന സമന്വയം', online: 'ഓൺ‍ലൈൻ', login: 'ലോഗിൻ', logout: 'ലോഗൗട്ട്', save: 'സേവ്', cancel: 'റദ്ദാക്കുക', edit: 'എഡിറ്റ്', mosqueInfo: 'മസ്ജിദ് വിവരം', prayerTimes: 'നമസ്കാര സമയം', photos: 'ഫോട്ടോകൾ', searchMosques: 'മസ്ജിദ് തിരയുക...', sortByTime: 'സമയം അനുസരിച്ച്', saharFood: 'സഹർ ഭക്ഷണം', womenHall: 'വനിതാ ഹാൾ', parking: 'പാർക്കിംഗ്', ac: 'എസി', directions: 'വഴികാട്ടി', loadMore: 'കൂടുതൽ ലോഡ് ചെയ്യുക', mosquesFound: 'മസ്ജിദുകൾ കണ്ടെത്തി', noMosquesFound: 'സമീപത്ത് മസ്ജിദ് ഇല്ല', noMosquesMatch: 'ഫിൽട്ടറുമായി പൊരുത്തപ്പെടുന്നില്ല', locationRequired: 'ലൊക്കേഷൻ ആക്സസ് ആവശ്യം', enableLocation: 'ക്രമീകരണത്തിൽ സജീവമാക്കുക', selectForPrayer: 'നമസ്കാരത്തിന് തിരഞ്ഞെടുക്കുക', share: 'ഷെയർ', facilities: 'സൗകര്യങ്ങൾ', distance: 'കി.മീ', wheelchair: 'വീൽചെയർ', loadingPrayerTimes: 'നമസ്കാര സമയം ലോഡ് ചെയ്യുന്നു...', selectMosque: 'മസ്ജിദ് തിരഞ്ഞെടുക്കുക', noPrayerTimes: 'നമസ്കാര സമയം ഇല്ല', selectMosqueHint: 'മുകളിൽ ടാപ്പ് ചെയ്ത് മസ്ജിദ് തിരഞ്ഞെടുക്കുക', dndOn: 'ഓൺ', dndOff: 'ഓഫ്', dndEnableHint: 'ക്രമീകരണം → DND സജീവമാക്കുക', saharSehri: 'സഹർ അവസാനം', prayerTracker: 'നമസ്കാര ട്രാക്കർ', dayStreak: 'തുടർച്ചയായ ദിനങ്ങൾ', month: 'മാസം', total: 'ആകെ', thisWeek: 'ഈ ആഴ്ച', achievements: 'നേട്ടങ്ങൾ', showLess: 'കുറച്ച് കാണിക്കുക', showAll: 'എല്ലാം കാണിക്കുക', todaysPrayers: 'ഇന്നത്തെ നമസ്കാരങ്ങൾ', prayersCompleted: 'നമസ്കാരങ്ങൾ പൂർത്തിയായി', monthlyProgress: 'മാസ പുരോഗതി', noMosquesOnMap: 'മസ്ജിദ് കണ്ടെത്തിയില്ല', found: 'കണ്ടെത്തി', nearest: 'അടുത്തത്', facingQibla: 'ഖിബ്ല ദിശയിൽ', compass: 'കോമ്പസ്', kmToMecca: 'കി.മീ മക്കയിലേക്ക്', calibrating: 'കോമ്പസ് കാലിബ്രേറ്റ് ചെയ്യുന്നു...', select: 'തിരഞ്ഞെടുക്കുക', details: 'വിശദാംശങ്ങൾ', all: 'എല്ലാം', map: 'ഭൂപടം', account: 'അക്കൗണ്ട്', manageAccount: 'അക്കൗണ്ട് നിയന്ത്രിക്കുക', signInSync: 'ഉപകരണങ്ങളിൽ ഡാറ്റ സമന്വയിപ്പിക്കാൻ സൈൻ ഇൻ ചെയ്യുക', signInCreate: 'സൈൻ ഇൻ / അക്കൗണ്ട് ഉണ്ടാക്കുക', appearance: 'രൂപം', themeHint: 'ലൈറ്റ് ഡാർക്ക് തീം മാറ്റുക', saharTimeHint: 'നഫ്ൽ നോമ്പിന് സഹർ സമയം കാണിക്കുക', saharTime: 'സഹർ സമയം', azaanTone: 'അദാൻ ടോൺ', iqamahTone: 'ഇഖാമത്ത് ടോൺ', appDefault: 'ആപ്പ് ഡിഫോൾട്ട്', deviceDefault: 'ഉപകരണ ഡിഫോൾട്ട്', pickYourOwn: 'സ്വന്തം തിരഞ്ഞെടുക്കുക', dndPerPrayer: 'ഓരോ നമസ്കാരത്തിനും DND', preview: 'കേൾക്കുക', change: 'മാറ്റുക' };
const te: TranslationKeys = { ...en, home: 'హోమ్', nearby: 'మస్జిద్‌లు', qibla: 'ఖిబ్లా', tracker: 'ట్రాకర్', settings: 'సెట్టింగ్‌లు', nextPrayer: 'తదుపరి నమాజ్', adhan: 'అజాన్', iqamah: 'ఇఖామత్', khutbah: 'ఖుత్బా', fajr: 'ఫజ్ర్', dhuhr: 'జుహర్', jummah: 'జుమ్మా', asr: 'అస్ర్', maghrib: 'మగ్రిబ్', isha: 'ఇషా', witr: 'విత్ర్', islamicCalendar: 'ఇస్లామిక్ క్యాలెండర్', nearbyMosques: 'మస్జిద్‌లు', qiblaDirection: 'ఖిబ్లా దిశ', left: 'మిగిలింది', salah: 'సలాత్', forbiddenTimes: 'నిషిద్ధ సమయాలు', sunrise: 'సూర్యోదయం', midNoon: 'మధ్యాహ్నం', sunset: 'సూర్యాస్తమయం', location: 'ప్రదేశం', notifications: 'నోటిఫికేషన్లు', volume: 'ధ్వని', language: 'భాష', darkMode: 'డార్క్ మోడ్', dndMode: 'డిస్టర్బ్ చేయకండి', beforePrayer: 'నమాజ్‌కు ముందు', afterPrayer: 'నమాజ్ తర్వాత', selectLanguage: 'భాషను ఎంచుకోండి', minutes: 'నిమిషాలు', myMohalla: 'నా మొహల్లా', dateSelection: 'తేదీ ఎంపిక', prayerSettings: 'నమాజ్ సెట్టింగ్‌లు', ramadanMode: 'రంజాన్ మోడ్', saharEndTime: 'సహరీ సమయం', today: 'ఈరోజు', tomorrow: 'రేపు', hijriAdjust: 'హిజ్రీ తేదీ సర్దుబాటు', mosqueAdmin: 'మస్జిద్ అడ్మిన్', adhanNotifications: 'అజాన్ నోటిఫికేషన్లు', enableNotifications: 'నోటిఫికేషన్లు ప్రారంభించండి', fullScreenAlarm: 'ఫుల్ స్క్రీన్ అలారం', enableAutoDnd: 'ఆటో DND ప్రారంభించండి', activateDndBefore: 'ఇఖామత్‌కు ముందు DND', deactivateDndAfter: 'ఇఖామత్ తర్వాత DND ఆపండి', enableDndPerPrayer: 'ప్రతి నమాజ్‌కు DND:', resetAutoDetect: 'ఆటో-డిటెక్ట్ రీసెట్', setHomeMosque: 'నమాజ్ సమయాలు మారినప్పుడు నోటిఫికేషన్ పొందడానికి మస్జిద్ సెట్ చేయండి.', openAdminPanel: 'అడ్మిన్ ప్యానెల్ తెరవండి', superAdmin: 'సూపర్ అడ్మిన్', adjustMoonSighting: 'చంద్ర దర్శనం ప్రకారం సర్దుబాటు', selectDate: 'తేదీ ఎంచుకోండి', specialPrayers: 'ప్రత్యేక నమాజ్', tahajjud: 'తహజ్జుద్', ishraq: 'ఇష్‌రాక్', saharEnd: 'సహరీ ముగింపు', iftar: 'ఇఫ్తార్', tharaweeh: 'తరావీహ్', specialTimingsActive: 'ప్రత్యేక సమయాలు సక్రియం', tapEnableRamadan: 'రంజాన్ మోడ్ ఆన్ చేయండి', showSaharTime: 'సహరీ సమయం చూపించు', saharTimeEnabled: 'సహరీ సమయం ఆన్', saharTimeVisible: 'సహరీ సమయం కనిపిస్తోంది', tapShowSahar: 'సహరీ సమయం చూడటానికి ట్యాప్ చేయండి', totalMissed: 'మొత్తం తప్పినవి', prayers: 'నమాజ్‌లు', missedQaza: 'తప్పినవి (ఖజా)', history: 'చరిత్ర', markPerformedPrayers: 'చేసిన నమాజ్‌లను గుర్తించండి', selectDateHistory: 'చరిత్ర చూడటానికి తేదీ ఎంచుకోండి', offline: 'ఆఫ్‌లైన్', lastSynced: 'చివరి సమకాలీకరణ', online: 'ఆన్‌లైన్', login: 'లాగిన్', logout: 'లాగౌట్', save: 'సేవ్', cancel: 'రద్దు', edit: 'సవరించు', mosqueInfo: 'మస్జిద్ సమాచారం', prayerTimes: 'నమాజ్ సమయాలు', photos: 'ఫోటోలు', searchMosques: 'మస్జిద్ శోధించండి...', sortByTime: 'సమయం ప్రకారం', saharFood: 'సహరీ ఆహారం', womenHall: 'మహిళల హాల్', parking: 'పార్కింగ్', ac: 'ఎసి', directions: 'దిశలు', loadMore: 'మరింత లోడ్ చేయండి', mosquesFound: 'మస్జిద్‌లు కనుగొనబడ్డాయి', noMosquesFound: 'సమీపంలో మస్జిద్ లేదు', noMosquesMatch: 'ఫిల్టర్‌కు సరిపోలేదు', locationRequired: 'లొకేషన్ యాక్సెస్ అవసరం', enableLocation: 'సెట్టింగ్‌లలో ప్రారంభించండి', selectForPrayer: 'నమాజ్‌కు ఎంచుకోండి', share: 'షేర్', facilities: 'సౌకర్యాలు', distance: 'కి.మీ', wheelchair: 'వీల్ చైర్', loadingPrayerTimes: 'నమాజ్ సమయాలు లోడ్ అవుతున్నాయి...', selectMosque: 'మస్జిద్ ఎంచుకోండి', noPrayerTimes: 'నమాజ్ సమయాలు లేవు', selectMosqueHint: 'పైన ట్యాప్ చేసి మస్జిద్ ఎంచుకోండి', dndOn: 'ఆన్', dndOff: 'ఆఫ్', dndEnableHint: 'సెట్టింగ్‌లు → DND ప్రారంభించండి', saharSehri: 'సహరీ ముగింపు', prayerTracker: 'నమాజ్ ట్రాకర్', dayStreak: 'రోజుల వరుస', month: 'నెల', total: 'మొత్తం', thisWeek: 'ఈ వారం', achievements: 'సాధనలు', showLess: 'తక్కువ చూపించు', showAll: 'అన్నీ చూపించు', todaysPrayers: 'ఈరోజు నమాజ్‌లు', prayersCompleted: 'నమాజ్‌లు పూర్తయ్యాయి', monthlyProgress: 'నెలవారీ పురోగతి', noMosquesOnMap: 'మస్జిద్ కనుగొనబడలేదు', found: 'కనుగొన్నవి', nearest: 'సమీపంలో', facingQibla: 'ఖిబ్లా వైపు', compass: 'కంపాస్', kmToMecca: 'కి.మీ మక్కాకు', calibrating: 'కంపాస్ కాలిబ్రేట్ అవుతోంది...', select: 'ఎంచుకోండి', details: 'వివరాలు', all: 'అన్నీ', map: 'మ్యాప్', account: 'ఖాతా', manageAccount: 'ఖాతా నిర్వహించండి', signInSync: 'డేటా సమకాలీకరణ కోసం సైన్ ఇన్ చేయండి', signInCreate: 'సైన్ ఇన్ / ఖాతా సృష్టించండి', appearance: 'రూపం', themeHint: 'లైట్ డార్క్ థీమ్ మార్చండి', saharTimeHint: 'నఫ్ల్ ఉపవాసానికి సహరీ సమయం చూపించు', saharTime: 'సహరీ సమయం', azaanTone: 'అజాన్ టోన్', iqamahTone: 'ఇఖామత్ టోన్', appDefault: 'యాప్ డిఫాల్ట్', deviceDefault: 'పరికర డిఫాల్ట్', pickYourOwn: 'మీ సొంతం ఎంచుకోండి', dndPerPrayer: 'ప్రతి నమాజ్‌కు DND', preview: 'వినండి', change: 'మార్చండి' };
const kn: TranslationKeys = { ...en, home: 'ಹೋಮ್', nearby: 'ಮಸ್ಜಿದ್‌ಗಳು', qibla: 'ಕಿಬ್ಲಾ', tracker: 'ಟ್ರ್ಯಾಕರ್', settings: 'ಸೆಟ್ಟಿಂಗ್ಸ್', nextPrayer: 'ಮುಂದಿನ ನಮಾಜ್', adhan: 'ಅಜಾನ್', iqamah: 'ಇಖಾಮತ್', khutbah: 'ಖುತ್ಬಾ', fajr: 'ಫಜ್ರ್', dhuhr: 'ಜುಹ್ರ್', jummah: 'ಜುಮ್ಮಾ', asr: 'ಅಸ್ರ್', maghrib: 'ಮಗ್ರಿಬ್', isha: 'ಇಶಾ', witr: 'ವಿತ್ರ್', islamicCalendar: 'ಇಸ್ಲಾಮಿಕ್ ಕ್ಯಾಲೆಂಡರ್', nearbyMosques: 'ಮಸ್ಜಿದ್‌ಗಳು', qiblaDirection: 'ಕಿಬ್ಲಾ ದಿಕ್ಕು', left: 'ಉಳಿದಿದೆ', salah: 'ಸಲಾತ್', forbiddenTimes: 'ನಿಷಿದ್ಧ ಸಮಯ', sunrise: 'ಸೂರ್ಯೋದಯ', midNoon: 'ಮಧ್ಯಾಹ್ನ', sunset: 'ಸೂರ್ಯಾಸ್ತ', location: 'ಸ್ಥಳ', notifications: 'ಅಧಿಸೂಚನೆಗಳು', volume: 'ಧ್ವನಿ', language: 'ಭಾಷೆ', darkMode: 'ಡಾರ್ಕ್ ಮೋಡ್', dndMode: 'ತೊಂದರೆ ಮಾಡಬೇಡಿ', beforePrayer: 'ನಮಾಜ್‌ಗೆ ಮೊದಲು', afterPrayer: 'ನಮಾಜ್ ನಂತರ', selectLanguage: 'ಭಾಷೆ ಆಯ್ಕೆ', minutes: 'ನಿಮಿಷಗಳು', myMohalla: 'ನನ್ನ ಮೊಹಲ್ಲಾ', dateSelection: 'ದಿನಾಂಕ ಆಯ್ಕೆ', prayerSettings: 'ನಮಾಜ್ ಸೆಟ್ಟಿಂಗ್ಸ್', ramadanMode: 'ರಂಜಾನ್ ಮೋಡ್', saharEndTime: 'ಸಹರಿ ಸಮಯ', today: 'ಇಂದು', tomorrow: 'ನಾಳೆ', hijriAdjust: 'ಹಿಜ್ರಿ ದಿನಾಂಕ ಸರಿಹೊಂದಿಸಿ', mosqueAdmin: 'ಮಸ್ಜಿದ್ ಅಡ್ಮಿನ್', adhanNotifications: 'ಅಜಾನ್ ಅಧಿಸೂಚನೆಗಳು', enableNotifications: 'ಅಧಿಸೂಚನೆಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ', fullScreenAlarm: 'ಫುಲ್ ಸ್ಕ್ರೀನ್ ಅಲಾರ್ಮ್', enableAutoDnd: 'ಆಟೋ DND ಸಕ್ರಿಯಗೊಳಿಸಿ', activateDndBefore: 'ಇಖಾಮತ್‌ಗೆ ಮೊದಲು DND', deactivateDndAfter: 'ಇಖಾಮತ್ ನಂತರ DND ನಿಲ್ಲಿಸಿ', enableDndPerPrayer: 'ಪ್ರತಿ ನಮಾಜ್‌ಗೆ DND:', resetAutoDetect: 'ಆಟೋ-ಡಿಟೆಕ್ಟ್ ರೀಸೆಟ್', setHomeMosque: 'ನಮಾಜ್ ಸಮಯ ಬದಲಾದಾಗ ಅಧಿಸೂಚನೆ ಪಡೆಯಲು ಮಸ್ಜಿದ್ ಸೆಟ್ ಮಾಡಿ.', openAdminPanel: 'ಅಡ್ಮಿನ್ ಪ್ಯಾನಲ್ ತೆರೆಯಿರಿ', superAdmin: 'ಸೂಪರ್ ಅಡ್ಮಿನ್', adjustMoonSighting: 'ಚಂದ್ರ ದರ್ಶನಕ್ಕೆ ಸರಿಹೊಂದಿಸಿ', selectDate: 'ದಿನಾಂಕ ಆಯ್ಕೆ ಮಾಡಿ', specialPrayers: 'ವಿಶೇಷ ನಮಾಜ್', tahajjud: 'ತಹಜ್ಜುದ್', ishraq: 'ಇಶ್ರಾಕ್', saharEnd: 'ಸಹರಿ ಮುಕ್ತಾಯ', iftar: 'ಇಫ್ತಾರ್', tharaweeh: 'ತರಾವೀಹ್', specialTimingsActive: 'ವಿಶೇಷ ಸಮಯ ಸಕ್ರಿಯ', tapEnableRamadan: 'ರಂಜಾನ್ ಮೋಡ್ ಆನ್ ಮಾಡಿ', showSaharTime: 'ಸಹರಿ ಸಮಯ ತೋರಿಸಿ', saharTimeEnabled: 'ಸಹರಿ ಸಮಯ ಆನ್', saharTimeVisible: 'ಸಹರಿ ಸಮಯ ಕಾಣಿಸುತ್ತಿದೆ', tapShowSahar: 'ಸಹರಿ ಸಮಯ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ', totalMissed: 'ಒಟ್ಟು ತಪ್ಪಿದವು', prayers: 'ನಮಾಜ್‌ಗಳು', missedQaza: 'ತಪ್ಪಿದವು (ಖಜಾ)', history: 'ಇತಿಹಾಸ', markPerformedPrayers: 'ಮಾಡಿದ ನಮಾಜ್‌ಗಳನ್ನು ಗುರುತಿಸಿ', selectDateHistory: 'ಇತಿಹಾಸ ನೋಡಲು ದಿನಾಂಕ ಆಯ್ಕೆ ಮಾಡಿ', offline: 'ಆಫ್‌ಲೈನ್', lastSynced: 'ಕೊನೆಯ ಸಿಂಕ್', online: 'ಆನ್‌ಲೈನ್', login: 'ಲಾಗಿನ್', logout: 'ಲಾಗೌಟ್', save: 'ಉಳಿಸಿ', cancel: 'ರದ್ದುಮಾಡಿ', edit: 'ಸಂಪಾದಿಸಿ', mosqueInfo: 'ಮಸ್ಜಿದ್ ಮಾಹಿತಿ', prayerTimes: 'ನಮಾಜ್ ಸಮಯ', photos: 'ಫೋಟೋಗಳು', searchMosques: 'ಮಸ್ಜಿದ್ ಹುಡುಕಿ...', sortByTime: 'ಸಮಯದ ಪ್ರಕಾರ', saharFood: 'ಸಹರಿ ಆಹಾರ', womenHall: 'ಮಹಿಳಾ ಹಾಲ್', parking: 'ಪಾರ್ಕಿಂಗ್', ac: 'ಎಸಿ', directions: 'ದಿಕ್ಕುಗಳು', loadMore: 'ಇನ್ನಷ್ಟು ಲೋಡ್ ಮಾಡಿ', mosquesFound: 'ಮಸ್ಜಿದ್‌ಗಳು ಕಂಡುಬಂದವು', noMosquesFound: 'ಸಮೀಪದಲ್ಲಿ ಮಸ್ಜಿದ್ ಇಲ್ಲ', noMosquesMatch: 'ಫಿಲ್ಟರ್‌ಗೆ ಹೊಂದಿಕೆಯಾಗಿಲ್ಲ', locationRequired: 'ಲೊಕೇಶನ್ ಆಕ್ಸೆಸ್ ಅಗತ್ಯ', enableLocation: 'ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಸಕ್ರಿಯಗೊಳಿಸಿ', selectForPrayer: 'ನಮಾಜ್‌ಗೆ ಆಯ್ಕೆ ಮಾಡಿ', share: 'ಹಂಚಿಕೊಳ್ಳಿ', facilities: 'ಸೌಲಭ್ಯಗಳು', distance: 'ಕಿ.ಮೀ', wheelchair: 'ಗಾಲಿಕುರ್ಚಿ', loadingPrayerTimes: 'ನಮಾಜ್ ಸಮಯ ಲೋಡ್ ಆಗುತ್ತಿದೆ...', selectMosque: 'ಮಸ್ಜಿದ್ ಆಯ್ಕೆ ಮಾಡಿ', noPrayerTimes: 'ನಮಾಜ್ ಸಮಯ ಇಲ್ಲ', selectMosqueHint: 'ಮೇಲೆ ಟ್ಯಾಪ್ ಮಾಡಿ ಮಸ್ಜಿದ್ ಆಯ್ಕೆ ಮಾಡಿ', dndOn: 'ಆನ್', dndOff: 'ಆಫ್', dndEnableHint: 'ಸೆಟ್ಟಿಂಗ್ಸ್ → DND ಸಕ್ರಿಯಗೊಳಿಸಿ', saharSehri: 'ಸಹರಿ ಮುಕ್ತಾಯ', prayerTracker: 'ನಮಾಜ್ ಟ್ರ್ಯಾಕರ್', dayStreak: 'ಸತತ ದಿನಗಳು', month: 'ತಿಂಗಳು', total: 'ಒಟ್ಟು', thisWeek: 'ಈ ವಾರ', achievements: 'ಸಾಧನೆಗಳು', showLess: 'ಕಡಿಮೆ ತೋರಿಸಿ', showAll: 'ಎಲ್ಲಾ ತೋರಿಸಿ', todaysPrayers: 'ಇಂದಿನ ನಮಾಜ್‌ಗಳು', prayersCompleted: 'ನಮಾಜ್‌ಗಳು ಪೂರ್ಣವಾಗಿವೆ', monthlyProgress: 'ಮಾಸಿಕ ಪ್ರಗತಿ', noMosquesOnMap: 'ಮಸ್ಜಿದ್ ಕಂಡುಬಂದಿಲ್ಲ', found: 'ಕಂಡುಬಂದವು', nearest: 'ಸಮೀಪದಲ್ಲಿ', facingQibla: 'ಕಿಬ್ಲಾ ಕಡೆ', compass: 'ಕಂಪಾಸ್', kmToMecca: 'ಕಿ.ಮೀ ಮಕ್ಕಾಗೆ', calibrating: 'ಕಂಪಾಸ್ ಕ್ಯಾಲಿಬ್ರೇಟ್ ಆಗುತ್ತಿದೆ...', select: 'ಆಯ್ಕೆ ಮಾಡಿ', details: 'ವಿವರಗಳು', all: 'ಎಲ್ಲಾ', map: 'ನಕ್ಷೆ', account: 'ಖಾತೆ', manageAccount: 'ಖಾತೆ ನಿರ್ವಹಿಸಿ', signInSync: 'ಡೇಟಾ ಸಿಂಕ್ ಮಾಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ', signInCreate: 'ಸೈನ್ ಇನ್ / ಖಾತೆ ರಚಿಸಿ', appearance: 'ನೋಟ', themeHint: 'ಲೈಟ್ ಡಾರ್ಕ್ ಥೀಮ್ ಬದಲಿಸಿ', saharTimeHint: 'ನಫ್ಲ್ ಉಪವಾಸಕ್ಕೆ ಸಹರಿ ಸಮಯ ತೋರಿಸಿ', saharTime: 'ಸಹರಿ ಸಮಯ', azaanTone: 'ಅಜಾನ್ ಟೋನ್', iqamahTone: 'ಇಖಾಮತ್ ಟೋನ್', appDefault: 'ಆ್ಯಪ್ ಡಿಫಾಲ್ಟ್', deviceDefault: 'ಸಾಧನ ಡಿಫಾಲ್ಟ್', pickYourOwn: 'ನಿಮ್ಮದೇ ಆಯ್ಕೆ ಮಾಡಿ', dndPerPrayer: 'ಪ್ರತಿ ನಮಾಜ್‌ಗೆ DND', preview: 'ಕೇಳಿ', change: 'ಬದಲಿಸಿ' };
const bn: TranslationKeys = { ...en, home: 'হোম', nearby: 'মসজিদসমূহ', qibla: 'কিবলা', tracker: 'ট্র্যাকার', settings: 'সেটিংস', nextPrayer: 'পরবর্তী নামাজ', adhan: 'আজান', iqamah: 'ইকামত', khutbah: 'খুতবা', fajr: 'ফজর', dhuhr: 'জোহর', jummah: 'জুমা', asr: 'আসর', maghrib: 'মাগরিব', isha: 'ইশা', witr: 'বিতর', islamicCalendar: 'ইসলামিক ক্যালেন্ডার', nearbyMosques: 'মসজিদসমূহ', qiblaDirection: 'কিবলা দিক', left: 'বাকি', salah: 'সালাত', forbiddenTimes: 'নিষিদ্ধ সময়', sunrise: 'সূর্যোদয়', midNoon: 'দুপুর', sunset: 'সূর্যাস্ত', location: 'অবস্থান', notifications: 'বিজ্ঞপ্তি', volume: 'শব্দ', language: 'ভাষা', darkMode: 'ডার্ক মোড', dndMode: 'বিরক্ত করবেন না', beforePrayer: 'নামাজের আগে', afterPrayer: 'নামাজের পরে', selectLanguage: 'ভাষা নির্বাচন', minutes: 'মিনিট', myMohalla: 'আমার মহল্লা', dateSelection: 'তারিখ নির্বাচন', prayerSettings: 'নামাজ সেটিংস', ramadanMode: 'রমজান মোড', saharEndTime: 'সেহরি সময়', today: 'আজ', tomorrow: 'আগামীকাল', hijriAdjust: 'হিজরি তারিখ সমন্বয়', mosqueAdmin: 'মসজিদ অ্যাডমিন', adhanNotifications: 'আজান বিজ্ঞপ্তি', enableNotifications: 'বিজ্ঞপ্তি সক্রিয় করুন', fullScreenAlarm: 'ফুল স্ক্রিন অ্যালার্ম', enableAutoDnd: 'অটো DND সক্রিয় করুন', activateDndBefore: 'ইকামতের আগে DND', deactivateDndAfter: 'ইকামতের পরে DND বন্ধ', enableDndPerPrayer: 'প্রতি নামাজে DND:', resetAutoDetect: 'অটো-ডিটেক্ট রিসেট', setHomeMosque: 'নামাজের সময় পরিবর্তনের বিজ্ঞপ্তি পেতে মসজিদ সেট করুন।', openAdminPanel: 'অ্যাডমিন প্যানেল খুলুন', superAdmin: 'সুপার অ্যাডমিন', adjustMoonSighting: 'চাঁদ দেখার সাথে সমন্বয় করুন', selectDate: 'তারিখ নির্বাচন করুন', specialPrayers: 'বিশেষ নামাজ', tahajjud: 'তাহাজ্জুদ', ishraq: 'ইশরাক', saharEnd: 'সেহরি শেষ', iftar: 'ইফতার', tharaweeh: 'তারাবীহ', specialTimingsActive: 'বিশেষ সময় সক্রিয়', tapEnableRamadan: 'রমজান মোড চালু করুন', showSaharTime: 'সেহরি সময় দেখান', saharTimeEnabled: 'সেহরি সময় চালু', saharTimeVisible: 'সেহরি সময় দেখা যাচ্ছে', tapShowSahar: 'সেহরি সময় দেখতে ট্যাপ করুন', totalMissed: 'মোট মিস হয়েছে', prayers: 'নামাজসমূহ', missedQaza: 'মিস হয়েছে (কাজা)', history: 'ইতিহাস', markPerformedPrayers: 'পড়া নামাজ চিহ্নিত করুন', selectDateHistory: 'ইতিহাস দেখতে তারিখ নির্বাচন করুন', offline: 'অফলাইন', lastSynced: 'সর্বশেষ সিংক', online: 'অনলাইন', login: 'লগইন', logout: 'লগআউট', save: 'সেভ', cancel: 'বাতিল', edit: 'সম্পাদনা', mosqueInfo: 'মসজিদ তথ্য', prayerTimes: 'নামাজের সময়', photos: 'ছবি', searchMosques: 'মসজিদ খুঁজুন...', sortByTime: 'সময় অনুসারে', saharFood: 'সেহরি খাবার', womenHall: 'মহিলা হল', parking: 'পার্কিং', ac: 'এসি', directions: 'দিকনির্দেশ', loadMore: 'আরো লোড করুন', mosquesFound: 'মসজিদ পাওয়া গেছে', noMosquesFound: 'নিকটে মসজিদ নেই', noMosquesMatch: 'ফিল্টারের সাথে মিলছে না', locationRequired: 'লোকেশন অ্যাক্সেস প্রয়োজন', enableLocation: 'সেটিংসে সক্রিয় করুন', selectForPrayer: 'নামাজের জন্য নির্বাচন করুন', share: 'শেয়ার', facilities: 'সুবিধাসমূহ', distance: 'কি.মি', wheelchair: 'হুইলচেয়ার', loadingPrayerTimes: 'নামাজের সময় লোড হচ্ছে...', selectMosque: 'মসজিদ নির্বাচন করুন', noPrayerTimes: 'নামাজের সময় নেই', selectMosqueHint: 'উপরে ট্যাপ করে মসজিদ নির্বাচন করুন', dndOn: 'চালু', dndOff: 'বন্ধ', dndEnableHint: 'সেটিংস → DND সক্রিয় করুন', saharSehri: 'সেহরি শেষ', prayerTracker: 'নামাজ ট্র্যাকার', dayStreak: 'ধারাবাহিক দিন', month: 'মাস', total: 'মোট', thisWeek: 'এই সপ্তাহ', achievements: 'অর্জন', showLess: 'কম দেখান', showAll: 'সব দেখান', todaysPrayers: 'আজকের নামাজ', prayersCompleted: 'নামাজ সম্পন্ন', monthlyProgress: 'মাসিক অগ্রগতি', noMosquesOnMap: 'মসজিদ পাওয়া যায়নি', found: 'পাওয়া গেছে', nearest: 'নিকটতম', facingQibla: 'কিবলার দিকে', compass: 'কম্পাস', kmToMecca: 'কি.মি মক্কায়', calibrating: 'কম্পাস ক্যালিব্রেট হচ্ছে...', select: 'নির্বাচন', details: 'বিবরণ', all: 'সব', map: 'মানচিত্র', account: 'অ্যাকাউন্ট', manageAccount: 'অ্যাকাউন্ট পরিচালনা', signInSync: 'ডিভাইসে ডেটা সিংক করতে সাইন ইন করুন', signInCreate: 'সাইন ইন / অ্যাকাউন্ট তৈরি', appearance: 'চেহারা', themeHint: 'লাইট ডার্ক থিম পরিবর্তন', saharTimeHint: 'নফল রোজার জন্য সেহরি সময় দেখান', saharTime: 'সেহরি সময়', azaanTone: 'আজান টোন', iqamahTone: 'ইকামত টোন', appDefault: 'অ্যাপ ডিফল্ট', deviceDefault: 'ডিভাইস ডিফল্ট', pickYourOwn: 'নিজের পছন্দ করুন', dndPerPrayer: 'প্রতি নামাজে DND', preview: 'শুনুন', change: 'পরিবর্তন' };
const gu: TranslationKeys = { ...en, home: 'હોમ', nearby: 'મસ્જિદો', qibla: 'કિબલા', tracker: 'ટ્રેકર', settings: 'સેટિંગ્સ', nextPrayer: 'આગામી નમાઝ', adhan: 'અઝાન', iqamah: 'ઇકામત', khutbah: 'ખુત્બા', fajr: 'ફજર', dhuhr: 'ઝોહર', jummah: 'જુમ્મા', asr: 'અસર', maghrib: 'મગરિબ', isha: 'ઈશા', witr: 'વિત્ર', islamicCalendar: 'ઇસ્લામિક કૅલેન્ડર', nearbyMosques: 'મસ્જિદો', qiblaDirection: 'કિબલા દિશા', left: 'બાકી', salah: 'સલાત', forbiddenTimes: 'નિષિદ્ધ સમય', sunrise: 'સૂર્યોદય', midNoon: 'બપોર', sunset: 'સૂર્યાસ્ત', location: 'સ્થાન', notifications: 'સૂચનાઓ', volume: 'ધ્વનિ', language: 'ભાષા', darkMode: 'ડાર્ક મોડ', dndMode: 'ખલેલ ન પાડો', beforePrayer: 'નમાઝ પહેલાં', afterPrayer: 'નમાઝ પછી', selectLanguage: 'ભાષા પસંદ કરો', minutes: 'મિનિટ', myMohalla: 'મારું મોહલ્લો', dateSelection: 'તારીખ પસંદગી', prayerSettings: 'નમાઝ સેટિંગ્સ', ramadanMode: 'રમઝાન મોડ', saharEndTime: 'સહરી સમય', today: 'આજે', tomorrow: 'આવતીકાલે', hijriAdjust: 'હિજરી તારીખ સમાયોજન', mosqueAdmin: 'મસ્જિદ ઍડમિન', adhanNotifications: 'અઝાન સૂચનાઓ', enableNotifications: 'સૂચનાઓ ચાલુ કરો', fullScreenAlarm: 'ફુલ સ્ક્રીન એલાર્મ', enableAutoDnd: 'ઓટો DND ચાલુ કરો', activateDndBefore: 'ઇકામત પહેલાં DND', deactivateDndAfter: 'ઇકામત પછી DND બંધ', enableDndPerPrayer: 'દરેક નમાઝ માટે DND:', resetAutoDetect: 'ઓટો-ડિટેક્ટ રીસેટ', setHomeMosque: 'નમાઝ સમય બદલાય ત્યારે સૂચના મેળવવા મસ્જિદ સેટ કરો.', openAdminPanel: 'ઍડમિન પેનલ ખોલો', superAdmin: 'સુપર ઍડમિન', adjustMoonSighting: 'ચંદ્ર દર્શન પ્રમાણે સમાયોજન', selectDate: 'તારીખ પસંદ કરો', specialPrayers: 'વિશેષ નમાઝ', tahajjud: 'તહજ્જુદ', ishraq: 'ઇશરાક', saharEnd: 'સહરી સમાપ્ત', iftar: 'ઈફ્તાર', tharaweeh: 'તરાવીહ', specialTimingsActive: 'વિશેષ સમય સક્રિય', tapEnableRamadan: 'રમઝાન મોડ ચાલુ કરો', showSaharTime: 'સહરી સમય બતાવો', saharTimeEnabled: 'સહરી સમય ચાલુ', saharTimeVisible: 'સહરી સમય દેખાય છે', tapShowSahar: 'સહરી સમય જોવા ટૅપ કરો', totalMissed: 'કુલ ચૂકેલી', prayers: 'નમાઝો', missedQaza: 'ચૂકેલી (કઝા)', history: 'ઇતિહાસ', markPerformedPrayers: 'પઢેલી નમાઝ ચિહ્નિત કરો', selectDateHistory: 'ઇતિહાસ જોવા તારીખ પસંદ કરો', offline: 'ઑફલાઇન', lastSynced: 'છેલ્લી સિંક', online: 'ઑનલાઇન', login: 'લૉગિન', logout: 'લૉગઆઉટ', save: 'સેવ', cancel: 'રદ', edit: 'સંપાદન', mosqueInfo: 'મસ્જિદ માહિતી', prayerTimes: 'નમાઝ સમય', photos: 'ફોટા', searchMosques: 'મસ્જિદ શોધો...', sortByTime: 'સમય પ્રમાણે', saharFood: 'સહરી ભોજન', womenHall: 'મહિલા હૉલ', parking: 'પાર્કિંગ', ac: 'એસી', directions: 'દિશાઓ', loadMore: 'વધુ લોડ કરો', mosquesFound: 'મસ્જિદો મળી', noMosquesFound: 'નજીકમાં મસ્જિદ નથી', noMosquesMatch: 'ફિલ્ટર સાથે મેળ ખાતું નથી', locationRequired: 'લોકેશન ઍક્સેસ જરૂરી', enableLocation: 'સેટિંગ્સમાં ચાલુ કરો', selectForPrayer: 'નમાઝ માટે પસંદ કરો', share: 'શેર', facilities: 'સુવિધાઓ', distance: 'કિ.મી', wheelchair: 'વ્હીલચેર', loadingPrayerTimes: 'નમાઝ સમય લોડ થઈ રહ્યો છે...', selectMosque: 'મસ્જિદ પસંદ કરો', noPrayerTimes: 'નમાઝ સમય ઉપલબ્ધ નથી', selectMosqueHint: 'ઉપર ટૅપ કરી મસ્જિદ પસંદ કરો', dndOn: 'ચાલુ', dndOff: 'બંધ', dndEnableHint: 'સેટિંગ્સ → DND ચાલુ કરો', saharSehri: 'સહરી સમાપ્ત', prayerTracker: 'નમાઝ ટ્રેકર', dayStreak: 'સતત દિવસો', month: 'મહિનો', total: 'કુલ', thisWeek: 'આ અઠવાડિયું', achievements: 'ઉપલબ્ધિઓ', showLess: 'ઓછું બતાવો', showAll: 'બધું બતાવો', todaysPrayers: 'આજની નમાઝો', prayersCompleted: 'નમાઝો પૂર્ણ', monthlyProgress: 'માસિક પ્રગતિ', noMosquesOnMap: 'મસ્જિદ મળી નથી', found: 'મળી', nearest: 'નજીકનું', facingQibla: 'કિબલા તરફ', compass: 'કંપાસ', kmToMecca: 'કિ.મી મક્કા', calibrating: 'કંપાસ કેલિબ્રેટ થઈ રહ્યું છે...', select: 'પસંદ કરો', details: 'વિગતો', all: 'બધું', map: 'નકશો', account: 'ખાતું', manageAccount: 'ખાતું મેનેજ કરો', signInSync: 'ડિવાઇસ પર ડેટા સિંક કરવા સાઈન ઇન', signInCreate: 'સાઈન ઇન / ખાતું બનાવો', appearance: 'દેખાવ', themeHint: 'લાઇટ ડાર્ક થીમ બદલો', saharTimeHint: 'નફ્લ રોઝા માટે સહરી સમય બતાવો', saharTime: 'સહરી સમય', azaanTone: 'અઝાન ટોન', iqamahTone: 'ઇકામત ટોન', appDefault: 'ઍપ ડિફૉલ્ટ', deviceDefault: 'ડિવાઇસ ડિફૉલ્ટ', pickYourOwn: 'તમારું પોતાનું પસંદ કરો', dndPerPrayer: 'દરેક નમાઝ માટે DND', preview: 'સાંભળો', change: 'બદલો' };
const mr: TranslationKeys = { ...en, home: 'मुख्यपृष्ठ', nearby: 'मशिदी', qibla: 'किबला', tracker: 'ट्रॅकर', settings: 'सेटिंग्ज', nextPrayer: 'पुढील नमाज', adhan: 'अजान', iqamah: 'इकामत', khutbah: 'खुत्बा', fajr: 'फज्र', dhuhr: 'झोहर', jummah: 'जुम्मा', asr: 'अस्र', maghrib: 'मगरिब', isha: 'इशा', witr: 'वित्र', islamicCalendar: 'इस्लामी दिनदर्शिका', nearbyMosques: 'मशिदी', qiblaDirection: 'किबला दिशा', left: 'बाकी', salah: 'सलात', forbiddenTimes: 'निषिद्ध वेळा', sunrise: 'सूर्योदय', midNoon: 'दुपार', sunset: 'सूर्यास्त', location: 'स्थान', notifications: 'सूचना', volume: 'आवाज', language: 'भाषा', darkMode: 'डार्क मोड', dndMode: 'त्रास देऊ नका', beforePrayer: 'नमाज आधी', afterPrayer: 'नमाज नंतर', selectLanguage: 'भाषा निवडा', minutes: 'मिनिटे', myMohalla: 'माझे मोहल्ला', dateSelection: 'तारीख निवड', prayerSettings: 'नमाज सेटिंग्ज', ramadanMode: 'रमजान मोड', saharEndTime: 'सहरी वेळ', today: 'आज', tomorrow: 'उद्या', hijriAdjust: 'हिजरी तारीख समायोजन', mosqueAdmin: 'मशीद ॲडमिन', adhanNotifications: 'अजान सूचना', enableNotifications: 'सूचना सुरू करा', fullScreenAlarm: 'फुल स्क्रीन अलार्म', enableAutoDnd: 'ऑटो DND सुरू करा', activateDndBefore: 'इकामत आधी DND', deactivateDndAfter: 'इकामत नंतर DND बंद', enableDndPerPrayer: 'प्रत्येक नमाजसाठी DND:', resetAutoDetect: 'ऑटो-डिटेक्ट रीसेट', setHomeMosque: 'नमाज वेळ बदलल्यावर सूचना मिळण्यासाठी मशीद सेट करा.', openAdminPanel: 'ॲडमिन पॅनेल उघडा', superAdmin: 'सुपर ॲडमिन', adjustMoonSighting: 'चंद्रदर्शनानुसार समायोजन', selectDate: 'तारीख निवडा', specialPrayers: 'विशेष नमाज', tahajjud: 'तहज्जुद', ishraq: 'इश्राक', saharEnd: 'सहरी संपली', iftar: 'इफ्तार', tharaweeh: 'तरावीह', specialTimingsActive: 'विशेष वेळा सक्रिय', tapEnableRamadan: 'रमजान मोड चालू करा', showSaharTime: 'सहरी वेळ दाखवा', saharTimeEnabled: 'सहरी वेळ चालू', saharTimeVisible: 'सहरी वेळ दिसत आहे', tapShowSahar: 'सहरी वेळ पाहण्यासाठी टॅप करा', totalMissed: 'एकूण चुकलेले', prayers: 'नमाज', missedQaza: 'चुकलेले (कजा)', history: 'इतिहास', markPerformedPrayers: 'पढलेल्या नमाज चिन्हांकित करा', selectDateHistory: 'इतिहास पाहण्यासाठी तारीख निवडा', offline: 'ऑफलाइन', lastSynced: 'शेवटचे सिंक', online: 'ऑनलाइन', login: 'लॉगिन', logout: 'लॉगआउट', save: 'जतन', cancel: 'रद्द', edit: 'संपादन', mosqueInfo: 'मशीद माहिती', prayerTimes: 'नमाज वेळा', photos: 'फोटो', searchMosques: 'मशीद शोधा...', sortByTime: 'वेळेनुसार', saharFood: 'सहरी जेवण', womenHall: 'महिला हॉल', parking: 'पार्किंग', ac: 'एसी', directions: 'दिशा', loadMore: 'अधिक लोड करा', mosquesFound: 'मशिदी सापडल्या', noMosquesFound: 'जवळपास मशीद नाही', noMosquesMatch: 'फिल्टरशी जुळत नाही', locationRequired: 'लोकेशन ॲक्सेस आवश्यक', enableLocation: 'सेटिंग्जमध्ये सक्रिय करा', selectForPrayer: 'नमाजसाठी निवडा', share: 'शेअर', facilities: 'सुविधा', distance: 'कि.मी', wheelchair: 'व्हीलचेअर', loadingPrayerTimes: 'नमाज वेळ लोड होत आहे...', selectMosque: 'मशीद निवडा', noPrayerTimes: 'नमाज वेळ उपलब्ध नाही', selectMosqueHint: 'वर टॅप करून मशीद निवडा', dndOn: 'चालू', dndOff: 'बंद', dndEnableHint: 'सेटिंग्ज → DND सक्रिय करा', saharSehri: 'सहरी संपली', prayerTracker: 'नमाज ट्रॅकर', dayStreak: 'सलग दिवस', month: 'महिना', total: 'एकूण', thisWeek: 'हा आठवडा', achievements: 'उपलब्ध्या', showLess: 'कमी दाखवा', showAll: 'सर्व दाखवा', todaysPrayers: 'आजचे नमाज', prayersCompleted: 'नमाज पूर्ण', monthlyProgress: 'मासिक प्रगती', noMosquesOnMap: 'मशीद सापडली नाही', found: 'सापडल्या', nearest: 'जवळचे', facingQibla: 'किबला दिशेने', compass: 'कंपास', kmToMecca: 'कि.मी मक्का', calibrating: 'कंपास कॅलिब्रेट होत आहे...', select: 'निवडा', details: 'तपशील', all: 'सर्व', map: 'नकाशा', account: 'खाते', manageAccount: 'खाते व्यवस्थापन', signInSync: 'डिव्हाइसवर डेटा सिंक करण्यासाठी साइन इन', signInCreate: 'साइन इन / खाते तयार करा', appearance: 'रूप', themeHint: 'लाइट डार्क थीम बदला', saharTimeHint: 'नफ्ल रोझासाठी सहरी वेळ दाखवा', saharTime: 'सहरी वेळ', azaanTone: 'अजान टोन', iqamahTone: 'इकामत टोन', appDefault: 'ॲप डिफॉल्ट', deviceDefault: 'डिव्हाइस डिफॉल्ट', pickYourOwn: 'तुमचे स्वतःचे निवडा', dndPerPrayer: 'प्रत्येक नमाजसाठी DND', preview: 'ऐका', change: 'बदला' };

export const translations: Record<Language, TranslationKeys> = { en, hi, ur, ta, ml, te, kn, bn, gu, mr };
