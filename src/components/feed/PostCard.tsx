import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { resolveMediaUrl } from '../../api/config';
import { setLike } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { showAlert } from '../../utils/alert';
import { CommentsModal } from '../comments/CommentsModal';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { formatDate } from '../../utils/formatDate';
import { useAuthStore } from '../../store/useAuthStore';
import type { Post } from '../../types';

interface Props {
    post: Post;
    onDelete?: (post: Post) => void;
}

export function PostCard({ post, onDelete }: Props) {
    const currentUserId = useAuthStore((s) => s.user?.id);
    const authorName = post.author_display_name || post.author_username || 'Пользователь';
    const avatar = resolveMediaUrl(post.author_avatar_url);
    const image = resolveMediaUrl(post.image_url);
    const isOwn = !!currentUserId && currentUserId === post.author_id;

    const [liked, setLiked] = useState(post.liked_by_me);
    const [likes, setLikes] = useState(post.likes_count);
    const [likeBusy, setLikeBusy] = useState(false);
    const [commentsCount, setCommentsCount] = useState(post.comments_count);
    const [commentsVisible, setCommentsVisible] = useState(false);

    const toggleLike = async () => {
        if (likeBusy) return;
        const nextLiked = !liked;
        setLiked(nextLiked);
        setLikes((value) => Math.max(0, value + (nextLiked ? 1 : -1)));
        setLikeBusy(true);
        try {
            const state = await setLike(post.id, nextLiked);
            setLiked(state.liked);
            setLikes(state.likes_count);
        } catch (e) {
            setLiked(!nextLiked);
            setLikes((value) => Math.max(0, value + (nextLiked ? -1 : 1)));
            showAlert('Ошибка', getErrorMessage(e, 'Не удалось поставить лайк'));
        } finally {
            setLikeBusy(false);
        }
    };

    const openProfile = () => {
        if (!post.author_id) return;
        router.push(`/user/${post.author_id}`);
    };

    return (
        <View style={s.card}>
            <View style={s.header}>
                <Pressable style={s.headerLeft} onPress={openProfile}>
                    <View style={s.avatarWrap}>
                        {avatar ? (
                            <Image source={{ uri: avatar }} style={s.avatar} contentFit="cover" />
                        ) : (
                            <Text style={s.avatarFallback}>{authorName[0]?.toUpperCase() ?? '?'}</Text>
                        )}
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={s.author} numberOfLines={1}>{authorName}</Text>
                        <Text style={s.time}>
                            {post.author_username ? `@${post.author_username} · ` : ''}
                            {formatDate(post.created_at)}
                        </Text>
                    </View>
                </Pressable>

                {isOwn && onDelete && (
                    <Pressable onPress={() => onDelete(post)} hitSlop={8} style={s.deleteBtn}>
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                    </Pressable>
                )}
            </View>

            {!!post.text && <Text style={s.text}>{post.text}</Text>}

            {!!image && (
                <Image
                    source={{ uri: image }}
                    style={s.image}
                    contentFit="cover"
                    transition={200}
                />
            )}

            <View style={s.actions}>
                <Pressable onPress={() => void toggleLike()} style={s.actionBtn} disabled={likeBusy}>
                    <Ionicons
                        name={liked ? 'heart' : 'heart-outline'}
                        size={20}
                        color={liked ? colors.danger : colors.textMuted}
                    />
                    <Text style={[s.actionText, liked && { color: colors.danger }]}>{likes}</Text>
                </Pressable>

                <Pressable onPress={() => setCommentsVisible(true)} style={s.actionBtn}>
                    <Ionicons name="chatbubble-outline" size={20} color={colors.textMuted} />
                    <Text style={s.actionText}>{commentsCount}</Text>
                </Pressable>
            </View>

            <CommentsModal
                postId={post.id}
                postAuthorId={post.author_id}
                visible={commentsVisible}
                onClose={() => setCommentsVisible(false)}
                onTotalChange={setCommentsCount}
            />
        </View>
    );
}

const s = StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 14, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
    headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    avatarWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    avatar: { width: 40, height: 40 },
    avatarFallback: { color: '#fff', fontWeight: '700' },
    author: { color: colors.text, fontWeight: '600', fontSize: 15 },
    time: { color: colors.textMuted, fontSize: 12 },
    deleteBtn: { padding: 6, marginLeft: spacing.sm },
    text: { color: colors.text, fontSize: 15, lineHeight: 21, marginBottom: spacing.sm },
    image: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, marginTop: spacing.sm, backgroundColor: colors.border },
    actions: { flexDirection: 'row', gap: spacing.xl, marginTop: spacing.md },
    actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    actionText: { color: colors.textMuted, fontSize: 14 },
});
