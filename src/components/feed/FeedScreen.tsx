import { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from '../ui/Sky';
import { PageHeader } from '../ui/Screen';
import { Avatar } from '../ui/Avatar';
import { Notice } from '../ui/Notice';
import { PostCard } from './PostCard';
import { useAuthStore } from '../../store/useAuthStore';
import { useFeedStore } from '../../store/useFeedStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { DEMO_PEOPLE, personById } from '../../logic/demoPeople';
import { getErrorMessage } from '../../api/errors';
import { plural } from '../../utils/format';
import { DOCK_GAP, DOCK_HEIGHT, fonts, palette, radius, spacing } from '../../theme/tokens';
import type { Post } from '../../types';

export function FeedScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const user = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);
  const { posts, isLoading, isLoadingMore, error, fetchFeed, loadMore, deletePost, repostPost } =
    useFeedStore();
  const friends = usePrefsStore((state) => state.friends);
  const requests = usePrefsStore((state) => state.requests);
  const seenAuthors = usePrefsStore((state) => state.seenAuthors);
  const markSeen = usePrefsStore((state) => state.markSeen);

  useEffect(() => {
    void fetchFeed();
  }, [fetchFeed]);

  /** Экипаж с постами: свежие сверху, просмотренные гаснут. */
  const crewStrip = useMemo(() => {
    return friends
      .map((id) => {
        const person = personById(id);
        if (!person) return null;
        const latest = posts
          .filter((post) => post.author_id === person.id && !post.repost_of)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        if (!latest) return null;
        return { person, seen: seenAuthors.includes(id) };
      })
      .filter((item): item is { person: (typeof DEMO_PEOPLE)[number]; seen: boolean } => Boolean(item))
      .sort((a, b) => Number(a.seen) - Number(b.seen))
      .slice(0, 10);
  }, [friends, posts, seenAuthors]);

  const crew = friends.map((id) => personById(id)).filter(Boolean).slice(0, 4) as (typeof DEMO_PEOPLE);

  const openFriend = (person: { id: string }) => {
    markSeen(person.id);
    router.push(`/user/${person.id}`);
  };

  const handleDelete = async (post: Post) => {
    try {
      await deletePost(post.id);
    } catch (e) {
      Alert.alert('Не получилось', getErrorMessage(e, 'Не удалось удалить запись.'));
    }
  };

  const header = (
    <View style={{ gap: spacing.lg }}>
      <PageHeader
        title="Лента"
        eyebrow="орбита"
        lead="Записи экипажа: текст и один кадр. Без чатов — только лента и карточки."
        right={
          <Pressable onPress={() => router.push('/(tabs)/profile')} accessibilityLabel="Мой профиль">
            <Avatar
              name={user?.display_name || user?.username || 'Гость'}
              username={user?.username}
              uri={user?.avatar_url}
              size={42}
            />
          </Pressable>
        }
      />

      {crewStrip.length > 0 ? (
        <View style={s.strip}>
          <Text style={s.stripLabel}>экипаж</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.stripList}>
            {crewStrip.map(({ person, seen }) => (
              <Pressable
                key={person.id}
                onPress={() => openFriend(person)}
                style={[s.stripItem, seen && s.stripItemSeen]}
                accessibilityLabel={`Открыть профиль ${person.name}`}
              >
                <Avatar name={person.name} username={person.username} size={46} tint={person.tint} ring={!seen} />
                <Text style={s.stripName} numberOfLines={1}>
                  {person.name.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {error ? (
        <Notice tone="danger" title="Не получилось">
          {error}
        </Notice>
      ) : null}

      {isLoading && posts.length === 0 ? (
        <View style={{ gap: spacing.md }}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={s.skeleton} />
          ))}
        </View>
      ) : null}

      {!isLoading && posts.length === 0 && !error ? (
        <View style={s.empty}>
          <Ionicons name="planet-outline" size={28} color={palette.inkMuted} />
          <Text style={s.emptyText}>Пока пусто. Первая запись — ваша.</Text>
          <Text style={s.emptyHint}>Откройте профиль и напишите что-нибудь.</Text>
        </View>
      ) : null}
    </View>
  );

  const footer = (
    <View style={{ gap: spacing.lg }}>
      {isLoadingMore ? <ActivityIndicator color={palette.cyan} /> : null}

      <View style={s.asideCard}>
        <Text style={s.asideTitle}>Экипаж</Text>
        <View style={{ gap: 4, marginTop: 10 }}>
          {crew.map((person) => (
            <Pressable
              key={person.id}
              onPress={() => router.push(`/user/${person.id}`)}
              style={({ pressed }) => [s.personRow, pressed && { backgroundColor: 'rgba(168,150,255,0.08)' }]}
            >
              <Avatar name={person.name} username={person.username} size={34} tint={person.tint} />
              <View style={{ flex: 1 }}>
                <Text style={s.personName}>{person.name}</Text>
                <Text style={s.personSub}>@{person.username}</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={palette.inkFaint} />
            </Pressable>
          ))}
        </View>
        <Pressable style={s.asideLink} onPress={() => router.push('/(tabs)/friends')}>
          <Text style={s.asideLinkText}>
            {requests.length > 0
              ? `${requests.length} ${plural(requests.length, 'заявка', 'заявки', 'заявок')} в друзья`
              : 'Все друзья и поиск'}
          </Text>
          <Ionicons name="arrow-forward" size={15} color={palette.cyan} />
        </Pressable>
      </View>

      <View style={[s.asideCard, s.asideAccent]}>
        <Text style={s.eyebrow}>карточка дня</Text>
        <Text style={s.asideText}>
          Соберите воспоминание из текста и одного кадра — и сохраните карточкой.
        </Text>
        <Pressable style={s.cta} onPress={() => router.push('/(tabs)/cards')}>
          <Text style={s.ctaText}>Собрать карточку</Text>
          <Ionicons name="sparkles-outline" size={16} color={palette.ink} />
        </Pressable>
      </View>

      <Text style={s.note}>
        {isDemo
          ? 'Демо: посты, лайки и комментарии живут на этом устройстве. Войти в настоящий аккаунт можно на экране входа.'
          : 'Режим API: посты, фото и профиль идут в FastAPI. Лайки, комментарии, репосты и друзья — локальные: эндпоинтов пока нет.'}
      </Text>
    </View>
  );

  return (
    <View style={s.root}>
      <Sky />
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingHorizontal: spacing.lg,
          paddingBottom: DOCK_HEIGHT + insets.bottom + DOCK_GAP + 28,
          gap: spacing.md,
        }}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        renderItem={({ item }) => (
          <PostCard post={item} onDelete={handleDelete} onRepost={(post) => repostPost(post)} />
        )}
        showsVerticalScrollIndicator={false}
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => void fetchFeed()}
            tintColor={palette.cyan}
            colors={[palette.cyan]}
          />
        }
        keyboardShouldPersistTaps="handled"
        style={{ width }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  strip: {
    padding: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(19, 13, 48, 0.74)',
    gap: 8,
  },
  stripLabel: {
    color: palette.inkFaint,
    fontFamily: fonts.semibold,
    fontSize: 9.5,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  stripList: { gap: 12, paddingBottom: 2 },
  stripItem: { width: 64, alignItems: 'center', gap: 5 },
  stripItemSeen: { opacity: 0.5 },
  stripName: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 10.5, maxWidth: 62 },
  skeleton: {
    height: 148,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(26, 19, 62, 0.7)',
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 34,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(168,150,255,0.22)',
    borderRadius: 22,
  },
  emptyText: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 13.5 },
  emptyHint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11.5 },
  asideCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(18, 12, 46, 0.72)',
  },
  asideAccent: {
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(28, 19, 66, 0.9)',
  },
  asideTitle: {
    color: palette.inkDim,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 5,
    paddingHorizontal: 6,
    marginHorizontal: -6,
    borderRadius: 12,
  },
  personName: { color: palette.inkDim, fontFamily: fonts.medium, fontSize: 12.5 },
  personSub: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11 },
  asideLink: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: palette.line,
  },
  asideLinkText: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12 },
  eyebrow: {
    color: palette.cyan,
    fontFamily: fonts.semibold,
    fontSize: 9.5,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  asideText: { color: palette.inkDim, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 19 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  ctaText: { color: palette.ink, fontFamily: fonts.semibold, fontSize: 12.5 },
  note: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 10.5, lineHeight: 16 },
});
