import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sky } from '../ui/Sky';
import { Button } from '../ui/Button';
import { Notice } from '../ui/Notice';
import { Lightbox } from '../ui/Lightbox';
import { SectionTitle } from '../ui/Screen';
import { ProfileCover } from './ProfileCover';
import { PostCard } from '../feed/PostCard';
import { usersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { useAuthStore } from '../../store/useAuthStore';
import { useFeedStore } from '../../store/useFeedStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { personById, type DemoPerson } from '../../logic/demoPeople';
import { templateById } from '../../logic/cardTemplates';
import { fonts, palette, spacing } from '../../theme/tokens';
import type { Post, UserPublic } from '../../types';

interface Props {
  userId: string;
}

/**
 * Чужой профиль. Демо-люди берутся из локального экипажа, настоящие — из
 * GET /users/{id}. Дружба и приватность локальные: в API их пока нет.
 */
export function UserProfileScreen({ userId }: Props) {
  const insets = useSafeAreaInsets();
  const currentUser = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);
  const posts = useFeedStore((state) => state.posts);
  const repostPost = useFeedStore((state) => state.repostPost);

  const friends = usePrefsStore((state) => state.friends);
  const requests = usePrefsStore((state) => state.requests);
  const outgoing = usePrefsStore((state) => state.outgoing);
  const blocked = usePrefsStore((state) => state.blocked);
  const likes = usePrefsStore((state) => state.likes);
  const showStats = usePrefsStore((state) => state.showStats);
  const addFriend = usePrefsStore((state) => state.addFriend);
  const acceptRequest = usePrefsStore((state) => state.acceptRequest);
  const removeFriend = usePrefsStore((state) => state.removeFriend);
  const cancelRequest = usePrefsStore((state) => state.cancelRequest);
  const blockPerson = usePrefsStore((state) => state.blockPerson);
  const unblockPerson = usePrefsStore((state) => state.unblockPerson);

  const demoPerson: DemoPerson | undefined = personById(userId);
  const [remote, setRemote] = useState<UserPublic | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  // Пока профиль не пришёл и ошибки нет — показываем загрузку.
  const loading = !demoPerson && !remote && !error;

  useEffect(() => {
    if (demoPerson) return;
    let alive = true;
    usersApi
      .getById(userId)
      .then((data) => {
        if (alive) setRemote(data);
      })
      .catch((e) => {
        if (alive) setError(getErrorMessage(e, 'Пользователь не найден'));
      });
    return () => {
      alive = false;
    };
  }, [demoPerson, userId]);

  const authorPosts = useMemo(
    () => posts.filter((post) => post.author_id === userId),
    [posts, userId],
  );

  const name =
    demoPerson?.name || remote?.display_name || remote?.username || 'Путешественник';
  const username = demoPerson?.username || remote?.username || 'guest';
  const bio = demoPerson?.bio || remote?.bio || null;
  const city = demoPerson?.location || null;
  const avatar = demoPerson ? null : remote?.avatar_url || null;
  const coverPrefs = usePrefsStore((state) => state.cover);
  const personCover = demoPerson
    ? {
        ...coverPrefs,
        templateId: 'signal',
        accent: '#63E6FF',
        planet: 'left' as const,
      }
    : coverPrefs;
  const isOwn = Boolean(currentUser && currentUser.username === username);
  const isFriend = friends.includes(userId);
  const hasRequest = requests.includes(userId);
  const isOutgoing = outgoing.includes(userId);
  const isBlocked = blocked.includes(userId);
  const likesCount = Object.keys(likes).length;

  const relation = (() => {
    if (isOwn) {
      return (
        <Button
          title="Мой профиль"
          size="sm"
          variant="ghost"
          icon="person-outline"
          onPress={() => router.replace('/(tabs)/profile')}
        />
      );
    }
    if (isBlocked) {
      return (
        <View style={s.row}>
          <Button title="Разблокировать" size="sm" variant="ghost" onPress={() => unblockPerson(userId)} />
          <Text style={s.status}>в чёрном списке</Text>
        </View>
      );
    }
    if (isFriend) {
      return (
        <View style={s.row}>
          <Text style={s.status}>в друзьях</Text>
          {authorPosts[0] ? (
            <Button
              title="Репост"
              size="sm"
              variant="ghost"
              icon="repeat-outline"
              onPress={() => repostPost(authorPosts[0])}
            />
          ) : null}
          <Pressable onPress={() => removeFriend(userId)}>
            <Text style={s.link}>Убрать из друзей</Text>
          </Pressable>
        </View>
      );
    }
    if (hasRequest) {
      return (
        <View style={s.row}>
          <Button title="Принять заявку" size="sm" onPress={() => acceptRequest(userId)} />
          <Text style={s.status}>хочет добавить вас</Text>
        </View>
      );
    }
    if (isOutgoing) {
      return (
        <View style={s.row}>
          <Button title="Заявка отправлена" size="sm" variant="ghost" disabled />
          <Pressable onPress={() => cancelRequest(userId)}>
            <Text style={s.link}>Отменить</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={s.row}>
        <Button title="Добавить в друзья" size="sm" onPress={() => addFriend(userId)} />
        <Pressable onPress={() => blockPerson(userId)}>
          <Text style={s.link}>Блокировать</Text>
        </Pressable>
      </View>
    );
  })();

  const template = templateById(personCover.templateId);

  return (
    <View style={s.root}>
      <Sky />
      <View style={[s.bar, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/friends'))} style={s.back} accessibilityLabel="Назад">
          <Ionicons name="chevron-back" size={22} color={palette.ink} />
        </Pressable>
        <Text style={s.barTitle} numberOfLines={1}>
          {name}
        </Text>
        <View style={s.back} />
      </View>

      <ScrollView
        contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <Text style={s.ghost}>Загружаем профиль…</Text>
        ) : error ? (
          <Notice tone="danger" title="Профиль недоступен">
            {error}
          </Notice>
        ) : (
          <>
            <ProfileCover
              name={name}
              username={username}
              city={city}
              bio={bio}
              avatarUri={avatar}
              cover={personCover}
              stats={{
                posts: authorPosts.length,
                friends: isFriend ? 1 : 0,
                likes: likesCount,
              }}
              showStats={showStats}
              isOwn={false}
              isPrivate={false}
              onOpenAvatar={avatar ? () => setViewer(avatar) : undefined}
            />

            <View style={s.relation}>{relation}</View>

            <View style={s.templateNote}>
              <View style={[s.dot, { backgroundColor: template.colors[1] }]} />
              <Text style={s.note}>
                {demoPerson
                  ? 'Демо-профиль: данные и дружба хранятся на устройстве.'
                  : 'Профиль из API. Дружба, лайки и комментарии — локальные.'}
              </Text>
            </View>

            <View style={{ gap: spacing.md }}>
              <SectionTitle>Записи</SectionTitle>
              {authorPosts.length === 0 ? (
                <Text style={s.ghost}>
                  {isDemo
                    ? 'Пока нет записей: демо-лента наполняется при первом открытии.'
                    : 'У этого человека пока нет доступных записей.'}
                </Text>
              ) : (
                <View style={{ gap: spacing.md }}>
                  {authorPosts.map((post: Post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onRepost={isDemo ? (item) => repostPost(item) : undefined}
                    />
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <Lightbox uri={viewer} caption={name} onClose={() => setViewer(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: 8,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barTitle: {
    flex: 1,
    textAlign: 'center',
    color: palette.ink,
    fontFamily: fonts.display,
    fontSize: 14,
  },
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: 4,
    gap: spacing.lg,
    overflow: 'hidden',
  },
  relation: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  status: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 11.5 },
  link: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 11.5 },
  templateNote: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  note: { flex: 1, color: palette.inkFaint, fontFamily: fonts.body, fontSize: 10.5, lineHeight: 16 },
  ghost: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
});
