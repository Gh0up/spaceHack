import React, { useEffect } from 'react';
import {
    FlatList, View, Text, StyleSheet, RefreshControl, Pressable, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getErrorMessage } from '../../src/api/errors';
import { showAlert } from '../../src/utils/alert';
import { useFeedStore } from '../../src/store/useFeedStore';
import { colors } from '../../src/constants/colors';
import { spacing } from '../../src/constants/spacing';
import { PostCard } from '../../src/components/feed/PostCard';
import { CreatePostModal } from '../../src/components/feed/CreatePostModal';
import type { Post } from '../../src/types';

export default function FeedScreen() {
    const {
        posts, isLoading, isLoadingMore, error, hasMore,
        fetchFeed, loadMore, deletePost,
    } = useFeedStore();
    const [createVisible, setCreateVisible] = React.useState(false);

    useEffect(() => { fetchFeed(); }, [fetchFeed]);

    const confirmDelete = (post: Post) => {
        showAlert('Удалить пост?', 'Это действие нельзя отменить.', [
            { text: 'Отмена', style: 'cancel' },
            {
                text: 'Удалить',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deletePost(post.id);
                    } catch (e) {
                        showAlert('Ошибка', getErrorMessage(e, 'Не удалось удалить пост'));
                    }
                },
            },
        ]);
    };

    const renderEmpty = () => {
        if (isLoading) {
            return <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />;
        }
        if (error) {
            return (
                <View style={s.center}>
                    <Text style={s.error}>{error}</Text>
                    <Pressable onPress={fetchFeed} style={s.retryBtn}>
                        <Text style={s.retryText}>Повторить</Text>
                    </Pressable>
                </View>
            );
        }
        return (
            <View style={s.center}>
                <Text style={s.empty}>Пока нет постов</Text>
                <Text style={s.emptySub}>Создай первый!</Text>
            </View>
        );
    };

    return (
        <View style={s.root}>
            <FlatList
                data={posts}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[s.list, posts.length === 0 && { flexGrow: 1 }]}
                refreshControl={
                    <RefreshControl refreshing={isLoading} onRefresh={fetchFeed} tintColor={colors.primary} />
                }
                onEndReached={loadMore}
                onEndReachedThreshold={0.4}
                ListEmptyComponent={renderEmpty}
                ListFooterComponent={
                    isLoadingMore ? (
                        <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
                    ) : undefined
                }
                renderItem={({ item }) => (
                    <PostCard post={item} onDelete={confirmDelete} />
                )}
            />

            <Pressable style={s.fab} onPress={() => setCreateVisible(true)}>
                <Ionicons name="add" color="#fff" size={28} />
            </Pressable>

            <CreatePostModal visible={createVisible} onClose={() => setCreateVisible(false)} />
        </View>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    list: { padding: spacing.lg, gap: spacing.md },
    center: { alignItems: 'center', justifyContent: 'center', padding: 40, gap: 8 },
    empty: { color: colors.text, fontSize: 16, fontWeight: '600' },
    emptySub: { color: colors.textMuted, fontSize: 14 },
    error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
    retryBtn: { marginTop: 8, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
    retryText: { color: colors.primary, fontWeight: '600' },
    fab: { position: 'absolute', right: 20, bottom: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
});
