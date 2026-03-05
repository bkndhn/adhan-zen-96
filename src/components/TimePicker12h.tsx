import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    Modal, ScrollView,
} from 'react-native';

/**
 * Convert 24h "HH:MM" string to 12h components
 */
function parse24hTo12h(time: string): { hour: number; minute: number; ampm: 'AM' | 'PM' } {
    if (!time || !time.includes(':')) return { hour: 12, minute: 0, ampm: 'AM' };
    const parts = time.split(':').map(Number);
    let h = parts[0] || 0;
    const m = parts[1] || 0;
    const ampm: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return { hour: h, minute: m, ampm };
}

/**
 * Convert 12h components to 24h "H:MM" string
 */
function to24hString(hour: number, minute: number, ampm: 'AM' | 'PM'): string {
    let h24 = hour;
    if (ampm === 'AM' && hour === 12) h24 = 0;
    else if (ampm === 'PM' && hour !== 12) h24 = hour + 12;
    return `${h24}:${minute < 10 ? '0' + minute : minute}`;
}

/**
 * Format a 24h "HH:MM" to display "H:MM AM/PM"
 */
function formatDisplay(time: string): string {
    if (!time) return 'Set Time';
    const { hour, minute, ampm } = parse24hTo12h(time);
    return `${hour}:${minute < 10 ? '0' + minute : minute} ${ampm}`;
}

interface TimePicker12hProps {
    value: string;          // 24h format "HH:MM"
    onChange: (time: string) => void;  // returns 24h format
    label?: string;
    colors?: any;
}

