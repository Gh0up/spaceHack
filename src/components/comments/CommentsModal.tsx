import React, { useEffect, useState } from 'react';
import {
    Modal, View, Text, TextInput, Pressable, FlatList, StyleSheet,
    ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { getComments, addComment } from '../../api/endpoints';
import { useFeedStore } from '../../store/useFeedStore';
import type { Comment, Post } from '../../types';

interface Props {
    post: Post | null;
    onClose: () => void;
}

export function CommentsModal({ post, onClose }: Props) {
    const updateCommentsCount = useFeedStore((s) => s.updateCommentsCount);
    const [comments, setComments] = useState<Comment[]>([]);
    const [loading, setLoading] = useState(false);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!post) return;
        setLoading(true);
        getComments(post.id)
            .then(setComments)
            .catch(() => setComments([]))
            .finally(() => setLoading(false));
    }, [post?.id]);

    const submit = async () => {
        if (!post || !text.trim()) return;
        setBusy(true);
        try {
            const created = await addComment(post.id, text.trim());
            setComments((prev) => [...prev, created]);
            updateCommentsCount(post.id, 1);
            setText('');
        } catch (e: any) {
            // silent / можно Alert
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal visible={!!post} animationType="slide" transparent onRequestClose={onClose}>
            <KeyboardAvoidingView
                style={s.overlay}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={s.sheet}>
                    <View style={s.row}>
                        <Text style={s.title}>Комментарии</Text>
                        <Pressable onPress={onClose}><Text style={s.cancel}>Закрыть</Text></Pressable>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
                    ) : (
                        <FlatList
                            data={comments}
                            keyExtractor={(c) => c.id}
                            style={{ maxHeight: 320 }}
                            ListEmptyComponent={<Text style={s.empty}>Пока нет комментариев</Text>}
                            renderItem={({ item }) => (
                                <View style={s.comment}>
                                    <Text style={s.commentAuthor}>
                                        {item.author?.displayName ?? item.author?.username ?? 'Пользователь'}
                                    </Text>
                                    <Text style={s.commentText}>{item.text}</Text>
                                </View>
                            )}
                        />
                    )}

                    <View style={s.inputRow}>
                        <TextInput
                            style={s.input}
                            placeholder="Написать комментарий..."
                            placeholderTextColor={colors.textMuted}
                            value={text}
                            onChangeText={setText}
                            editable={!busy}
                        />
                        <Pressable onPress={submit} disabled={busy || !text.trim()} style={[s.sendBtn, (!text.trim() || busy) && { opacity: 0.5 }]}>
                            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.sendText}>→</Text>}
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
    cancel: { color: colors.textMuted },
    empty: { color: colors.textMuted, textAlign: 'center', marginVertical: 24 },
    comment: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
    commentAuthor: { color: colors.text, fontWeight: '600', fontSize: 13 },
    commentText: { color: colors.text, fontSize: 14, marginTop: 2 },
    inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    input: { flex: 1, backgroundColor: colors.bg, color: colors.text, borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: 10 },
    sendBtn: { backgroundColor: colors.primary, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
    sendText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});