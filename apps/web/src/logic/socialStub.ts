/**
 * Социальная часть: мост к реальному API.
 *
 * Лента и посты, лайки, комментарии, друзья, профиль и карточки работают через
 * эндпоинты бэкенда. Локального демо-хранилища, тестовых пользователей и
 * мок-постов больше нет: если сервер недоступен, экран показывает ошибку.
 */

import { apiMe, apiUpdateMe, apiUploadAvatar } from '../api/auth';
import { ApiError, dataUrlToBlob } from '../api/client';
import { resolveMediaUrl } from '../api/config';
import {
  apiCancelRequest,
  apiComments,
  apiCreateComment,
  apiCreatePost,
  apiDeletePost,
  apiFeed,
  apiFriendStatus,
  apiFriends,
  apiIncomingRequests,
  apiOutgoingRequests,
  apiProfile,
  apiRemoveFriend,
  apiRespondRequest,
  apiSearchUsers,
  apiSendFriendRequest,
  apiSetLike,
} from '../api/social';
import { tokenStore } from '../api/tokens';
import type {
  CommentOut,
  PostOut,
  UserOut,
  UserProfileOut,
  UserPublicOut,
} from '../api/types';
import type {
  Comment,
  CommentReply,
  FeedData,
  FriendsData,
  NewPostInput,
  Person,
  Post,
  ProfileData,
  ProfileUpdate,
  SocialUser,
  UserTint,
} from './socialTypes';

// ── Переходники API → дизайн-типы ─────────────────────
const TINTS: UserTint[] = ['violet', 'blue', 'cyan', 'orchid'];

const hashOf = (value: string): number => {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
};

const tintFor = (id: string): UserTint => TINTS[hashOf(id) % TINTS.length];

const fromUserOut = (user: UserOut | UserPublicOut): SocialUser => ({
  id: user.id,
  username: user.username,
  name: user.display_name?.trim() || user.username,
  bio: user.bio ?? '',
  location: '',
  tint: tintFor(user.id),
  ...('email_confirmed' in user ? { emailConfirmed: user.email_confirmed } : {}),
  ...(user.avatar_url ? { avatarUrl: resolveMediaUrl(user.avatar_url) } : {}),
});

const fromAuthor = (post: PostOut): SocialUser => ({
  id: post.author_id,
  username: post.author_username ?? 'spacehacker',
  name: post.author_display_name?.trim() || post.author_username || 'Пользователь',
  bio: '',
  location: '',
  tint: tintFor(post.author_id),
  ...(post.author_avatar_url ? { avatarUrl: resolveMediaUrl(post.author_avatar_url) } : {}),
});

/** Пользователи, встреченные в ленте: по ним открывается профиль. */
const seenUsers = new Map<string, SocialUser>();
const seenUsernames = new Map<string, SocialUser>();
const apiRelations = new Map<string, Person['relation']>();
const apiRequestIds = new Map<string, string>();

const remember = (user: SocialUser): SocialUser => {
  seenUsers.set(user.id, user);
  seenUsernames.set(user.username, user);
  return user;
};

const relationFromApi = (status: string): Person['relation'] => {
  if (status === 'friends' || status === 'friend') return 'friend';
  if (status === 'pending' || status === 'outgoing') return 'outgoing';
  if (status === 'incoming') return 'incoming';
  if (status === 'self') return 'self';
  return 'none';
};

const GUEST: SocialUser = {
  id: 'guest',
  username: 'guest',
  name: 'Гость',
  bio: '',
  location: '',
  tint: 'violet',
};

let currentUser: SocialUser = GUEST;

const cachedSocialUser = (): SocialUser | null => {
  const raw = tokenStore.readUser<UserOut>();
  return raw ? fromUserOut(raw) : null;
};

const apiPostToPost = (post: PostOut): Post => {
  remember(fromAuthor(post));
  return {
    id: post.id,
    authorId: post.author_id,
    text: post.text ?? '',
    ...(post.image_url ? { image: resolveMediaUrl(post.image_url) } : {}),
    createdAt: post.created_at,
    likes: post.likes_count,
    liked: post.liked_by_me,
    comments: [],
    commentsCount: post.comments_count,
  };
};

