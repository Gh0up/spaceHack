import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { usersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { UserPublic } from '../../types';
import { ProfileHeader } from './ProfileHeader';

interface Props {
    userId: string;
}

/**
 * Публичный профиль: GET /users/{user_id} -> UserPublicOut (без email).
 * Бэкенд не реализует друзей/заявки, поэтому здесь только данные профиля.
 */
export const UserProfileScreen: React.FC<Props> = ({ userId }) => {
    const router = useRouter();
    const [user, setUser] = useState<UserPublic | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);

        usersApi
            .getById(userId)
            .then((data) => {
                if (active) setUser(data);
            })
            .catch((e) => {
                if (active) setError(getErrorMessage(e, 'Пользователь не найден'));
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [userId]);

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <Ionicons name="chevron-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.topTitle}>Профиль</Text>
                <View style={styles.backBtn} />
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator color={colors.primary} />
                </View>
            ) : error || !user ? (
                <View style={styles.center}>
                    <Text style={styles.error}>{error ?? 'Пользователь не найден'}</Text>
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.content}>
                    <ProfileHeader user={user} />
                </ScrollView>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg },
    topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    topTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 16, fontWeight: '600' },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
    content: { padding: spacing.lg },
    error: { color: colors.textMuted },
});
