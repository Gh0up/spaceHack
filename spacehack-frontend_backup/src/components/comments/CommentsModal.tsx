import React, { useCallback, useEffect, useState } from 'react';
import {
    Modal, View, Text, TextInput, Pressable, FlatList, StyleSheet,
    ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addComment, deleteComment, getComments } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { showAlert } from '../../utils/alert';
import { useAuthStore } from '../../store/useAuthStore';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { Comment } from '../../types';

interface Props {
    postId: string;
    postAuthorId: string;
    visible: boolean;
    onClose: () => void;
    onTotalChange: (total: number) => void;
}

export function CommentsModal({ postId, postAuthorId, visible, onClose, onTotalChange }: Props) {
    const currentUserId = useAuthStore((s) => s.user?.id);
    const [comments, setComments] = useState<Comment[]>([]);
    const [loading, setLoading] = useState(false);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await getComments(postId);
            setComments(result.items);
            onTotalChange(result.total);
        } catch (e) {
            setError(getErrorMessage(e, 'Не удалось загрузить комментарии'));
        } finally {
            setLoading(false);
        }
    }, [postId, onTotalChange]);

    useEffect(() => {
        if (visible) void load();
    }, [visible, load]);

    const submit = async () => {
        const value = text.trim();
        if (!value || busy) return;
        setBusy(true);
        setError(null);
        try {
            const created = await addComment(postId, value);
            setComments((list) => [...list, created]);
            onTotalChange(comments.length + 1);
            setText('');
        } catch (e) {
            setError(getErrorMessage(e, 'Не удалось отправить комментарий'));
        } finally {
            setBusy(false);
        }
    };

    const remove = (comment: Comment) => {
        showAlert('Удалить комментарий?', 'Действие нельзя отменить.', [
            { text: 'Отмена', style: 'cancel' },
            {
                text: 'Удалить',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteComment(comment.id);
                        setComments((list) => {
                            const next = list.filter((item) => item.id !== comment.id);
                            onTotalChange(next.length);
                            return next;
                        });
                    } catch (e) {
                        showAlert('Ошибка', getErrorMessage(e, 'Не удалось удалить комментарий'));
                    }
                },
            },
        ]);
    };

    const canDelete = (comment: Comment) =>
        comment.author_id === currentUserId || postAuthorId === currentUserId;

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <KeyboardAvoidingView
                style={s.overlay}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={s.sheet}>
                    <View style={s.row}>
                        <Text style={s.title}>Комментарии</Text>
                        <Pressable onPress={onClose} hitSlop={8}>
                            <Ionicons name="close" size={22} color={colors.textMuted} />
                        </Pressable>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={colors.primary} style={{ marginVertical: 28 }} />
                    ) : (
                        <FlatList
                            data={comments}
                            keyExtractor={(item) => item.id}
                            style={s.list}
                            ListEmptyComponent={<Text style={s.empty}>Пока нет комментариев</Text>}
                            renderItem={({ item }) => {
                                const name = item.author_display_name || item.author_username || 'Пользователь';
                                return (
                                    <View style={s.comment}>
                                        <View style={s.commentAvatar}>
                                            <Text style={s.commentAvatarText}>
                                                {name[0]?.toUpperCase() ?? '?'}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={s.commentAuthor}>{name}</Text>
                                            <Text style={s.commentText}>{item.text}</Text>
                                        </View>
                                        {canDelete(item) && (
                                            <Pressable onPress={() => remove(item)} hitSlop={8} style={s.deleteBtn}>
                                                <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                                            </Pressable>
                                        )}
                                    </View>
                                );
                            }}
                        />
                    )}

                    {!!error && <Text style={s.error}>{error}</Text>}

                    <View style={s.inputRow}>
                        <TextInput
                            style={s.input}
                            placeholder="Написать комментарий..."
                            placeholderTextColor={colors.textMuted}
                            value={text}
                            onChangeText={setText}
                            editable={!busy}
                            maxLength={1000}
                        />
                        <Pressable
                            onPress={() => void submit()}
                            disabled={busy || !text.trim()}
                            style={[s.sendBtn, (busy || !text.trim()) && { opacity: 0.5 }]}
                        >
                            {busy
                                ? <ActivityIndicator color="#fff" />
                                : <Ionicons name="send" size={17} color="#fff" />}
                        </Pressable>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.xl, gap: spacing.md },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { color: colors.text, fontSize: 18, fontWeight: '700' },
    list: { maxHeight: 360 },
    empty: { color: colors.textMuted, textAlign: 'center', marginVertical: 24 },
    comment: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
    commentAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
    commentAvatarText: { color: '#fff', fontWeight: '700', fontSize: 12 },
    commentAuthor: { color: colors.text, fontWeight: '600', fontSize: 13 },
    commentText: { color: colors.text, fontSize: 14, marginTop: 2 },
    deleteBtn: { padding: 6 },
    error: { color: colors.danger, fontSize: 13 },
    inputRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
    input: { flex: 1, backgroundColor: colors.bg, color: colors.text, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: 10 },
    sendBtn: { backgroundColor: colors.primary, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});

