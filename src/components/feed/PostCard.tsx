import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Avatar } from '../ui/Avatar';
import { Lightbox } from '../ui/Lightbox';
import { resolveMediaUrl } from '../../api/config';
import { useAuthStore } from '../../store/useAuthStore';
import { usePrefsStore, type Comment } from '../../store/usePrefsStore';
import { formatRelative, plural } from '../../utils/format';
import { fonts, palette, radius, spacing } from '../../theme/tokens';
import type { Post } from '../../types';

const LONG_TEXT = 420;
const NO_COMMENTS: Comment[] = [];

function seedLikes(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 997;
  return 2 + (hash % 21);
}

interface Props {
  post: Post;
  onDelete?: (post: Post) => void;
  onRepost?: (post: Post) => void;
}

/**
 * Запись ленты: автор, фото без обрезки (поля заполняет размытая копия),
 * лайк, комментарии и репост. Соцдействия локальные — в API их пока нет.
 */
export function PostCard({ post, onDelete, onRepost }: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const currentUser = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);

  const liked = usePrefsStore((state) => Boolean(state.likes[post.id]));
  const toggleLike = usePrefsStore((state) => state.toggleLike);
  const comments = usePrefsStore((state) => state.comments[post.id] ?? NO_COMMENTS);
  const addComment = usePrefsStore((state) => state.addComment);

  const [viewer, setViewer] = useState<string | null>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const [mediaWidth, setMediaWidth] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [reposted, setReposted] = useState(false);

  const authorName = post.author_display_name || post.author_username || 'Пользователь';
  const authorHandle = post.author_username ? `@${post.author_username}` : '';
  const avatar = resolveMediaUrl(post.author_avatar_url);
  const image = resolveMediaUrl(post.image_url);
  const quote = post.repost_of ?? null;
  const quoteImage = resolveMediaUrl(quote?.image_url);
  const isOwn = Boolean(currentUser && currentUser.id === post.author_id);
  const baseLikes = seedLikes(post.id);
  const likes = baseLikes + (liked ? 1 : 0);
  const body = (post.text ?? '').trim();
  const isLong = body.length > LONG_TEXT;
  const postWidth = screenWidth - spacing.lg * 2 - 36;
  const mediaHeight = aspect
    ? Math.min(520, Math.max(150, (mediaWidth || postWidth) * aspect))
    : Math.min(320, (mediaWidth || postWidth) * 1.1);

  const openAuthor = () => {
    if (isOwn) router.push('/(tabs)/profile');
    else if (post.author_id) router.push(`/user/${post.author_id}`);
  };

  const renderText = (value: string) => {
    const parts = value.split(/(@[a-zA-Z0-9_]{2,32})/g);
    return parts.map((part, index) => {
      if (part.startsWith('@') && part.length > 2) {
        const handle = part.slice(1);
        const known = handle.toLowerCase() === (post.author_username ?? '').toLowerCase();
        return (
          <Text
            key={index}
            style={s.mention}
            onPress={known ? openAuthor : undefined}
            suppressHighlighting
          >
            {part}
          </Text>
        );
      }
      return <Text key={index}>{part}</Text>;
    });
  };

  const submitComment = () => {
    const text = draft.trim();
    if (!text || !currentUser) return;
    addComment(post.id, text, currentUser.display_name || currentUser.username);
    setDraft('');
    setCommentsOpen(true);
  };

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Pressable onPress={openAuthor} accessibilityLabel={`Профиль ${authorName}`}>
          <Avatar name={authorName} username={post.author_username} uri={avatar} size={44} />
        </Pressable>

        <Pressable style={s.meta} onPress={openAuthor}>
          <Text style={s.author} numberOfLines={1}>
            {authorName}
          </Text>
          <View style={s.subRow}>
            {authorHandle ? <Text style={s.sub}>{authorHandle}</Text> : null}
            {authorHandle ? <Text style={s.dot}>·</Text> : null}
            <Text style={s.sub}>{formatRelative(post.created_at)}</Text>
            {quote ? (
              <>
                <Text style={s.dot}>·</Text>
                <Text style={s.badge}>репост</Text>
              </>
            ) : null}
          </View>
        </Pressable>

        {onDelete && isOwn ? (
          confirming ? (
            <View style={s.confirm}>
              <Pressable
                onPress={() => {
                  setConfirming(false);
                  onDelete(post);
                }}
                style={s.confirmYes}
              >
                <Text style={s.confirmYesText}>Удалить</Text>
              </Pressable>
              <Pressable onPress={() => setConfirming(false)} style={s.confirmNo}>
                <Text style={s.confirmNoText}>Отмена</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => setConfirming(true)}
              hitSlop={10}
              style={s.delete}
              accessibilityLabel="Удалить запись"
            >
              <Ionicons name="trash-outline" size={15} color={palette.inkFaint} />
            </Pressable>
          )
        ) : null}
      </View>

      {image && !quote ? (
        <Pressable
          style={[s.media, { height: mediaHeight }]}
          onPress={() => setViewer(image)}
          onLayout={(event) => setMediaWidth(event.nativeEvent.layout.width)}
          accessibilityLabel="Открыть фото в полном размере"
        >
          <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={26} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6, 4, 20, 0.24)' }]} />
          <Image
            source={{ uri: image }}
            style={s.photo}
            contentFit="contain"
            transition={180}
            onLoad={(event) => {
              const { width, height } = event.source;
              if (width && height) setAspect(height / width);
            }}
          />
        </Pressable>
      ) : null}

      {body ? (
        <Text
          style={s.body}
          numberOfLines={isLong && !expanded ? 6 : undefined}
        >
          {renderText(body)}
        </Text>
      ) : null}

      {isLong ? (
        <Pressable onPress={() => setExpanded((value) => !value)}>
          <Text style={s.more}>{expanded ? 'Свернуть' : 'Читать дальше'}</Text>
        </Pressable>
      ) : null}

      {quote ? (
        <View style={s.quote}>
          <View style={s.quoteHead}>
            <Text style={s.quoteName}>{quote.author_name}</Text>
            {quote.author_username ? (
              <Text style={s.quoteUser}>@{quote.author_username}</Text>
            ) : null}
            <Text style={s.dot}>·</Text>
            <Text style={s.sub}>{formatRelative(quote.created_at)}</Text>
          </View>
          {quote.text ? <Text style={s.quoteText}>{renderText(quote.text)}</Text> : null}
          {quoteImage ? (
            <Pressable onPress={() => setViewer(quoteImage)} style={s.quoteMedia}>
              <Image
                source={{ uri: quoteImage }}
                style={{ width: '100%', height: 220 }}
                contentFit="contain"
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={s.actions}>
        <Pressable
          onPress={() => toggleLike(post.id)}
          style={[s.action, liked && s.actionLiked]}
          accessibilityRole="button"
          accessibilityState={{ selected: liked }}
        >
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={16}
            color={liked ? '#FFB3D2' : palette.inkMuted}
          />
          <Text style={[s.actionText, liked && { color: '#FFB3D2' }]}>{likes}</Text>
        </Pressable>

        <Pressable
          onPress={() => setCommentsOpen((open) => !open)}
          style={s.action}
          accessibilityRole="button"
          accessibilityState={{ expanded: commentsOpen }}
        >
          <Ionicons name="chatbubble-outline" size={15} color={palette.inkMuted} />
          <Text style={s.actionText}>
            {comments.length > 0
              ? `${comments.length} ${plural(comments.length, 'комментарий', 'комментария', 'комментариев')}`
              : 'Комментировать'}
          </Text>
        </Pressable>

        {isDemo && onRepost && !quote ? (
          <Pressable
            onPress={() => {
              if (reposted) return;
              onRepost(post);
              setReposted(true);
            }}
            disabled={reposted}
            style={s.action}
          >
            <Ionicons
              name="repeat-outline"
              size={16}
              color={reposted ? palette.cyan : palette.inkMuted}
            />
            <Text style={[s.actionText, reposted && { color: palette.cyan }]}>
              {reposted ? 'У вас в ленте' : 'Репост'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {commentsOpen ? (
        <View style={s.comments}>
          {comments.map((comment) => (
            <View key={comment.id} style={s.commentItem}>
              <Avatar name={comment.author} size={26} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={s.commentHead}>
                  <Text style={s.commentName}>{comment.author}</Text>
                  <Text style={s.sub}>{formatRelative(comment.createdAt)}</Text>
                </View>
                <Text style={s.commentText}>{comment.text}</Text>
              </View>
            </View>
          ))}

          <View style={s.commentForm}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Написать комментарий…"
              placeholderTextColor={palette.inkFaint}
              maxLength={280}
              style={s.commentInput}
              onSubmitEditing={submitComment}
              returnKeyType="send"
            />
            <Pressable
              onPress={submitComment}
              disabled={!draft.trim()}
              style={[s.send, !draft.trim() && { opacity: 0.4 }]}
              accessibilityLabel="Отправить комментарий"
            >
              <Ionicons name="send" size={15} color={palette.cyan} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <Lightbox uri={viewer} caption={`Фото ${authorName}`} onClose={() => setViewer(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.line,
    padding: 18,
    overflow: 'hidden',
    backgroundColor: 'rgba(19, 13, 48, 0.9)',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  meta: { flex: 1, gap: 3 },
  author: {
    color: palette.ink,
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: -0.2,
  },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  sub: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11.5 },
  dot: { color: palette.inkFaint, opacity: 0.6, fontSize: 11 },
  badge: {
    color: palette.inkDim,
    fontFamily: fonts.medium,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: 'rgba(139, 109, 255, 0.35)',
    borderRadius: radius.pill,
    backgroundColor: 'rgba(139, 109, 255, 0.12)',
  },
  delete: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirm: { flexDirection: 'row', gap: 6 },
  confirmYes: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 116, 151, 0.4)',
    backgroundColor: 'rgba(255, 116, 151, 0.14)',
  },
  confirmYesText: { color: palette.danger, fontFamily: fonts.medium, fontSize: 11 },
  confirmNo: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.line,
  },
  confirmNoText: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 11 },
  media: {
    marginTop: spacing.md,
    marginBottom: 2,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(168, 150, 255, 0.12)',
    backgroundColor: palette.deep,
    justifyContent: 'center',
  },
  photo: { width: '100%', height: '100%' },
  body: {
    marginTop: spacing.md,
    color: palette.inkDim,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 22,
  },
  mention: { color: palette.cyan, fontFamily: fonts.medium },
  more: { marginTop: 4, color: palette.cyan, fontFamily: fonts.medium, fontSize: 12 },
  quote: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 16,
    backgroundColor: 'rgba(7, 4, 28, 0.5)',
    gap: 6,
  },
  quoteHead: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  quoteName: { color: palette.ink, fontFamily: fonts.display, fontSize: 12.5 },
  quoteUser: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 11.5 },
  quoteText: { color: palette.inkDim, fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  quoteMedia: { marginTop: 6, borderRadius: 12, overflow: 'hidden', backgroundColor: palette.deep },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: spacing.md, flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(12, 8, 34, 0.5)',
  },
  actionLiked: {
    borderColor: 'rgba(255, 143, 199, 0.42)',
    backgroundColor: 'rgba(255, 143, 199, 0.1)',
  },
  actionText: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 11.5 },
  comments: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: palette.line, gap: spacing.md },
  commentItem: { flexDirection: 'row', gap: spacing.sm },
  commentHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  commentName: { color: palette.inkDim, fontFamily: fonts.semibold, fontSize: 12 },
  commentText: { color: palette.inkDim, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  commentForm: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  commentInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(7, 4, 28, 0.6)',
    color: palette.ink,
    fontFamily: fonts.body,
    fontSize: 13,
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.lineStrong,
    backgroundColor: 'rgba(99, 230, 255, 0.1)',
  },
});