const apiCommentToComment = (comment: CommentOut): Comment => {
  remember({
    id: comment.author_id,
    username: comment.author_username ?? 'spacehacker',
    name: comment.author_display_name?.trim() || comment.author_username || 'Пользователь',
    bio: '',
    location: '',
    tint: tintFor(comment.author_id),
    ...(comment.author_avatar_url ? { avatarUrl: resolveMediaUrl(comment.author_avatar_url) } : {}),
  });

  const replyTo = comment.reply_to
    ? {
        commentId: comment.reply_to.comment_id,
        authorId: comment.reply_to.author_id ?? '',
        authorName:
          comment.reply_to.author_display_name?.trim() ||
          comment.reply_to.author_username ||
          'Пользователь',
        authorUsername: comment.reply_to.author_username ?? 'spacehacker',
      }
    : undefined;

  // Автор исходного комментария тоже нужен в словаре people для подписи «ответ @…».
  if (comment.reply_to?.author_id) {
    remember({
      id: comment.reply_to.author_id,
      username: comment.reply_to.author_username ?? 'spacehacker',
      name:
        comment.reply_to.author_display_name?.trim() ||
        comment.reply_to.author_username ||
        'Пользователь',
      bio: '',
      location: '',
      tint: tintFor(comment.reply_to.author_id),
    });
  }

  return {
    id: comment.id,
    authorId: comment.author_id,
    text: comment.text,
    createdAt: comment.created_at,
    ...(replyTo ? { replyTo } : {}),
  };
};

export const userById = (id: string): SocialUser | undefined => seenUsers.get(id);

export function getCurrentUser(): SocialUser {
  const cached = cachedSocialUser();
  if (cached) currentUser = remember(cached);
  return remember(currentUser);
}

/**
 * Подтягивает текущего пользователя из `GET /users/me` и обновляет кэш.
 * Нужно, когда сессия есть, а кэш пользователя потерян (новый браузер,
 * очищенный localStorage, старый токен) — иначе профиль открывался бы как «гость».
 */
export async function refreshCurrentUser(): Promise<SocialUser | null> {
  if (!tokenStore.hasSession()) return null;
  try {
    const me = await apiMe();
    currentUser = remember(fromUserOut(me));
    return currentUser;
  } catch {
    return null;
  }
}
const toPerson = (
  user: SocialUser,
  relation?: Person['relation'],
  options?: { requestId?: string; mutualFriends?: number },
): Person => {
  const resolved = relation ?? (user.id === getCurrentUser().id ? 'self' : 'none');
  apiRelations.set(user.id, resolved);
  if (options?.requestId) apiRequestIds.set(user.id, options.requestId);
  return {
    ...user,
    relation: resolved,
    mutualFriends: options?.mutualFriends ?? 0,
    ...(options?.requestId ? { requestId: options.requestId } : {}),
  };
};

/** Лента: свежие сверху, с авторами одним словарём. */
export async function fetchFeed(): Promise<FeedData> {
  const feed = await apiFeed();
  const authors: Record<string, SocialUser> = {};
  const items = feed.items.map((post) => {
    const mapped = apiPostToPost(post);
    const author = seenUsers.get(post.author_id);
    if (author) authors[author.id] = author;
    return mapped;
  });

  // Обновляем кэш текущего пользователя, если сессия ещё жива.
  if (tokenStore.hasSession()) {
    try {
      const me = await apiMe();
      currentUser = remember(fromUserOut(me));
    } catch {
      // публичная лента доступна и без сессии
    }
  }

  return { posts: items, authors };
}

export async function createPost(input: NewPostInput): Promise<Post> {
  const image = input.image ? dataUrlToBlob(input.image) : undefined;
  const created = await apiCreatePost(input.text.trim(), image);
  return apiPostToPost(created);
}

export async function deletePost(postId: string): Promise<void> {
  await apiDeletePost(postId);
}

export async function toggleLike(
  postId: string,
  liked = false,
): Promise<Pick<Post, 'likes' | 'liked'>> {
  const state = await apiSetLike(postId, !liked);
  return { likes: state.likes_count, liked: state.liked };
}

/** Комментарии грузим при открытии блока, чтобы не делать N+1 на всю ленту. */
export async function fetchComments(postId: string): Promise<Comment[]> {
  const result = await apiComments(postId);
  return result.items.map(apiCommentToComment);
}

export async function addComment(
  postId: string,
  text: string,
  replyTo?: CommentReply,
): Promise<Comment> {
  const created = await apiCreateComment(postId, text.trim(), replyTo?.commentId);
  const comment = apiCommentToComment(created);
  // Бэкенд возвращает reply_to; старый fallback оставляем на случай неполного ответа.
  return replyTo && !comment.replyTo ? { ...comment, replyTo } : comment;
}

export async function fetchFriends(): Promise<FriendsData> {
  const [friends, incoming, outgoing] = await Promise.all([
    apiFriends(),
    apiIncomingRequests(),
    apiOutgoingRequests(),
  ]);

  const toPersonOrNull = (
    user: UserPublicOut | null,
    relation: Person['relation'],
    requestId?: string,
  ): Person | null =>
    user ? toPerson(remember(fromUserOut(user)), relation, { requestId }) : null;

  return {
    friends: friends.map((user) => toPerson(remember(fromUserOut(user)), 'friend')),
    incoming: incoming
      .map((request) => toPersonOrNull(request.from_user, 'incoming', request.id))
      .filter((person): person is Person => person !== null),
    outgoing: outgoing
      .map((request) => toPersonOrNull(request.to_user, 'outgoing', request.id))
      .filter((person): person is Person => person !== null),
  };
}

