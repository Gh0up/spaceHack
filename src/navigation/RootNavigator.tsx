import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../constants/colors';

/**
 * RootNavigator — условный рендер AuthStack / MainTabs по наличию токена.
 * В Expo Router группы (auth) и (tabs) — это и есть AuthStack/MainTabs.
 * Здесь мы решаем, какую группу показать, и делаем restoreSession при старте.
 */
export default function RootNavigator() {
    const token = useAuthStore((s) => s.token);
    const isLoading = useAuthStore((s) => s.isLoading);
    const restoreSession = useAuthStore((s) => s.restoreSession);

    useEffect(() => {
        restoreSession();
    }, []);

    if (isLoading) {
        return (
            <View style={s.loader}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    // Условный рендер: токен есть → MainTabs, нет → AuthStack
    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            {token ? (
                <Stack.Screen name="(tabs)" />
            ) : (
                <Stack.Screen name="(auth)" />
            )}
        </Stack>
    );
}

const s = StyleSheet.create({
    loader: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});