import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { PageHeader, Screen, SectionTitle } from '../ui/Screen';
import { Avatar } from '../ui/Avatar';
import { Notice } from '../ui/Notice';
import { ProfileCover } from './ProfileCover';
import { EditProfileModal } from './EditProfileModal';
import { SecurityModal } from './SecurityModal';
import { Composer } from '../feed/Composer';
import { PostCard } from '../feed/PostCard';
import { Lightbox } from '../ui/Lightbox';
import { usersApi } from '../../api/endpoints';
import { useAuthStore } from '../../store/useAuthStore';
import { usePrefsStore } from '../../store/usePrefsStore';
import { useFeedStore } from '../../store/useFeedStore';
import { DEMO_PEOPLE, personById } from '../../logic/demoPeople';
import { fonts, palette, radius, spacing } from '../../theme/tokens';
import type { Post } from '../../types';

export function ProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);
  const setUser = useAuthStore((state) => state.setUser);
  const refreshUser = useAuthStore((state) => state.refreshUser);

  const city = usePrefsStore((state) => state.city);
  const cover = usePrefsStore((state) => state.cover);
  const showStats = usePrefsStore((state) => state.showStats);
  const privateProfile = usePrefsStore((state) => state.privateProfile);
  const localAvatar = usePrefsStore((state) => state.localAvatar);
  const friends = usePrefsStore((state) => state.friends);
  const likes = usePrefsStore((state) => state.likes);

  const posts = useFeedStore((state) => state.posts);
  const fetchFeed = useFeedStore((state) => state.fetchFeed);
  const deletePost = useFeedStore((state) => state.deletePost);
  const repostPost = useFeedStore((state) => state.repostPost);

  const [editing, setEditing] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);

  useEffect(() => {
    if (isDemo) return;
    let alive = true;
    void usersApi
      .getMe()
      .then((next) => {
        if (alive) setUser(next);
      })
      .catch(() => {
        // Сессию проверит интерсептор — здесь просто остаёмся на локальных данных.
      });
    return () => {
      alive = false;
    };
  }, [isDemo, setUser]);

  const ownPosts = useMemo(
    () => posts.filter((post) => post.author_id === user?.id),
    [posts, user?.id],
  );

  const friendList = useMemo(
    () => friends.map((id) => personById(id)).filter(Boolean) as typeof DEMO_PEOPLE,
    [friends],
  );

  const avatarUri = localAvatar || user?.avatar_url || null;
  const displayName = user?.display_name || user?.username || 'Путешественник';
  const cityLabel = city || (isDemo ? 'Москва' : 'Орбита');

  const refresh = async () => {
    setRefreshing(true);
    try {
      await fetchFeed();
      if (!isDemo) await refreshUser();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaved = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3200);
  };

  const handleDelete = async (post: Post) => {
    try {
      await deletePost(post.id);
    } catch {
      setSaved(false);
    }
  };

  return (
    <Screen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={palette.cyan}
          colors={[palette.cyan]}
        />
      }
    >
      <PageHeader
        title="Профиль"
        eyebrow="мой экипаж"
        lead="Обложка, город и записи. Композер живёт здесь — лента только читает."
      />

      <ProfileCover
        name={displayName}
        username={user?.username || 'guest'}
        city={cityLabel}
        bio={user?.bio ?? null}
        avatarUri={avatarUri}
        cover={cover}
        stats={{ posts: ownPosts.length, friends: friendList.length, likes: Object.keys(likes).length }}
        showStats={showStats}
        isOwn
        isPrivate={privateProfile}
        onEdit={() => setEditing(true)}
        onSecurity={() => setSecurityOpen(true)}
        onCards={() => router.push('/(tabs)/cards')}
        onOpenAvatar={avatarUri ? () => setViewer(avatarUri) : undefined}
      />

      {saved ? <Notice tone="success">Профиль обновлён. Изменения уже в ленте.</Notice> : null}

      <Composer />

      <View style={{ gap: spacing.md }}>
        <SectionTitle>Посты</SectionTitle>
        {ownPosts.length === 0 ? (
          <Text style={s.ghost}>Вы ещё ничего не публиковали.</Text>
        ) : (
          <View style={{ gap: spacing.md }}>
            {ownPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDelete={handleDelete}
                onRepost={(item) => repostPost(item)}
              />
            ))}
          </View>
        )}
      </View>

      <View style={s.friendsCard}>
        <SectionTitle>Мой экипаж</SectionTitle>
        <View style={{ gap: 4, marginTop: 10 }}>
          {friendList.map((person) => (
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
        <Pressable style={s.friendsLink} onPress={() => router.push('/(tabs)/friends')}>
          <Text style={s.friendsLinkText}>Все друзья и заявки</Text>
          <Ionicons name="arrow-forward" size={15} color={palette.cyan} />
        </Pressable>
      </View>

      <Text style={s.note}>
        {isDemo
          ? 'Демо: имя, город, обложка и записи хранятся на устройстве.'
          : 'FastAPI хранит имя и био. Город, обложка, приватность и двухфакторка — локально.'}
      </Text>

      <EditProfileModal visible={editing} onClose={() => setEditing(false)} onSaved={handleSaved} />
      <SecurityModal visible={securityOpen} onClose={() => setSecurityOpen(false)} />
      <Lightbox uri={viewer} caption={displayName} onClose={() => setViewer(null)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  ghost: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 13 },
  friendsCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(18, 12, 46, 0.72)',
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
  friendsLink: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: palette.line,
  },
  friendsLinkText: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12 },
  note: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 10.5, lineHeight: 16 },
});