export async function respondToRequest(userId: string, accept: boolean): Promise<FriendsData> {
  let requestId = apiRequestIds.get(userId);
  if (!requestId) {
    const incoming = await apiIncomingRequests();
    requestId = incoming.find((request) => request.from_user_id === userId)?.id;
  }
  if (!requestId) throw new Error('Входящая заявка не найдена');
  await apiRespondRequest(requestId, accept);
  apiRelations.set(userId, accept ? 'friend' : 'none');
  return fetchFriends();
}

export async function sendRequest(userId: string): Promise<FriendsData> {
  await apiSendFriendRequest(userId);
  apiRelations.set(userId, 'outgoing');
  return fetchFriends();
}

export async function cancelRequest(userId: string): Promise<FriendsData> {
  let requestId = apiRequestIds.get(userId);
  if (!requestId) {
    const outgoing = await apiOutgoingRequests();
    requestId = outgoing.find((request) => request.to_user_id === userId)?.id;
  }
  if (!requestId) throw new Error('Исходящая заявка не найдена');
  await apiCancelRequest(requestId);
  apiRelations.set(userId, 'none');
  return fetchFriends();
}

export async function removeFriend(userId: string): Promise<FriendsData> {
  await apiRemoveFriend(userId);
  apiRelations.set(userId, 'none');
  return fetchFriends();
}

export async function searchPeople(query: string): Promise<Person[]> {
  const needle = query.trim();
  if (!needle) return [];
  const users = await apiSearchUsers(needle, 20);
  const people = await Promise.all(
    users.map(async (user) => {
      const socialUser = remember(fromUserOut(user));
      let relation: Person['relation'] = 'none';
      try {
        relation = relationFromApi(await apiFriendStatus(user.id));
      } catch {
        // статус не критичен для поиска
      }
      return toPerson(socialUser, relation);
    }),
  );
  return people;
}

const isUuid = (value: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** В API профиль открывается по UUID; username ищется через `/friends/search`. */
export async function fetchProfile(handle: string): Promise<ProfileData | null> {
  let me = getCurrentUser();
  if (me.id === 'guest' && tokenStore.hasSession()) {
    me = (await refreshCurrentUser()) ?? me;
  }
  if (handle === 'me' && me.id === 'guest') {
    throw new ApiError(
      0,
      'Не удалось загрузить ваш профиль. Проверьте, что бэкенд запущен, и войдите снова.',
    );
  }

  let targetId: string | null = null;

  if (handle === 'me' || handle === me.username || handle === me.id) {
    targetId = me.id === 'guest' ? null : me.id;
  } else if (isUuid(handle)) {
    targetId = handle;
  } else {
    targetId = seenUsernames.get(handle)?.id ?? null;
  }

  if (!targetId && handle !== 'me') {
    let searchError: unknown = null;
    try {
      const found = await apiSearchUsers(handle, 50);
      const needle = handle.toLowerCase();
      const exact = found.find((user) => user.username.toLowerCase() === needle);
      if (exact) {
        targetId = exact.id;
        remember(fromUserOut(exact));
      }
    } catch (error) {
      searchError = error;
    }
    // Если поиск не отработал (сеть, 401), это не «профиль не найден» —
    // показываем реальную ошибку, чтобы не путать пользователя.
    if (!targetId && searchError) throw searchError;
  }
  if (!targetId) return null;

  let data: UserProfileOut;
  try {
    data = await apiProfile(targetId, 100);
  } catch (error) {
    // «Пользователя нет» — это только 404. Остальные сбои (422, 401, сеть)
    // нельзя выдавать за отсутствующий профиль: пробрасываем сообщение наверх.
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }

  const person = toPerson(
    remember(fromUserOut(data.person)),
    relationFromApi(data.relation),
    { mutualFriends: data.mutual_friends },
  );
  const profilePosts = data.posts
    .map(apiPostToPost)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const profileFriends = data.friends.map((user) =>
    toPerson(remember(fromUserOut(user)), 'friend'),
  );

  return {
    person,
    stats: data.stats,
    posts: profilePosts,
    friends: profileFriends,
  };
}

export async function updateProfile(update: ProfileUpdate): Promise<SocialUser> {
  const me = getCurrentUser();
  const user = await apiUpdateMe({
    displayName: update.name.trim() || me.name,
    bio: update.bio.trim(),
  });
  currentUser = remember(fromUserOut(user));
  return currentUser;
}

export async function uploadAvatar(file: File): Promise<SocialUser> {
  const user = await apiUploadAvatar(file);
  currentUser = remember(fromUserOut(user));
  return currentUser;
}

