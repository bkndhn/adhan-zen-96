import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAppSettings } from '../hooks/useAppSettings';

interface IslamicCalendarScreenProps {
    onBack: () => void;
}

interface CalendarDay {
    gregorianDay: number;
    gregorianMonth: number;
    gregorianYear: number;
    hijriDay: number;
    hijriMonth: string;
    hijriYear: string;
    dayOfWeek: string;
    isImportant: boolean;
    eventName?: string;
}

export const IslamicCalendarScreen = ({ onBack }: IslamicCalendarScreenProps) => {
    const { colors, isDark } = useTheme();
    const { t } = useLanguage();
    const { hijriAdjustment } = useAppSettings();

    const [currentDate, setCurrentDate] = useState(new Date());
    const [days, setDays] = useState<CalendarDay[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [hijriMonthStr, setHijriMonthStr] = useState('');

    useEffect(() => {
        fetchMonthData(currentDate);
    }, [currentDate, hijriAdjustment]);

    const fetchMonthData = async (date: Date) => {
        setIsLoading(true);
        try {
            const m = date.getMonth() + 1; // 1-12
            const y = date.getFullYear();

            const response = await fetch(`https://api.aladhan.com/v1/gToHCalendar/${m}/${y}?adjustment=${hijriAdjustment}`);
            const data = await response.json();

            if (data.code === 200 && data.data) {
                const parsedDays: CalendarDay[] = data.data.map((d: any) => {
                    const hDay = parseInt(d.hijri.day, 10);
                    const hMonth = d.hijri.month.number; // 1-12

                    // Highlight important events
                    let isImportant = false;
                    let eventName = '';

                    if (hMonth === 9 && hDay === 1) { isImportant = true; eventName = 'Start of Ramadan'; }
                    else if (hMonth === 10 && hDay === 1) { isImportant = true; eventName = 'Eid al-Fitr'; }
                    else if (hMonth === 12 && hDay === 10) { isImportant = true; eventName = 'Eid al-Adha'; }
                    else if (hMonth === 1 && hDay === 10) { isImportant = true; eventName = 'Ashura'; }
                    else if (hMonth === 12 && hDay === 9) { isImportant = true; eventName = 'Day of Arafah'; }

                    return {
                        gregorianDay: parseInt(d.gregorian.day, 10),
                        gregorianMonth: m,
                        gregorianYear: y,
                        hijriDay: hDay,
                        hijriMonth: d.hijri.month.en,
                        hijriYear: d.hijri.year,
                        dayOfWeek: d.gregorian.weekday.en,
                        isImportant,
                        eventName
                    };
                });

                setDays(parsedDays);
                if (parsedDays.length > 15) {
                    setHijriMonthStr(`${parsedDays[15].hijriMonth} ${parsedDays[15].hijriYear}`);
                }
            }
        } catch (error) {
            console.error('Failed to fetch calendar data:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const changeMonth = (offset: number) => {
        const newDate = new Date(currentDate);
        newDate.setMonth(newDate.getMonth() + offset);
        setCurrentDate(newDate);
    };

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const gregorianTitle = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

    // Compute padding for grid
    const startDayIndex = days.length > 0 ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].indexOf(days[0].dayOfWeek) : 0;

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: '#3b82f6' }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={{ color: '#fff', fontSize: 24 }}>←</Text>
                </TouchableOpacity>
                <View style={{ alignItems: 'center' }}>
                    <Text style={styles.headerTitle}>Islamic Calendar</Text>
                    {hijriMonthStr ? <Text style={styles.hijriTitle}>{hijriMonthStr}</Text> : null}
                </View>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.monthSelector}>
                <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.arrowBtn}>
                    <Text style={{ fontSize: 20, color: colors.text }}>◀</Text>
                </TouchableOpacity>
                <Text style={[styles.monthText, { color: colors.text }]}>{gregorianTitle}</Text>
                <TouchableOpacity onPress={() => changeMonth(1)} style={styles.arrowBtn}>
                    <Text style={{ fontSize: 20, color: colors.text }}>▶</Text>
                </TouchableOpacity>
            </View>

            {isLoading ? (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color="#3b82f6" />
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.content}>

                    <View style={styles.weekDays}>
                        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                            <Text key={i} style={[styles.weekDayText, { color: colors.textMuted }]}>{d}</Text>
                        ))}
                    </View>

                    <View style={styles.grid}>
                        {/* Paddings */}
                        {Array.from({ length: startDayIndex >= 0 ? startDayIndex : 0 }).map((_, i) => (
                            <View key={`pad-${i}`} style={styles.dayCellEmpty} />
                        ))}

                        {/* Days */}
                        {days.map((day, idx) => {
                            const isToday = day.gregorianDay === new Date().getDate() && day.gregorianMonth === new Date().getMonth() + 1 && day.gregorianYear === new Date().getFullYear();

                            return (
                                <View key={idx} style={[
                                    styles.dayCell,
                                    { backgroundColor: isDark ? colors.surfaceElevated : '#fff' },
                                    isToday && { borderColor: '#3b82f6', borderWidth: 2 },
                                    day.isImportant && { backgroundColor: '#fef3c7', borderColor: '#fde68a', borderWidth: 1 }
                                ]}>
                                    <Text style={[styles.hijriDayText, { color: day.isImportant ? '#d97706' : colors.text }]}>{day.hijriDay}</Text>
                                    <Text style={[styles.gregorianDayText, { color: colors.textMuted }]}>{day.gregorianDay}</Text>
                                </View>
                            );
                        })}
                    </View>

                    {/* Important Events Legend */}
                    {days.some(d => d.isImportant) && (
                        <View style={[styles.eventsCard, { backgroundColor: colors.surface }]}>
                            <Text style={[styles.eventsTitle, { color: colors.text }]}>Important Dates this Month</Text>
                            {days.filter(d => d.isImportant).map((d, idx) => (
                                <View key={idx} style={styles.eventRow}>
                                    <Text style={styles.eventDot}>🔸</Text>
                                    <View>
                                        <Text style={[styles.eventName, { color: '#d97706' }]}>{d.eventName}</Text>
                                        <Text style={[styles.eventDate, { color: colors.textSecondary }]}>{d.hijriDay} {d.hijriMonth} ({d.gregorianDay} {monthNames[d.gregorianMonth - 1]})</Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}

                    <View style={{ height: 40 }} />
                </ScrollView>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 20,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    backBtn: { padding: 5 },
    headerTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
    hijriTitle: { fontSize: 13, color: '#dbeafe', marginTop: 2, fontWeight: '600' },

    monthSelector: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
    },
    monthText: { fontSize: 18, fontWeight: '700' },
    arrowBtn: { padding: 10 },

    content: { padding: 16 },

    weekDays: {
        flexDirection: 'row',
        marginVertical: 10,
    },
    weekDayText: {
        flex: 1,
        textAlign: 'center',
        fontWeight: '700',
        fontSize: 13,
    },

    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        justifyContent: 'center'
    },
    dayCellEmpty: {
        width: '13%',
        aspectRatio: 1,
    },
    dayCell: {
        width: '13%',
        aspectRatio: 0.9,
        borderRadius: 12,
        padding: 6,
        justifyContent: 'space-between',
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
    },
    hijriDayText: {
        fontSize: 18,
        fontWeight: '700',
        textAlign: 'center',
    },
    gregorianDayText: {
        fontSize: 10,
        textAlign: 'right',
        marginTop: 'auto',
    },

    eventsCard: {
        marginTop: 24,
        padding: 20,
        borderRadius: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    eventsTitle: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 16,
    },
    eventRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    eventDot: {
        fontSize: 12,
        marginRight: 12,
        marginTop: 2,
    },
    eventName: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 2,
    },
    eventDate: {
        fontSize: 13,
    }
});
