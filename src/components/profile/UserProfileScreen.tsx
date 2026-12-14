import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, RouteProp } from '@react-navigation/native';
import { usersApi, friendsApi } from '../../api/endpoints';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { User } from '../../types/user';
import type { RootStackParamList } from '../../navigation/types';
import { ProfileHeader } from './ProfileHeader';

type Route = RouteProp<RootStackParamList, 'UserProfile'>;

export const UserProfileScreen: React.FC = () => {
    const { params } = useRoute<Route>();
    const [user, setUser] = useState<User | null>(null);
    const [status, setStatus] = useState<'none' | 'pending' | 'friends' | 'incoming'>('none');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const [u, s] = await Promise.all([
                    usersApi.getUserById(params.userId),
                    friendsApi.getStatus(params.userId),
                ]);
                setUser(u);
                setStatus(s.status);
            } finally {
                setLoading(false);
            }
        })();
    }, [params.userId]);

    const onAddFriend = async () => {
        setSending(true);
        try {
            await friendsApi.sendRequest(params.userId);
            setStatus('pending');
        } finally {
            setSending(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </SafeAreaView>
        );
    }
    if (!user) {
        return (
            <SafeAreaView style={styles.center}>
                <Text style={styles.error}>Пользователь не найден</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScrollView contentContainerStyle={styles.content}>
                <ProfileHeader user={user} />

                {status === 'none' && (
                    <TouchableOpacity style={styles.addBtn} onPress={onAddFriend} disabled={sending}>
                        {sending
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={styles.addText}>Добавить в друзья</Text>}
                    </TouchableOpacity>
                )}
                {status === 'pending' && (
                    <View style={styles.statusBtn}>
                        <Text style={styles.statusText}>Заявка отправлена</Text>
                    </View>
                )}
                {status === 'friends' && (
                    <View style={styles.statusBtn}>
                        <Text style={styles.statusText}>Вы друзья</Text>
                    </View>
                )}
                {status === 'incoming' && (
                    <View style={styles.statusBtn}>
                        <Text style={styles.statusText}>Входящая заявка</Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
    content: { padding: spacing.lg },
    error: { color: colors.textMuted },
    addBtn: { backgroundColor: colors.primary, padding: spacing.md, borderRadius: 12, alignItems: 'center' },
    addText: { color: '#fff', fontWeight: '600' },
    statusBtn: { backgroundColor: colors.surface, padding: spacing.md, borderRadius: 12, alignItems: 'center' },
    statusText: { color: colors.textMuted, fontWeight: '600' },
});