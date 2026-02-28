import React, { Component, ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error('ErrorBoundary caught:', error, errorInfo);
    }

    handleReset = () => {
        this.setState({ hasError: false, error: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <View style={styles.container}>
                    <View style={styles.card}>
                        <Text style={styles.emoji}>⚠️</Text>
                        <Text style={styles.title}>Something went wrong</Text>
                        <Text style={styles.subtitle}>
                            The app encountered an unexpected error. You can try restarting.
                        </Text>
                        <ScrollView style={styles.errorBox} horizontal={false}>
                            <Text style={styles.errorText}>
                                {this.state.error?.message || 'Unknown error'}
                            </Text>
                        </ScrollView>
                        <TouchableOpacity style={styles.button} onPress={this.handleReset}>
                            <Text style={styles.buttonText}>🔄 Try Again</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            );
        }
        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f0fdf4',
        padding: 24,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 32,
        alignItems: 'center',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        maxWidth: 360,
        width: '100%',
    },
    emoji: { fontSize: 48, marginBottom: 16 },
    title: { fontSize: 22, fontWeight: '800', color: '#1f2937', textAlign: 'center', marginBottom: 8 },
    subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 16, lineHeight: 20 },
    errorBox: {
        backgroundColor: '#fef2f2',
        borderRadius: 12,
        padding: 12,
        maxHeight: 120,
        width: '100%',
        marginBottom: 20,
    },
    errorText: { fontSize: 12, color: '#ef4444', fontFamily: 'monospace' },
    button: {
        backgroundColor: '#059669',
        paddingHorizontal: 32,
        paddingVertical: 14,
        borderRadius: 14,
    },
    buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
