import React, { useEffect, useState } from 'react';
import {
    FlatList, View, Text, StyleSheet, RefreshControl, Pressable, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFeedStore } from '../../public/src/store/useFeedStore';
import { colors } from '../../public/src/constants/colors';
import { spacing } from '../../public/src/constants/spacing';
import { PostCard } from '../../public/src/components/feed/PostCard';
import { CreatePostModal } from '../../public/src/components/feed/CreatePostModal';
import { CommentsModal } from '../../public/src/components/comments/CommentsModal';
import type { Post } from '../../public/src/types';

export default function FeedScreen() {
    const { posts, isLoading, error, hasMore, fetchFeed, loadMore, toggleLike } = useFeedStore();
    const [createVisible, setCreateVisible] = useState(false);
    const [commentsPost, setCommentsPost] = useState<Post | null>(null);

    useEffect(() => { fetchFeed(); }, []);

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
                    hasMore && posts.length > 0 ? (
                        <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
                    ) : undefined
                }
                renderItem={({ item }) => (
                    <PostCard
                        post={item}
                        onToggleLike={toggleLike}
                        onOpenComments={setCommentsPost}
                    />
                )}
            />

            <Pressable style={s.fab} onPress={() => setCreateVisible(true)}>
                <Ionicons name="add" color="#fff" size={28} />
            </Pressable>

            <CreatePostModal visible={createVisible} onClose={() => setCreateVisible(false)} />
            <CommentsModal post={commentsPost} onClose={() => setCommentsPost(null)} />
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