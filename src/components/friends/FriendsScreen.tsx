import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { PageHeader, Screen } from '../ui/Screen';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Notice } from '../ui/Notice';
import { useAuthStore } from '../../store/useAuthStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { DEMO_PEOPLE, personById, type DemoPerson } from '../../logic/demoPeople';
import { plural } from '../../utils/format';
import { fonts, palette, radius, spacing } from '../../theme/tokens';

type TabKey = 'friends' | 'incoming' | 'outgoing' | 'blocked' | 'search';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'friends', label: 'Друзья' },
  { key: 'incoming', label: 'Входящие' },
  { key: 'outgoing', label: 'Исходящие' },
  { key: 'blocked', label: 'Чёрный список' },
  { key: 'search', label: 'Поиск' },
];

function mutualCount(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 101;
  return hash % 13;
}

export function FriendsScreen() {
  const user = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);
  const friends = usePrefsStore((state) => state.friends);
  const requests = usePrefsStore((state) => state.requests);
  const outgoing = usePrefsStore((state) => state.outgoing);
  const blocked = usePrefsStore((state) => state.blocked);
  const acceptRequest = usePrefsStore((state) => state.acceptRequest);
  const declineRequest = usePrefsStore((state) => state.declineRequest);
  const removeFriend = usePrefsStore((state) => state.removeFriend);
  const addFriend = usePrefsStore((state) => state.addFriend);
  const cancelRequest = usePrefsStore((state) => state.cancelRequest);
  const blockPerson = usePrefsStore((state) => state.blockPerson);
  const unblockPerson = usePrefsStore((state) => state.unblockPerson);

  const [tab, setTab] = useState<TabKey>('friends');
  const [query, setQuery] = useState('');

  const lists = useMemo(
    () => ({
      friends: friends.map(personById).filter(Boolean) as DemoPerson[],
      incoming: requests.map(personById).filter(Boolean) as DemoPerson[],
      outgoing: outgoing.map(personById).filter(Boolean) as DemoPerson[],
      blocked: blocked.map(personById).filter(Boolean) as DemoPerson[],
    }),
    [friends, requests, outgoing, blocked],
  );

  const counts: Record<TabKey, number> = {
    friends: lists.friends.length,
    incoming: lists.incoming.length,
    outgoing: lists.outgoing.length,
    blocked: lists.blocked.length,
    search: 0,
  };

  const knownIds = new Set([...friends, ...requests, ...outgoing, ...blocked]);
  const suggested = DEMO_PEOPLE.filter((person) => !knownIds.has(person.id)).slice(0, 4);
  const searchResults = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (value.length < 2) return null;
    return DEMO_PEOPLE.filter(
      (person) =>
        person.name.toLowerCase().includes(value) ||
        person.username.toLowerCase().includes(value),
    );
  }, [query]);

  const openProfile = (person: DemoPerson) => {
    if (person.username === user?.username) router.push('/(tabs)/profile');
    else router.push(`/user/${person.id}`);
  };

  const actions = (person: DemoPerson) => {
    if (friends.includes(person.id)) {
      return (
        <View style={s.actions}>
          <Text style={s.status}>в друзьях</Text>
          <Pressable onPress={() => removeFriend(person.id)}>
            <Text style={s.link}>Убрать</Text>
          </Pressable>
        </View>
      );
    }
    if (requests.includes(person.id)) {
      return (
        <View style={s.actions}>
          <Button title="Принять" size="sm" onPress={() => acceptRequest(person.id)} />
          <Button title="Скрыть" size="sm" variant="ghost" onPress={() => declineRequest(person.id)} />
        </View>
      );
    }
    if (outgoing.includes(person.id)) {
      return (
        <View style={s.actions}>
          <Text style={s.status}>заявка отправлена</Text>
          <Pressable onPress={() => cancelRequest(person.id)}>
            <Text style={s.link}>Отменить</Text>
          </Pressable>
        </View>
      );
    }
    if (blocked.includes(person.id)) {
      return (
        <View style={s.actions}>
          <Button title="Разблокировать" size="sm" variant="ghost" onPress={() => unblockPerson(person.id)} />
        </View>
      );
    }
    return (
      <View style={s.actions}>
        <Button
          title={outgoing.includes(person.id) ? 'Заявка отправлена' : 'Добавить'}
          size="sm"
          variant="ghost"
          onPress={() => addFriend(person.id)}
        />
        <Pressable onPress={() => blockPerson(person.id)}>
          <Text style={s.link}>Блокировать</Text>
        </Pressable>
      </View>
    );
  };

  const renderPerson = (person: DemoPerson, variant?: 'request' | 'suggest') => (
    <View key={person.id} style={s.person}>
      <Pressable style={s.personMain} onPress={() => openProfile(person)}>
        <Avatar name={person.name} username={person.username} size={variant === 'suggest' ? 40 : 48} tint={person.tint} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.personName}>{person.name}</Text>
          <Text style={s.personSub}>@{person.username}</Text>
        </View>
        <Ionicons name="chevron-forward" size={14} color={palette.inkFaint} />
      </Pressable>
      {variant !== 'suggest' ? <Text style={s.bio}>{person.bio}</Text> : null}
      <View style={s.footer}>
        <Text style={s.mutual}>
          {variant === 'suggest'
            ? person.location
            : `${mutualCount(person.id)} ${plural(mutualCount(person.id), 'общий друг', 'общих друга', 'общих друзей')}`}
        </Text>
        {actions(person)}
      </View>
    </View>
  );

  const empty =
    tab === 'friends'
      ? 'Пока никого. Найдите людей во вкладке «Поиск».'
      : tab === 'incoming'
        ? 'Входящих заявок нет.'
        : tab === 'outgoing'
          ? 'Вы ещё не отправляли заявок.'
          : 'Чёрный список пуст.';

  return (
    <Screen scroll>
      <PageHeader
        title="Друзья"
        eyebrow="экипаж"
        lead="Заявки в обе стороны и чёрный список. Никаких чатов — только лента и карточки."
      />

      {!isDemo ? (
        <Notice tone="info" title="Друзья пока не подключены к API">
          В бэкенде нет эндпоинтов друзей, заявок и поиска людей. Раздел работает в демо-логике
          и хранится на устройстве.
        </Notice>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
        {TABS.map((item) => {
          const count = counts[item.key];
          return (
            <Chip
              key={item.key}
              label={count > 0 ? `${item.label} · ${count}` : item.label}
              active={tab === item.key}
              onPress={() => setTab(item.key)}
            />
          );
        })}
      </ScrollView>

      {tab === 'search' ? (
        <View style={s.search}>
          <Ionicons name="search-outline" size={16} color={palette.inkFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Имя или @username"
            placeholderTextColor={palette.inkFaint}
            autoCapitalize="none"
            style={s.searchInput}
          />
        </View>
      ) : null}

      {tab === 'search' ? (
        query.trim().length < 2 ? (
          <Text style={s.ghost}>Введите хотя бы два символа.</Text>
        ) : searchResults && searchResults.length === 0 ? (
          <Text style={s.ghost}>Никого не нашли. Попробуйте другое имя.</Text>
        ) : (
          <View style={s.grid}>{(searchResults ?? []).map((person) => renderPerson(person))}</View>
        )
      ) : lists[tab].length === 0 ? (
        <Text style={s.ghost}>{empty}</Text>
      ) : (
        <View style={s.grid}>{lists[tab].map((person) => renderPerson(person, tab === 'incoming' ? 'request' : undefined))}</View>
      )}

      {tab === 'friends' && suggested.length > 0 ? (
        <View style={{ gap: spacing.md }}>
          <Text style={s.subtitle}>Возможно, знакомы</Text>
          <View style={s.grid}>{suggested.map((person) => renderPerson(person, 'suggest'))}</View>
        </View>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  tabs: { gap: spacing.sm, paddingVertical: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 14,
    minHeight: 46,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.field,
    backgroundColor: 'rgba(7, 4, 28, 0.6)',
  },
  searchInput: { flex: 1, color: palette.ink, fontFamily: fonts.body, fontSize: 14, paddingVertical: 11 },
  grid: { gap: spacing.md },
  person: {
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(18, 12, 46, 0.72)',
    gap: spacing.sm,
  },
  personMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  personName: { color: palette.ink, fontFamily: fonts.display, fontSize: 13.5 },
  personSub: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11.5 },
  bio: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 12, lineHeight: 18 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  mutual: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11, flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  status: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 11.5 },
  link: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 11.5 },
  ghost: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  subtitle: {
    color: palette.inkDim,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
});
