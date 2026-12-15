import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../constants/colors';

/**
 * RootNavigator — условный рендер AuthStack / MainTabs по наличию access-токена.
 * В Expo Router группы (auth) и (tabs) — это и есть AuthStack/MainTabs.
 */
export default function RootNavigator() {
    const accessToken = useAuthStore((s) => s.accessToken);
    const isLoading = useAuthStore((s) => s.isLoading);
    const restoreSession = useAuthStore((s) => s.restoreSession);

    useEffect(() => {
        restoreSession();
    }, [restoreSession]);

    if (isLoading) {
        return (
            <View style={s.loader}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            {accessToken ? (
                <Stack.Screen name="(tabs)" />
            ) : (
                <Stack.Screen name="(auth)" />
            )}
            <Stack.Screen name="index" options={{ animation: 'none' }} />
            <Stack.Screen name="confirm-email" />
            <Stack.Screen name="user/[id]" />
        </Stack>
    );
}

const s = StyleSheet.create({
    loader: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
