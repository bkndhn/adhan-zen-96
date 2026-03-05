import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

interface ZakatCalculatorScreenProps {
    onBack: () => void;
}

export const ZakatCalculatorScreen = ({ onBack }: ZakatCalculatorScreenProps) => {
    const { colors, isDark } = useTheme();
    const { t } = useLanguage();

    const [cash, setCash] = useState('');
    const [goldSilver, setGoldSilver] = useState('');
    const [investments, setInvestments] = useState('');
    const [liabilities, setLiabilities] = useState('');

    const parseNum = (val: string) => {
        const n = parseFloat(val);
        return isNaN(n) ? 0 : n;
    };

    const calculation = useMemo(() => {
        const totalAssets = parseNum(cash) + parseNum(goldSilver) + parseNum(investments);
        const totalLiabilities = parseNum(liabilities);
        const netWorth = totalAssets - totalLiabilities;
        const zakatableAmount = Math.max(0, netWorth);
        const zakatDue = zakatableAmount * 0.025;

        return {
            totalAssets,
            totalLiabilities,
            netWorth,
            zakatableAmount,
            zakatDue
        };
    }, [cash, goldSilver, investments, liabilities]);

    const formatCurrency = (val: number) => {
        return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            {/* Header */}
            <View style={[styles.header, { backgroundColor: '#d97706' }]}>
                <TouchableOpacity onPress={onBack} style={styles.backBtn}>
                    <Text style={{ color: '#fff', fontSize: 24 }}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Zakat Calculator</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

                <View style={styles.infoCard}>
                    <Text style={styles.infoText}>
                        Zakat is obligatory (Fard) at 2.5% on wealth that has been in your possession for one Islamic (Hijri) year, provided it exceeds the Nisab threshold.
                    </Text>
                </View>

                {/* Assets Section */}
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Assets</Text>

                <View style={[styles.inputGroup, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Cash (in hand & bank)</Text>
                    <TextInput
                        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={colors.textMuted}
                        value={cash}
                        onChangeText={setCash}
                    />
                </View>

                <View style={[styles.inputGroup, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Value of Gold & Silver</Text>
                    <TextInput
                        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={colors.textMuted}
                        value={goldSilver}
                        onChangeText={setGoldSilver}
                    />
                </View>

                <View style={[styles.inputGroup, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Investments & Shares</Text>
                    <TextInput
                        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={colors.textMuted}
                        value={investments}
                        onChangeText={setInvestments}
                    />
                </View>

                {/* Liabilities Section */}
                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 10 }]}>Your Liabilities</Text>

                <View style={[styles.inputGroup, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Debts & Immediate Expenses</Text>
                    <TextInput
                        style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={colors.textMuted}
                        value={liabilities}
                        onChangeText={setLiabilities}
                    />
                </View>

                {/* Results Card */}
                <View style={styles.resultsCard}>
                    <View style={styles.resultRow}>
                        <Text style={styles.resultLabel}>Total Assets:</Text>
                        <Text style={styles.resultValue}>{formatCurrency(calculation.totalAssets)}</Text>
                    </View>
                    <View style={styles.resultRow}>
                        <Text style={styles.resultLabel}>Total Liabilities:</Text>
                        <Text style={[styles.resultValue, { color: '#dc2626' }]}>- {formatCurrency(calculation.totalLiabilities)}</Text>
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.resultRow}>
                        <Text style={styles.resultLabel}>Zakatable Net Worth:</Text>
                        <Text style={styles.resultValue}>{formatCurrency(calculation.zakatableAmount)}</Text>
                    </View>

                    <View style={styles.finalRow}>
                        <Text style={styles.finalLabel}>Total Zakat Due (2.5%)</Text>
                        <Text style={styles.finalAmount}>{formatCurrency(calculation.zakatDue)}</Text>
                    </View>
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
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
    backBtn: {
        padding: 5,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: '#fff',
    },
    content: {
        padding: 20,
    },
    infoCard: {
        backgroundColor: '#fef3c7',
        padding: 16,
        borderRadius: 12,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: '#fde68a',
    },
    infoText: {
        color: '#92400e',
        fontSize: 14,
        lineHeight: 20,
        fontWeight: '500',
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 12,
        marginLeft: 4,
    },
    inputGroup: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
    },
    input: {
        fontSize: 18,
        fontWeight: '600',
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: 'rgba(0,0,0,0.02)',
    },
    resultsCard: {
        backgroundColor: '#059669',
        borderRadius: 20,
        padding: 24,
        marginTop: 16,
        elevation: 4,
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
    },
    resultRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    resultLabel: {
        color: '#d1fae5',
        fontSize: 15,
    },
    resultValue: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.2)',
        marginVertical: 12,
    },
    finalRow: {
        marginTop: 12,
        alignItems: 'center',
    },
    finalLabel: {
        color: '#d1fae5',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 8,
    },
    finalAmount: {
        color: '#fff',
        fontSize: 36,
        fontWeight: '800',
    },
});
