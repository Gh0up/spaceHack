import React, { useCallback, useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, FlatList, Pressable, TextInput,
    ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { friendsApi } from '../../src/api/endpoints';
import { resolveMediaUrl } from '../../src/api/config';
import { getErrorMessage } from '../../src/api/errors';
import { showAlert } from '../../src/utils/alert';
import { colors } from '../../src/constants/colors';
import { spacing } from '../../src/constants/spacing';
import type { FriendRequest, UserPublic } from '../../src/types';

type Tab = 'friends' | 'incoming' | 'outgoing' | 'search';

const TABS: { key: Tab; label: string }[] = [
    { key: 'friends', label: 'Друзья' },
    { key: 'incoming', label: 'Входящие' },
    { key: 'outgoing', label: 'Исходящие' },
    { key: 'search', label: 'Поиск' },
];

function PersonRow({
    user,
    action,
    onOpen,
}: {
    user: UserPublic;
    action?: React.ReactNode;
    onOpen: () => void;
}) {
    const avatar = resolveMediaUrl(user.avatar_url);
    const name = user.display_name || user.username;
    return (
        <View style={s.person}>
            <Pressable style={s.personMain} onPress={onOpen}>
                <View style={s.avatarWrap}>
                    {avatar ? (
                        <Image source={{ uri: avatar }} style={s.avatar} contentFit="cover" />
                    ) : (
                        <Text style={s.avatarLetter}>{name[0]?.toUpperCase() ?? '?'}</Text>
                    )}
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={s.personName} numberOfLines={1}>{name}</Text>
                    <Text style={s.personUsername}>@{user.username}</Text>
                </View>
            </Pressable>
            {action}
        </View>
    );
}

export default function FriendsScreen() {
    const [tab, setTab] = useState<Tab>('friends');
    const [friends, setFriends] = useState<UserPublic[]>([]);
    const [incoming, setIncoming] = useState<FriendRequest[]>([]);
    const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
    const [results, setResults] = useState<UserPublic[]>([]);
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const load = useCallback(async () => {
        setError(null);
        try {
            const [friendList, incomingList, outgoingList] = await Promise.all([
                friendsApi.list(),
                friendsApi.incoming(),
                friendsApi.outgoing(),
            ]);
            setFriends(friendList);
            setIncoming(incomingList);
            setOutgoing(outgoingList);
        } catch (e) {
            setError(getErrorMessage(e, 'Не удалось загрузить друзей'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void load(); }, [load]);

    useEffect(() => {
        const value = query.trim();
        if (tab !== 'search' || value.length < 2) {
            setResults([]);
            setSearching(false);
            return;
        }
        setSearching(true);
        const timer = setTimeout(() => {
            friendsApi
                .search(value)
                .then(setResults)
                .catch((e) => setError(getErrorMessage(e, 'Поиск не удался')))
                .finally(() => setSearching(false));
        }, 300);
        return () => clearTimeout(timer);
    }, [query, tab]);

    const run = async (key: string, action: () => Promise<unknown>) => {
        setBusyId(key);
        setError(null);
        try {
            await action();
            await load();
        } catch (e) {
            setError(getErrorMessage(e, 'Действие не выполнено'));
        } finally {
            setBusyId(null);
        }
    };

    const openUser = (user: UserPublic) => router.push(`/user/${user.id}`);

    const accept = (request: FriendRequest) =>
        void run(request.id, () => friendsApi.respond(request.id, true));
    const decline = (request: FriendRequest) =>
        void run(request.id, () => friendsApi.respond(request.id, false));
    const cancel = (request: FriendRequest) =>
        void run(request.id, () => friendsApi.cancel(request.id));
    const add = (user: UserPublic) =>
        void run(user.id, async () => {
            await friendsApi.send(user.id);
            setResults((list) => list.filter((item) => item.id !== user.id));
        });

    const unfriend = (user: UserPublic) => {
        showAlert('Убрать из друзей?', `@${user.username} больше не будет в списке друзей.`, [
            { text: 'Отмена', style: 'cancel' },
            {
                text: 'Убрать',
                style: 'destructive',
                onPress: () => void run(user.id, () => friendsApi.remove(user.id)),
            },
        ]);
    };

    const counts: Record<Tab, number> = {
        friends: friends.length,
        incoming: incoming.length,
        outgoing: outgoing.length,
        search: 0,
    };

    const acceptButton = (request: FriendRequest) => (
        <View style={s.actions}>
            <Pressable
                style={[s.primaryBtn, busyId === request.id && { opacity: 0.5 }]}
                onPress={() => accept(request)}
                disabled={busyId === request.id}
            >
                <Text style={s.primaryText}>Принять</Text>
            </Pressable>
            <Pressable
                style={[s.ghostBtn, busyId === request.id && { opacity: 0.5 }]}
                onPress={() => decline(request)}
                disabled={busyId === request.id}
            >
                <Text style={s.ghostText}>Скрыть</Text>
            </Pressable>
        </View>
    );

    return (
        <SafeAreaView style={s.root} edges={['top']}>
            <View style={s.tabs}>
                {TABS.map((item) => (
                    <Pressable
                        key={item.key}
                        style={[s.tab, tab === item.key && s.tabActive]}
                        onPress={() => setTab(item.key)}
                    >
                        <Text style={[s.tabText, tab === item.key && s.tabTextActive]}>
                            {item.label}{counts[item.key] > 0 ? ` · ${counts[item.key]}` : ''}
                        </Text>
                    </Pressable>
                ))}
            </View>

            {!!error && <Text style={s.error}>{error}</Text>}

            {tab === 'search' && (
                <View style={s.searchWrap}>
                    <Ionicons name="search" size={18} color={colors.textMuted} />
                    <TextInput
                        style={s.searchInput}
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Имя или @username"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                    />
                    {searching && <ActivityIndicator color={colors.primary} />}
                </View>
            )}

            {tab === 'friends' && (
                <FlatList
                    data={friends}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={s.list}
                    refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
                    ListEmptyComponent={!loading ? <Text style={s.empty}>Пока нет друзей. Найдите людей в поиске.</Text> : undefined}
                    renderItem={({ item }) => (
                        <PersonRow
                            user={item}
                            onOpen={() => openUser(item)}
                            action={
                                <Pressable style={s.linkBtn} onPress={() => unfriend(item)}>
                                    <Text style={s.linkText}>Убрать</Text>
                                </Pressable>
                            }
                        />
                    )}
                />
            )}

            {tab === 'incoming' && (
                <FlatList
                    data={incoming}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={s.list}
                    refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
                    ListEmptyComponent={!loading ? <Text style={s.empty}>Входящих заявок нет.</Text> : undefined}
                    renderItem={({ item }) => item.from_user ? (
                        <PersonRow
                            user={item.from_user}
                            onOpen={() => openUser(item.from_user!)}
                            action={acceptButton(item)}
                        />
                    ) : null}
                />
            )}

            {tab === 'outgoing' && (
                <FlatList
                    data={outgoing}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={s.list}
                    refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
                    ListEmptyComponent={!loading ? <Text style={s.empty}>Вы ещё не отправляли заявок.</Text> : undefined}
                    renderItem={({ item }) => item.to_user ? (
                        <PersonRow
                            user={item.to_user}
                            onOpen={() => openUser(item.to_user!)}
                            action={
                                <Pressable style={s.linkBtn} onPress={() => cancel(item)}>
                                    <Text style={s.linkText}>Отменить</Text>
                                </Pressable>
                            }
                        />
                    ) : null}
                />
            )}

            {tab === 'search' && (
                <FlatList
                    data={results}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={s.list}
                    ListEmptyComponent={
                        !searching ? (
                            <Text style={s.empty}>
                                {query.trim().length < 2 ? 'Введите хотя бы два символа.' : 'Никого не нашли.'}
                            </Text>
                        ) : undefined
                    }
                    renderItem={({ item }) => (
                        <PersonRow
                            user={item}
                            onOpen={() => openUser(item)}
                            action={
                                <Pressable style={s.primaryBtn} onPress={() => add(item)}>
                                    <Text style={s.primaryText}>Добавить</Text>
                                </Pressable>
                            }
                        />
                    )}
                />
            )}
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: spacing.md },
    tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
    tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    tabText: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
    tabTextActive: { color: '#fff' },
    searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: spacing.lg, paddingHorizontal: spacing.md, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
    searchInput: { flex: 1, color: colors.text, paddingVertical: 10 },
    list: { padding: spacing.lg, gap: spacing.sm },
    person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border },
    personMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    avatarWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    avatar: { width: 44, height: 44 },
    avatarLetter: { color: '#fff', fontSize: 18, fontWeight: '700' },
    personName: { color: colors.text, fontWeight: '600', fontSize: 15 },
    personUsername: { color: colors.textMuted, fontSize: 12 },
    actions: { flexDirection: 'row', gap: 8 },
    primaryBtn: { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
    primaryText: { color: '#fff', fontWeight: '600', fontSize: 13 },
    ghostBtn: { borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
    ghostText: { color: colors.textMuted, fontWeight: '600', fontSize: 13 },
    linkBtn: { padding: 6 },
    linkText: { color: colors.danger, fontSize: 13 },
    empty: { color: colors.textMuted, textAlign: 'center', marginTop: 32 },
    error: { color: colors.danger, textAlign: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
});


