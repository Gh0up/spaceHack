import React, { useCallback, useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TextInput, Pressable,
    ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { cardsApi } from '../../src/api/endpoints';
import { resolveMediaUrl } from '../../src/api/config';
import { getErrorMessage } from '../../src/api/errors';
import { useAuthStore } from '../../src/store/useAuthStore';
import { showAlert } from '../../src/utils/alert';
import { colors } from '../../src/constants/colors';
import { spacing } from '../../src/constants/spacing';
import { formatDate } from '../../src/utils/formatDate';
import type { Card, CardTemplate } from '../../src/types';

const TEMPLATES: { key: CardTemplate; label: string }[] = [
    { key: 'cosmic', label: 'Космос' },
    { key: 'retro', label: 'Ретро' },
    { key: 'minimal', label: 'Минимал' },
];

export default function CardsScreen() {
    const currentUserId = useAuthStore((s) => s.user?.id);
    const [cards, setCards] = useState<Card[]>([]);
    const [title, setTitle] = useState('');
    const [subtitle, setSubtitle] = useState('');
    const [template, setTemplate] = useState<CardTemplate>('cosmic');
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setError(null);
        try {
            const result = await cardsApi.list(50, 0);
            // Страховка на клиенте: показываем только карточки текущего пользователя.
            setCards(
                currentUserId
                    ? result.items.filter((card) => card.owner_id === currentUserId)
                    : [],
            );
        } catch (e) {
            setError(getErrorMessage(e, 'Не удалось загрузить карточки'));
        } finally {
            setLoading(false);
        }
    }, [currentUserId]);

    useEffect(() => { void load(); }, [load]);

    const create = async () => {
        const value = title.trim();
        if (!value || creating) {
            if (!value) setError('Введите заголовок карточки');
            return;
        }
        setCreating(true);
        setError(null);
        try {
            const card = await cardsApi.create(
                value,
                template,
                subtitle.trim() || undefined,
            );
            setCards((list) => [card, ...list]);
            setTitle('');
            setSubtitle('');
        } catch (e) {
            setError(getErrorMessage(e, 'Не удалось создать карточку'));
        } finally {
            setCreating(false);
        }
    };

    const remove = (card: Card) => {
        showAlert('Удалить карточку?', card.title, [
            { text: 'Отмена', style: 'cancel' },
            {
                text: 'Удалить',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await cardsApi.remove(card.id);
                        setCards((list) => list.filter((item) => item.id !== card.id));
                    } catch (e) {
                        showAlert('Ошибка', getErrorMessage(e, 'Не удалось удалить карточку'));
                    }
                },
            },
        ]);
    };

    return (
        <SafeAreaView style={s.root} edges={['top']}>
            <ScrollView
                contentContainerStyle={s.content}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
            >
                <View style={s.hero}>
                    <Text style={s.heroTitle}>Генератор карточек</Text>
                    <Text style={s.heroText}>
                        Картинка 1080×1350 генерируется на сервере и сохраняется в профиле.
                    </Text>
                </View>

                <View style={s.form}>
                    <TextInput
                        style={s.input}
                        placeholder="Заголовок"
                        placeholderTextColor={colors.textMuted}
                        value={title}
                        onChangeText={setTitle}
                        maxLength={100}
                    />
                    <TextInput
                        style={[s.input, s.subtitleInput]}
                        placeholder="Подпись (необязательно)"
                        placeholderTextColor={colors.textMuted}
                        value={subtitle}
                        onChangeText={setSubtitle}
                        maxLength={200}
                        multiline
                    />
                    <View style={s.templates}>
                        {TEMPLATES.map((item) => (
                            <Pressable
                                key={item.key}
                                style={[s.template, template === item.key && s.templateActive]}
                                onPress={() => setTemplate(item.key)}
                            >
                                <Text style={[s.templateText, template === item.key && s.templateTextActive]}>
                                    {item.label}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                    <Pressable
                        style={[s.createBtn, creating && { opacity: 0.6 }]}
                        onPress={() => void create()}
                        disabled={creating}
                    >
                        {creating
                            ? <ActivityIndicator color="#fff" />
                            : <Text style={s.createText}>Создать карточку</Text>}
                    </Pressable>
                </View>

                {!!error && <Text style={s.error}>{error}</Text>}

                {!loading && cards.length === 0 && (
                    <Text style={s.empty}>Пока нет карточек. Создайте первую.</Text>
                )}

                <View style={s.grid}>
                    {cards.map((card) => (
                        <View style={s.card} key={card.id}>
                            <Image
                                source={{ uri: resolveMediaUrl(card.image_url) }}
                                style={s.image}
                                contentFit="cover"
                            />
                            <View style={s.cardMeta}>
                                <Text style={s.cardTitle} numberOfLines={1}>{card.title}</Text>
                                <Text style={s.cardHint}>{card.template} · {formatDate(card.created_at)}</Text>
                            </View>
                            <Pressable style={s.removeBtn} onPress={() => remove(card)}>
                                <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                            </Pressable>
                        </View>
                    ))}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    content: { padding: spacing.lg, gap: spacing.lg },
    hero: { gap: 4 },
    heroTitle: { color: colors.text, fontSize: 24, fontWeight: '700' },
    heroText: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
    form: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
    input: { backgroundColor: colors.bg, color: colors.text, borderRadius: 10, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
    subtitleInput: { minHeight: 72, textAlignVertical: 'top' },
    templates: { flexDirection: 'row', gap: 8 },
    template: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border },
    templateActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    templateText: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
    templateTextActive: { color: '#fff' },
    createBtn: { backgroundColor: colors.primary, padding: 14, borderRadius: 12, alignItems: 'center' },
    createText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    error: { color: colors.danger, fontSize: 13 },
    empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.xl },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    card: { width: '47%', backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    image: { width: '100%', aspectRatio: 4 / 5, backgroundColor: colors.border },
    cardMeta: { padding: spacing.sm, gap: 2 },
    cardTitle: { color: colors.text, fontWeight: '600', fontSize: 13 },
    cardHint: { color: colors.textMuted, fontSize: 11 },
    removeBtn: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
});

