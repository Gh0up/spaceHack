import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { fonts, palette, radius, spacing } from '../../theme/tokens';
import { templateById } from '../../logic/cardTemplates';
import type { CoverPrefs } from '../../store/usePrefsStore';
import { plural } from '../../utils/format';

const HEIGHTS = { compact: 250, regular: 292, tall: 344 } as const;

interface Props {
  name: string;
  username: string;
  city: string | null;
  bio: string | null;
  avatarUri?: string | null;
  cover: CoverPrefs;
  stats: { posts: number; friends: number; likes: number };
  showStats: boolean;
  isOwn: boolean;
  isPrivate: boolean;
  onEdit?: () => void;
  onSecurity?: () => void;
  onCards?: () => void;
  onOpenAvatar?: () => void;
}

export function ProfileCover({
  name,
  username,
  city,
  bio,
  avatarUri,
  cover,
  stats,
  showStats,
  isOwn,
  isPrivate,
  onEdit,
  onSecurity,
  onCards,
  onOpenAvatar,
}: Props) {
  const template = templateById(cover.templateId);
  const height = HEIGHTS[cover.size] ?? HEIGHTS.regular;
  const photo = cover.mode === 'photo' ? cover.photoUri : null;

  return (
    <View style={[s.cover, { height }]}>
      {photo ? (
        <View style={StyleSheet.absoluteFill}>
          <Image
            source={{ uri: photo }}
            style={{
              width: '100%',
              height: '100%',
              transform: [
                { scale: cover.zoom },
                { translateY: ((cover.shift - 50) / 100) * height * 0.35 },
              ],
            }}
            contentFit="cover"
          />
        </View>
      ) : (
        <LinearGradient
          colors={[template.colors[0], template.colors[1], template.colors[2]]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          right: -30,
          top: -40,
          width: 190,
          height: 190,
          borderRadius: 95,
          backgroundColor: cover.accent,
          opacity: 0.1,
        }}
      />

      {/* Планета обложки и её орбита. */}
      {cover.planet !== 'none' ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 44,
            ...(cover.planet === 'left' ? { left: -22 } : { right: -22 }),
            width: 116,
            height: 116,
            borderRadius: 58,
          }}
        >
          <LinearGradient
            colors={['#EFE6FF', cover.accent, '#3B1F7A']}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={{ width: 116, height: 116, borderRadius: 58 }}
          />
          <View
            style={{
              position: 'absolute',
              left: -30,
              top: 44,
              width: 176,
              height: 30,
              borderRadius: 88,
              borderWidth: 1.4,
              borderColor: cover.accent,
              opacity: 0.75,
              transform: [{ rotate: '-18deg' }],
            }}
          />
        </View>
      ) : null}

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -40,
          bottom: 40,
          width: 260,
          height: 90,
          borderRadius: 140,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.14)',
          transform: [{ rotate: '-14deg' }],
        }}
      />

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(7,4,28,0)', 'rgba(7,4,28,0.55)', 'rgba(7,4,28,0.96)']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={s.content}>
        <View style={s.head}>
          <Pressable onPress={onOpenAvatar} disabled={!onOpenAvatar} accessibilityLabel="Открыть аватар">
            <Avatar name={name} username={username} uri={avatarUri} size={76} ring />
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.name} numberOfLines={2}>{name}</Text>
            <Text style={s.handle} numberOfLines={1}>
              @{username}
              {city ? `  ·  ${city}` : ''}
            </Text>
          </View>
        </View>

        {bio ? <Text style={s.bio} numberOfLines={2}>{bio}</Text> : null}

        {showStats ? (
          <View style={s.stats}>
            <View style={s.stat}>
              <Text style={s.statValue}>{stats.posts}</Text>
              <Text style={s.statLabel}>{plural(stats.posts, 'пост', 'поста', 'постов')}</Text>
            </View>
            <View style={s.stat}>
              <Text style={s.statValue}>{stats.friends}</Text>
              <Text style={s.statLabel}>{plural(stats.friends, 'друг', 'друга', 'друзей')}</Text>
            </View>
            <View style={s.stat}>
              <Text style={s.statValue}>{stats.likes}</Text>
              <Text style={s.statLabel}>{plural(stats.likes, 'лайк', 'лайка', 'лайков')}</Text>
            </View>
          </View>
        ) : null}

        <View style={s.actions}>
          {isOwn && onEdit ? (
            <Button title="Редактировать" size="sm" variant="ghost" icon="create-outline" onPress={onEdit} />
          ) : null}
          {isOwn && onSecurity ? (
            <Button title="Безопасность" size="sm" variant="quiet" icon="lock-closed-outline" onPress={onSecurity} />
          ) : null}
          {isOwn && isPrivate ? (
            <View style={s.privacy}>
              <Ionicons name="lock-closed" size={12} color={palette.inkMuted} />
              <Text style={s.privacyText}>закрытый профиль</Text>
            </View>
          ) : null}
          <Pressable
            onPress={onCards}
            disabled={!onCards}
            style={s.cardsLink}
          >
            <Ionicons name="sparkles-outline" size={14} color={palette.inkDim} />
            <Text style={s.cardsText}>Карточка</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cover: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: palette.lineStrong,
    justifyContent: 'flex-end',
  },
  content: { padding: spacing.lg, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: {
    color: '#FFFFFF',
    fontFamily: fonts.display,
    fontSize: 23,
    letterSpacing: -0.5,
  },
  handle: { color: 'rgba(244, 241, 255, 0.72)', fontFamily: fonts.body, fontSize: 12.5 },
  bio: { color: 'rgba(244, 241, 255, 0.82)', fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18 },
  stats: { flexDirection: 'row', gap: spacing.xl, marginTop: 2 },
  stat: { gap: 1 },
  statValue: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 16 },
  statLabel: { color: 'rgba(244, 241, 255, 0.6)', fontFamily: fonts.body, fontSize: 10.5 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(7, 4, 28, 0.4)',
  },
  privacyText: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 10 },
  cardsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  cardsText: { color: palette.inkDim, fontFamily: fonts.medium, fontSize: 11.5 },
});
