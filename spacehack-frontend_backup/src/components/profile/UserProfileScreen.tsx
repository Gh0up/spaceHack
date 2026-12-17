import React, { useCallback, useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { deletePost, friendsApi, usersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { showAlert } from '../../utils/alert';
import { useAuthStore } from '../../store/useAuthStore';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { PostCard } from '../feed/PostCard';
import type { UserProfileResponse } from '../../types';
import { ProfileHeader } from './ProfileHeader';

interface Props {
    userId: string;
}

export const UserProfileScreen: React.FC<Props> = ({ userId }) => {
    const router = useRouter();
    const currentUserId = useAuthStore((s) => s.user?.id);
    const [profile, setProfile] = useState<UserProfileResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setError(null);
        try {
            setProfile(await usersApi.getProfile(userId, 30));
        } catch (e) {
            setError(getErrorMessage(e, 'Пользователь не найден'));
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => { void load(); }, [load]);

    const run = async (action: () => Promise<unknown>) => {
        setBusy(true);
        try {
            await action();
            await load();
        } catch (e) {
            showAlert('Ошибка', getErrorMessage(e, 'Действие не выполнено'));
        } finally {
            setBusy(false);
        }
    };

    const addFriend = () => void run(() => friendsApi.send(userId));

    const respond = async (accept: boolean) => {
        const incoming = await friendsApi.incoming();
        const request = incoming.find((item) => item.from_user_id === userId);
        if (!request) throw new Error('Заявка не найдена');
        await friendsApi.respond(request.id, accept);
    };

    const cancel = async () => {
        const outgoing = await friendsApi.outgoing();
        const request = outgoing.find((item) => item.to_user_id === userId);
        if (!request) throw new Error('Заявка не найдена');
        await friendsApi.cancel(request.id);
    };

    const removeFriend = () => {
        showAlert('Убрать из друзей?', 'Пользователь исчезнет из списка друзей.', [
            { text: 'Отмена', style: 'cancel' },
            { text: 'Убрать', style: 'destructive', onPress: () => void run(() => friendsApi.remove(userId)) },
        ]);
    };

    const removePost = (postId: string) => {
        Alert.alert('Удалить пост?', 'Действие нельзя отменить.', [
            { text: 'Отмена', style: 'cancel' },
            {
                text: 'Удалить',
                style: 'destructive',
                onPress: () => void run(() => deletePost(postId)),
            },
        ]);
    };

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
            ) : error || !profile ? (
                <View style={styles.center}>
                    <Text style={styles.error}>{error ?? 'Пользователь не найден'}</Text>
                </View>
            ) : (
                <ScrollView contentContainerStyle={styles.content}>
                    <ProfileHeader user={profile.person} />

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{profile.stats.posts}</Text>
                            <Text style={styles.statLabel}>постов</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{profile.stats.friends}</Text>
                            <Text style={styles.statLabel}>друзей</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>{profile.stats.likes}</Text>
                            <Text style={styles.statLabel}>лайков</Text>
                        </View>
                    </View>

                    {profile.relation === 'none' && (
                        <TouchableOpacity style={styles.actionBtn} onPress={addFriend} disabled={busy}>
                            <Text style={styles.actionText}>Добавить в друзья</Text>
                        </TouchableOpacity>
                    )}
                    {profile.relation === 'incoming' && (
                        <View style={styles.actionRow}>
                            <TouchableOpacity style={styles.actionBtn} onPress={() => void run(() => respond(true))} disabled={busy}>
                                <Text style={styles.actionText}>Принять заявку</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.ghostBtn} onPress={() => void run(() => respond(false))} disabled={busy}>
                                <Text style={styles.ghostText}>Отклонить</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                    {profile.relation === 'outgoing' && (
                        <TouchableOpacity style={styles.ghostBtn} onPress={() => void run(cancel)} disabled={busy}>
                            <Text style={styles.ghostText}>Отменить заявку</Text>
                        </TouchableOpacity>
                    )}
                    {profile.relation === 'friend' && (
                        <TouchableOpacity style={styles.ghostBtn} onPress={removeFriend} disabled={busy}>
                            <Text style={styles.ghostText}>Убрать из друзей</Text>
                        </TouchableOpacity>
                    )}

                    <Text style={styles.sectionTitle}>Посты</Text>
                    {profile.posts.length === 0 ? (
                        <Text style={styles.empty}>Постов пока нет.</Text>
                    ) : (
                        <View style={styles.posts}>
                            {profile.posts.map((post) => (
                                <PostCard
                                    key={post.id}
                                    post={post}
                                    onDelete={post.author_id === currentUserId ? (item) => removePost(item.id) : undefined}
                                />
                            ))}
                        </View>
                    )}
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
    content: { padding: spacing.lg, gap: spacing.md },
    error: { color: colors.textMuted },
    stats: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
    stat: { alignItems: 'center' },
    statValue: { color: colors.text, fontSize: 20, fontWeight: '700' },
    statLabel: { color: colors.textMuted, fontSize: 12 },
    actionBtn: { backgroundColor: colors.primary, padding: spacing.md, borderRadius: 12, alignItems: 'center' },
    actionText: { color: '#fff', fontWeight: '600' },
    actionRow: { flexDirection: 'row', gap: spacing.sm },
    ghostBtn: { flex: 1, borderWidth: 1, borderColor: colors.border, padding: spacing.md, borderRadius: 12, alignItems: 'center' },
    ghostText: { color: colors.textMuted, fontWeight: '600' },
    sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: spacing.md },
    empty: { color: colors.textMuted, fontSize: 14 },
    posts: { gap: spacing.md },
});