export const TimePicker12h = ({ value, onChange, label, colors }: TimePicker12hProps) => {
    const [showPicker, setShowPicker] = useState(false);
    const parsed = parse24hTo12h(value);
    const [selectedHour, setSelectedHour] = useState(parsed.hour);
    const [selectedMinute, setSelectedMinute] = useState(parsed.minute);
    const [selectedAmPm, setSelectedAmPm] = useState<'AM' | 'PM'>(parsed.ampm);

    const openPicker = () => {
        const p = parse24hTo12h(value);
        setSelectedHour(p.hour);
        setSelectedMinute(p.minute);
        setSelectedAmPm(p.ampm);
        setShowPicker(true);
    };

    const handleConfirm = () => {
        const result = to24hString(selectedHour, selectedMinute, selectedAmPm);
        onChange(result);
        setShowPicker(false);
    };

    const handleClear = () => {
        onChange('');
        setShowPicker(false);
    };

    const displayText = formatDisplay(value);
    const hasValue = !!value;

    const bgColor = colors?.inputBg || '#fff';
    const textColor = colors?.inputText || '#1f2937';
    const borderColor = colors?.inputBorder || '#d1d5db';
    const primaryColor = colors?.primary || '#059669';
    const surfaceBg = colors?.surface || '#fff';
    const mutedText = colors?.textMuted || '#9ca3af';

    return (
        <>
            <TouchableOpacity
                onPress={openPicker}
                activeOpacity={0.7}
                style={[styles.trigger, { backgroundColor: bgColor, borderColor }]}
            >
                <Text style={[
                    styles.triggerText,
                    { color: hasValue ? textColor : mutedText },
                ]}>
                    {displayText}
                </Text>
                <Text style={{ fontSize: 12, color: mutedText }}>🕐</Text>
            </TouchableOpacity>

            <Modal
                visible={showPicker}
                transparent
                animationType="slide"
                onRequestClose={() => setShowPicker(false)}
            >
                <View style={styles.overlay}>
                    <View style={[styles.pickerCard, { backgroundColor: surfaceBg }]}>
                        {label && (
                            <Text style={[styles.pickerLabel, { color: primaryColor }]}>
                                {label}
                            </Text>
                        )}

                        <View style={styles.pickerRow}>
                            {/* Hour */}
                            <View style={styles.pickerColumn}>
                                <Text style={[styles.columnLabel, { color: mutedText }]}>Hour</Text>
                                <ScrollView
                                    style={styles.scrollCol}
                                    showsVerticalScrollIndicator={false}
                                    contentContainerStyle={styles.scrollContent}
                                >
                                    {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                                        <TouchableOpacity
                                            key={h}
                                            onPress={() => setSelectedHour(h)}
                                            style={[
                                                styles.option,
                                                selectedHour === h && [styles.optionActive, { backgroundColor: primaryColor }],
                                            ]}
                                        >
                                            <Text style={[
                                                styles.optionText,
                                                { color: textColor },
                                                selectedHour === h && styles.optionTextActive,
                                            ]}>
                                                {h}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Separator */}
                            <Text style={[styles.separator, { color: textColor }]}>:</Text>

                            {/* Minute */}
                            <View style={styles.pickerColumn}>
                                <Text style={[styles.columnLabel, { color: mutedText }]}>Min</Text>
                                <ScrollView
                                    style={styles.scrollCol}
                                    showsVerticalScrollIndicator={false}
                                    contentContainerStyle={styles.scrollContent}
                                >
                                    {Array.from({ length: 60 }, (_, i) => i).map(m => (
                                        <TouchableOpacity
                                            key={m}
                                            onPress={() => setSelectedMinute(m)}
                                            style={[
                                                styles.option,
                                                selectedMinute === m && [styles.optionActive, { backgroundColor: primaryColor }],
                                            ]}
                                        >
                                            <Text style={[
                                                styles.optionText,
                                                { color: textColor },
                                                selectedMinute === m && styles.optionTextActive,
                                            ]}>
                                                {m < 10 ? `0${m}` : m}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* AM/PM */}
                            <View style={styles.pickerColumn}>
                                <Text style={[styles.columnLabel, { color: mutedText }]}>AM/PM</Text>
                                <View style={styles.ampmCol}>
                                    {(['AM', 'PM'] as const).map(ap => (
                                        <TouchableOpacity
                                            key={ap}
                                            onPress={() => setSelectedAmPm(ap)}
                                            style={[
                                                styles.ampmOption,
                                                selectedAmPm === ap && [styles.optionActive, { backgroundColor: primaryColor }],
                                            ]}
                                        >
                                            <Text style={[
                                                styles.ampmText,
                                                { color: textColor },
                                                selectedAmPm === ap && styles.optionTextActive,
                                            ]}>
                                                {ap}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        </View>

                        {/* Preview */}
                        <View style={[styles.previewRow, { backgroundColor: primaryColor + '15' }]}>
                            <Text style={[styles.previewText, { color: primaryColor }]}>
                                {selectedHour}:{selectedMinute < 10 ? '0' + selectedMinute : selectedMinute} {selectedAmPm}
                            </Text>
                        </View>

                        {/* Actions */}
                        <View style={styles.actions}>
                            <TouchableOpacity
                                onPress={handleClear}
                                style={[styles.clearBtn, { borderColor }]}
                            >
                                <Text style={[styles.clearBtnText, { color: mutedText }]}>Clear</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => setShowPicker(false)}
                                style={[styles.cancelBtn, { borderColor }]}
                            >
                                <Text style={[styles.cancelBtnText, { color: textColor }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleConfirm}
                                style={[styles.confirmBtn, { backgroundColor: primaryColor }]}
                            >
                                <Text style={styles.confirmBtnText}>Set</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    trigger: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    triggerText: {
        fontSize: 13,
        fontWeight: '600',
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    pickerCard: {
        width: '85%',
        maxWidth: 360,
        borderRadius: 20,
        padding: 20,
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
    },
    pickerLabel: {
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: 14,
    },
    pickerRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'center',
        gap: 6,
    },
    pickerColumn: {
        alignItems: 'center',
        flex: 1,
    },
    columnLabel: {
        fontSize: 10,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 6,
    },
    scrollCol: {
        height: 180,
        width: '100%',
    },
    scrollContent: {
        alignItems: 'center',
        paddingVertical: 4,
    },
    option: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 8,
        marginVertical: 1,
        minWidth: 44,
        alignItems: 'center',
    },
    optionActive: {
        backgroundColor: '#059669',
    },
    optionText: {
        fontSize: 15,
        fontWeight: '600',
    },
    optionTextActive: {
        color: '#fff',
        fontWeight: '700',
    },
    separator: {
        fontSize: 24,
        fontWeight: '700',
        marginTop: 28,
    },
    ampmCol: {
        gap: 8,
        paddingVertical: 4,
    },
    ampmOption: {
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderRadius: 10,
        alignItems: 'center',
    },
    ampmText: {
        fontSize: 16,
        fontWeight: '700',
    },
    previewRow: {
        alignItems: 'center',
        paddingVertical: 10,
        borderRadius: 10,
        marginTop: 14,
    },
    previewText: {
        fontSize: 22,
        fontWeight: '800',
    },
    actions: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 14,
    },
    clearBtn: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 10,
        borderWidth: 1,
    },
    clearBtnText: {
        fontSize: 13,
        fontWeight: '600',
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
    },
    cancelBtnText: {
        fontSize: 13,
        fontWeight: '600',
    },
    confirmBtn: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
    },
    confirmBtnText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#fff',
    },
});
