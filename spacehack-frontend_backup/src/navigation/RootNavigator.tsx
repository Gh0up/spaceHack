import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../constants/colors';

/**
 * Корневой Stack всегда содержит обе группы. Доступ разграничивают сами layout'ы:
 * (tabs) редиректит на /login без токена, (auth) — на /feed с токеном.
 * Так на web корректно работают прямые ссылки и перезагрузка защищённых URL,
 * а навигатор не размонтируется во время логина.
 */
export default function RootNavigator() {
    const restoreSession = useAuthStore((s) => s.restoreSession);

    useEffect(() => {
        restoreSession();
    }, [restoreSession]);

    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" options={{ animation: 'none' }} />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="confirm-email" />
            <Stack.Screen name="user/[id]" />
        </Stack>
    );
}


