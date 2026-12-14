import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { formatDate } from '../../utils/formatDate';
import type { Post } from '../../types';

interface Props {
    post: Post;
    onToggleLike: (id: string) => void;
    onOpenComments: (post: Post) => void;
}

export function PostCard({ post, onToggleLike, onOpenComments }: Props) {
    const navigation = useNavigation<any>();
    const authorName = post.author?.displayName ?? post.author?.username ?? 'Пользователь';
    const avatar = post.author?.avatarUrl;

    const openProfile = () => {
        if (!post.authorId) return;
        navigation.navigate('UserProfile', { userId: post.authorId });
    };

    return (
        <View style={s.card}>
            <Pressable style={s.header} onPress={openProfile}>
                <View style={s.avatarWrap}>
                    {avatar ? (
                        <Image source={{ uri: avatar }} style={s.avatar} contentFit="cover" />
                    ) : (
                        <Text style={s.avatarFallback}>{authorName[0]?.toUpperCase() ?? '?'}</Text>
                    )}
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={s.author} numberOfLines={1}>{authorName}</Text>
                    <Text style={s.time}>{formatDate(post.createdAt)}</Text>
                </View>
            </Pressable>

            {!!post.text && <Text style={s.text}>{post.text}</Text>}

            {!!post.imageUrl && (
                <Image
                    source={{ uri: post.imageUrl }}
                    style={s.image}
                    contentFit="cover"
                    transition={200}
                />
            )}

            <View style={s.actions}>
                <Pressable onPress={() => onToggleLike(post.id)} style={s.actionBtn}>
                    <Ionicons
                        name={post.likedByMe ? 'heart' : 'heart-outline'}
                        size={20}
                        color={post.likedByMe ? colors.danger : colors.textMuted}
                    />
                    <Text style={[s.actionText, post.likedByMe && { color: colors.danger }]}>
                        {post.likesCount}
                    </Text>
                </Pressable>

                <Pressable onPress={() => onOpenComments(post)} style={s.actionBtn}>
                    <Ionicons name="chatbubble-outline" size={20} color={colors.textMuted} />
                    <Text style={s.actionText}>{post.commentsCount}</Text>
                </Pressable>
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 14, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
    avatarWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    avatar: { width: 40, height: 40 },
    avatarFallback: { color: '#fff', fontWeight: '700' },
    author: { color: colors.text, fontWeight: '600', fontSize: 15 },
    time: { color: colors.textMuted, fontSize: 12 },
    text: { color: colors.text, fontSize: 15, lineHeight: 21, marginBottom: spacing.sm },
    image: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, marginTop: spacing.sm, backgroundColor: colors.border },
    actions: { flexDirection: 'row', gap: spacing.xl, marginTop: spacing.md },
    actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    actionText: { color: colors.textMuted, fontSize: 14 },
});