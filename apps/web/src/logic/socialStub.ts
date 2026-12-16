/**
 * Социальная часть: демо-заглушка + мост к реальному API.
 *
 * Демо-режим хранит всё в памяти вкладки. В режиме API используются реальные
 * эндпоинты бэкенда: лента/посты, лайки, комментарии, друзья, профиль и карточки.
 * Репосты и блокировки остаются демо-функциями и скрыты в API-режиме.
 */

import { apiMe, apiUpdateMe, apiUploadAvatar } from '../api/auth';
import { ApiError, dataUrlToBlob } from '../api/client';
import { isApiMode, resolveMediaUrl } from '../api/config';
import {
  apiCancelRequest,
  apiComments,
  apiCreateCard,
  apiCreateComment,
  apiCreatePost,
  apiCards,
  apiDeleteCard,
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
  CardOut,
  CardTemplate,
  CommentOut,
  PostOut,
  UserOut,
  UserProfileOut,
  UserPublicOut,
} from '../api/types';
import type {
  Comment,
  FeedData,
  FriendsData,
  NewPostInput,
  Person,
  Post,
  ProfileData,
  ProfileSettings,
  ProfileStyle,
  ProfileUpdate,
  SocialUser,
  UserTint,
} from './socialTypes';

/** Друзья/лайки/комментарии уже есть в API; блокировки и репосты — только демо. */
export const friendsAvailable = true;
export const blocksAvailable = !isApiMode;

const CURRENT_USER_ID = 'u-duchkoff';

const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const USERS: SocialUser[] = [
  {
    id: 'u-duchkoff',
    username: 'duchkoff',
    name: 'Захар Дучкофф',
    bio: 'Собираю обломки орбиты в одну ленту. Дизайн, космос и немного кода.',
    location: 'Москва',
    tint: 'violet',
  },
  {
    id: 'u-miroslav',
    username: 'miroslav',
    name: 'Мирослав Федечкин',
    bio: 'Бэкенд, FastAPI и PostgreSQL. Люблю, когда всё летает.',
    location: 'Казань',
    tint: 'blue',
  },
  {
    id: 'u-demo',
    username: 'demo',
    name: 'Демо Пользователь',
    bio: 'Аккаунт для тестов. Можно лайкать и комментировать без последствий.',
    location: 'Орбита',
    tint: 'cyan',
  },
  {
    id: 'u-alisa',
    username: 'alisa',
    name: 'Алиса Орлова',
    bio: 'Фотографирую закаты с высоты 400 км. Кофе в невесомости — плохая идея.',
    location: 'Санкт-Петербург',
    tint: 'orchid',
  },
  {
    id: 'u-timur',
    username: 'timur',
    name: 'Тимур Ким',
    bio: 'Пишу про спутники и антенны. Иногда складываю карточки-воспоминания.',
    location: 'Новосибирск',
    tint: 'blue',
  },
  {
    id: 'u-nika',
    username: 'nika',
    name: 'Ника Соколова',
    bio: 'Иллюстратор. Рисую космос плоскими слоями, потому что так честнее.',
    location: 'Екатеринбург',
    tint: 'violet',
  },
  {
    id: 'u-lev',
    username: 'lev',
    name: 'Лев Гринберг',
    bio: 'Собираю плейлисты для долгих перелётов. Без чатов — только лента.',
    location: 'Тбилиси',
    tint: 'cyan',
  },
  {
    id: 'u-margo',
    username: 'margo',
    name: 'Марго Ли',
    bio: 'Тестирую прототип и приношу самые полезные баги.',
    location: 'Алматы',
    tint: 'orchid',
  },
  {
    id: 'u-vera',
    username: 'vera',
    name: 'Вера Панина',
    bio: 'Астрофизик. Считаю орбиты и собираю чужие карточки в подборки.',
    location: 'Самара',
    tint: 'orchid',
  },
  {
    id: 'u-kos',
    username: 'kos',
    name: 'Костя Юдин',
    bio: 'Радиоинженер. Ловлю сигналы с низкой орбиты.',
    location: 'Воронеж',
    tint: 'blue',
  },
];

let relations: Record<string, 'friend' | 'incoming' | 'outgoing' | 'none' | 'blocked'> = {
  'u-miroslav': 'friend',
  'u-demo': 'friend',
  'u-alisa': 'friend',
  'u-timur': 'incoming',
  'u-nika': 'incoming',
  'u-lev': 'outgoing',
  'u-margo': 'blocked',
};

export const DEFAULT_PROFILE_STYLE: ProfileStyle = {
  templateId: 'orbit',
  accent: '#63e6ff',
  planet: 'right',
  coverSize: 'regular',
  showStats: true,
  coverImage: null,
  coverZoom: 1,
  coverShift: 50,
};

const SETTINGS_KEY = 'spacehack.profileSettings';

const DEFAULT_SETTINGS: Record<string, ProfileSettings> = {
  'u-duchkoff': {
    isPrivate: false,
    style: DEFAULT_PROFILE_STYLE,
  },
  'u-miroslav': {
    isPrivate: false,
    style: { ...DEFAULT_PROFILE_STYLE, templateId: 'signal', accent: '#9fe8ff', planet: 'left' },
  },
  'u-alisa': {
    isPrivate: false,
    style: { ...DEFAULT_PROFILE_STYLE, templateId: 'reef', accent: '#7ef0d2', planet: 'right' },
  },
  'u-margo': {
    isPrivate: true,
    style: {
      ...DEFAULT_PROFILE_STYLE,
      templateId: 'comet',
      accent: '#ff9ec4',
      planet: 'left',
      coverSize: 'compact',
      showStats: false,
    },
  },
};

function normalizeSettings(value: Partial<ProfileSettings> | undefined): ProfileSettings {
  return {
    isPrivate: Boolean(value?.isPrivate),
    style: { ...DEFAULT_PROFILE_STYLE, ...(value?.style ?? {}) },
  };
}

function readStoredSettings(): Record<string, ProfileSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<ProfileSettings>>;
    return Object.fromEntries(
      Object.entries(parsed).map(([id, value]) => [id, normalizeSettings(value)]),
    );
  } catch {
    return {};
  }
}

let profileSettings: Record<string, ProfileSettings> = {
  ...DEFAULT_SETTINGS,
  ...readStoredSettings(),
};

function persistSettings(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(profileSettings));
  } catch {
    // приватный режим браузера — настройки останутся в памяти вкладки
  }
}

function settingsFor(userId: string): ProfileSettings {
  return profileSettings[userId] ?? {
    isPrivate: false,
    style: { ...DEFAULT_PROFILE_STYLE },
  };
}

let posts: Post[] = [
  {
    id: 'p-1',
    authorId: 'u-miroslav',
    text: 'Первый день на орбите. Лента собирается, друзья подтягиваются, «машина времени» уже прогрета.',
    image: '/media/posts/post-1.jpg',
    createdAt: minutesAgo(12),
    likes: 24,
    liked: false,
    comments: [
      {
        id: 'c-1',
        authorId: 'u-alisa',
        text: 'Кольца на месте — значит, всё получилось.',
        createdAt: minutesAgo(7),
      },
    ],
  },
  {
    id: 'p-2',
    authorId: 'u-alisa',
    text: 'Нашла старую карточку-воспоминание. Тогда у нас ещё не было ленты, только одна фотография и подпись.',
    image: '/media/posts/post-2.jpg',
    createdAt: minutesAgo(38),
    likes: 51,
    liked: true,
    comments: [
      {
        id: 'c-2',
        authorId: 'u-duchkoff',
        text: 'Это же тот самый закат над Тихим океаном?',
        createdAt: minutesAgo(30),
      },
      {
        id: 'c-3',
        authorId: 'u-alisa',
        text: 'Он самый. Хорошо, что карточки остались.',
        createdAt: minutesAgo(26),
      },
    ],
  },
  {
    id: 'p-3',
    authorId: 'u-duchkoff',
    text: 'Собрал «машину времени» из пяти 2D-слоёв: туманность, два плана звёзд, warp-линии и планета. Только transform и opacity — даже на слабом ноутбуке летает.',
    createdAt: minutesAgo(122),
    likes: 18,
    liked: false,
    comments: [],
  },
  {
    id: 'p-4',
    authorId: 'u-demo',
    text: 'Тестовый пост без фото. По ТЗ в записи может быть текст и максимум одно изображение — проверяем оба варианта.',
    createdAt: minutesAgo(245),
    likes: 3,
    liked: false,
    comments: [],
  },
  {
    id: 'p-5',
    authorId: 'u-timur',
    text: 'Кто-нибудь разбирал старые антенны с «Союза»? Интересно, как они пережили вход в атмосферу.',
    image: '/media/posts/post-3.jpg',
    createdAt: minutesAgo(380),
    likes: 12,
    liked: false,
    comments: [
      {
        id: 'c-4',
        authorId: 'u-nika',
        text: 'У меня есть фото из музея — скину в карточке.',
        createdAt: minutesAgo(360),
      },
    ],
  },
  {
    id: 'p-6',
    authorId: 'u-nika',
    text: 'Плоский космос честнее фотореализма: небо должно выглядеть как небо, а не как обои.',
    createdAt: minutesAgo(520),
    likes: 33,
    liked: true,
    comments: [],
  },
];

let currentUser: SocialUser =
  USERS.find((user) => user.id === CURRENT_USER_ID) ?? USERS[0];
let sequence = 100;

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
  return {
    id: comment.id,
    authorId: comment.author_id,
    text: comment.text,
    createdAt: comment.created_at,
  };
};

const delay = (ms = 240) => new Promise<void>((resolve) => {
  window.setTimeout(resolve, ms);
});

const clonePost = (post: Post): Post => ({
  ...post,
  comments: post.comments.map((comment) => ({ ...comment })),
});

export const userById = (id: string): SocialUser | undefined =>
  isApiMode ? seenUsers.get(id) : USERS.find((user) => user.id === id);

export const userByUsername = (username: string): SocialUser | undefined =>
  isApiMode
    ? seenUsernames.get(username)
    : USERS.find((user) => user.username === username);

export function getCurrentUser(): SocialUser {
  if (isApiMode) {
    return remember(cachedSocialUser() ?? {
      id: 'guest',
      username: 'guest',
      name: 'Гость',
      bio: '',
      location: '',
      tint: 'violet',
    });
  }
  return currentUser;
}

/**
 * Подтягивает текущего пользователя из `GET /users/me` и обновляет кэш.
 * Нужно, когда сессия есть, а кэш пользователя потерян (новый браузер,
 * очищенный localStorage, старый токен) — иначе профиль открывался бы как «гость».
 */
export async function refreshCurrentUser(): Promise<SocialUser | null> {
  if (!isApiMode || !tokenStore.hasSession()) return null;
  try {
    const me = await apiMe();
    currentUser = remember(fromUserOut(me));
    return currentUser;
  } catch {
    return null;
  }
}

export function relationOf(id: string): Person['relation'] {
  if (id === getCurrentUser().id) return 'self';
  if (isApiMode) return apiRelations.get(id) ?? 'none';
  return relations[id] ?? 'none';
}

const toPerson = (
  user: SocialUser,
  relation?: Person['relation'],
  options?: { requestId?: string; mutualFriends?: number },
): Person => {
  const resolved = relation ?? relationOf(user.id);
  if (isApiMode) apiRelations.set(user.id, resolved);
  if (options?.requestId) apiRequestIds.set(user.id, options.requestId);
  return {
    ...user,
    relation: resolved,
    mutualFriends:
      options?.mutualFriends ??
      (isApiMode ? 0 : user.id === getCurrentUser().id ? 0 : ((user.id.length * 3) % 7) + 2),
    ...(options?.requestId ? { requestId: options.requestId } : {}),
  };
};

const peopleByIds = (ids: string[]): Person[] =>
  ids
    .map((id) => userById(id))
    .filter((user): user is SocialUser => Boolean(user))
    .map((user) => toPerson(user));

const friendIds = (): string[] =>
  Object.entries(relations)
    .filter(([, relation]) => relation === 'friend')
    .map(([id]) => id);

const incomingIds = (): string[] =>
  Object.entries(relations)
    .filter(([, relation]) => relation === 'incoming')
    .map(([id]) => id);

const outgoingIds = (): string[] =>
  Object.entries(relations)
    .filter(([, relation]) => relation === 'outgoing')
    .map(([id]) => id);

const blockedIds = (): string[] =>
  Object.entries(relations)
    .filter(([, relation]) => relation === 'blocked')
    .map(([id]) => id);

function statsFor(userId: string): ProfileData['stats'] {
  const own = posts.filter((post) => post.authorId === userId);
  return {
    posts: own.length,
    friends: userId === getCurrentUser().id ? friendIds().length : 0,
    likes: own.reduce((sum, post) => sum + post.likes, 0),
  };
}

/** Лента: свежие сверху, с авторами одним словарём. */
export async function fetchFeed(): Promise<FeedData> {
  if (isApiMode) {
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

  await delay(320);
  const authors: Record<string, SocialUser> = {};
  posts.forEach((post) => {
    const author = userById(post.authorId);
    if (author) authors[author.id] = author;
  });

  return {
    posts: posts
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clonePost),
    authors,
  };
}

export async function createPost(input: NewPostInput): Promise<Post> {
  if (isApiMode) {
    const image = input.image ? dataUrlToBlob(input.image) : undefined;
    const created = await apiCreatePost(input.text.trim(), image);
    const post = apiPostToPost(created);
    return post;
  }

  await delay(420);
  sequence += 1;
  const post: Post = {
    id: `p-${sequence}`,
    authorId: currentUser.id,
    text: input.text.trim(),
    ...(input.image ? { image: input.image } : {}),
    createdAt: new Date().toISOString(),
    likes: 0,
    liked: false,
    comments: [],
  };
  posts = [post, ...posts];
  return clonePost(post);
}

/** Репосты не входят в MVP и доступны только в демо-логике. */
export const repostsAvailable = !isApiMode;

export async function repostPost(postId: string): Promise<Post> {
  if (isApiMode) {
    throw new Error('Репосты не входят в MVP.');
  }

  await delay(280);
  const source = posts.find((post) => post.id === postId);
  if (!source) throw new Error('Запись не найдена');

  const author = userById(source.authorId) ?? currentUser;
  sequence += 1;
  const repost: Post = {
    id: `p-${sequence}`,
    authorId: currentUser.id,
    text: '',
    createdAt: new Date().toISOString(),
    likes: 0,
    liked: false,
    comments: [],
    repostOf: {
      id: source.id,
      authorId: source.authorId,
      authorName: author.name,
      authorUsername: author.username,
      text: source.text,
      ...(source.image ? { image: source.image } : {}),
      createdAt: source.createdAt,
    },
  };

  source.reposts = (source.reposts ?? 0) + 1;
  posts = [repost, ...posts];
  return clonePost(repost);
}

export async function deletePost(postId: string): Promise<void> {
  if (isApiMode) {
    await apiDeletePost(postId);
    return;
  }

  await delay(200);
  posts = posts.filter((post) => post.id !== postId);
}

export async function toggleLike(
  postId: string,
  liked = false,
): Promise<Pick<Post, 'likes' | 'liked'>> {
  if (isApiMode) {
    const state = await apiSetLike(postId, !liked);
    return { likes: state.likes_count, liked: state.liked };
  }

  await delay(160);
  const post = posts.find((item) => item.id === postId);
  if (!post) throw new Error('Пост не найден');

  post.liked = !post.liked;
  post.likes += post.liked ? 1 : -1;
  return { likes: post.likes, liked: post.liked };
}

/** Комментарии грузим при открытии блока, чтобы не делать N+1 на всю ленту. */
export async function fetchComments(postId: string): Promise<Comment[]> {
  if (isApiMode) {
    const result = await apiComments(postId);
    return result.items.map(apiCommentToComment);
  }

  await delay(120);
  const post = posts.find((item) => item.id === postId);
  return post ? clonePost(post).comments : [];
}

export async function addComment(postId: string, text: string): Promise<Comment> {
  if (isApiMode) {
    const created = await apiCreateComment(postId, text.trim());
    return apiCommentToComment(created);
  }

  await delay(280);
  const post = posts.find((item) => item.id === postId);
  if (!post) throw new Error('Пост не найден');

  sequence += 1;
  const comment: Comment = {
    id: `c-${sequence}`,
    authorId: currentUser.id,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  post.comments = [...post.comments, comment];
  return comment;
}

export async function fetchFriends(): Promise<FriendsData> {
  if (isApiMode) {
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
      user
        ? toPerson(remember(fromUserOut(user)), relation, { requestId })
        : null;

    return {
      friends: friends.map((user) => toPerson(remember(fromUserOut(user)), 'friend')),
      incoming: incoming
        .map((request) => toPersonOrNull(request.from_user, 'incoming', request.id))
        .filter((person): person is Person => person !== null),
      outgoing: outgoing
        .map((request) => toPersonOrNull(request.to_user, 'outgoing', request.id))
        .filter((person): person is Person => person !== null),
      blocked: [],
      suggested: [],
    };
  }

  await delay(280);
  const friends = peopleByIds(friendIds());
  const incoming = peopleByIds(incomingIds());
  const outgoing = peopleByIds(outgoingIds());
  const blocked = peopleByIds(blockedIds());
  const suggested = USERS
    .filter((user) => relationOf(user.id) === 'none')
    .map((user) => toPerson(user));

  return { friends, incoming, outgoing, blocked, suggested };
}

export async function respondToRequest(userId: string, accept: boolean): Promise<FriendsData> {
  if (isApiMode) {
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
  await delay(300);
  if (relations[userId] === 'incoming') {
    relations = { ...relations, [userId]: accept ? 'friend' : 'none' };
  }
  return fetchFriends();
}

export async function sendRequest(userId: string): Promise<FriendsData> {
  if (isApiMode) {
    await apiSendFriendRequest(userId);
    apiRelations.set(userId, 'outgoing');
    return fetchFriends();
  }
  await delay(300);
  if (relationOf(userId) === 'none') {
    relations = { ...relations, [userId]: 'outgoing' };
  }
  return fetchFriends();
}

export async function cancelRequest(userId: string): Promise<FriendsData> {
  if (isApiMode) {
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
  await delay(240);
  if (relations[userId] === 'outgoing') {
    relations = { ...relations, [userId]: 'none' };
  }
  return fetchFriends();
}

export async function removeFriend(userId: string): Promise<FriendsData> {
  if (isApiMode) {
    await apiRemoveFriend(userId);
    apiRelations.set(userId, 'none');
    return fetchFriends();
  }
  await delay(260);
  if (relations[userId] === 'friend') {
    relations = { ...relations, [userId]: 'none' };
  }
  return fetchFriends();
}

export async function blockUser(userId: string): Promise<FriendsData> {
  if (isApiMode) {
    // Блокировки не входят в API: кнопки скрыты в интерфейсе.
    return fetchFriends();
  }
  await delay(260);
  relations = { ...relations, [userId]: 'blocked' };
  return fetchFriends();
}

export async function unblockUser(userId: string): Promise<FriendsData> {
  if (isApiMode) {
    return fetchFriends();
  }
  await delay(240);
  if (relations[userId] === 'blocked') {
    relations = { ...relations, [userId]: 'none' };
  }
  return fetchFriends();
}

export async function searchPeople(query: string): Promise<Person[]> {
  if (isApiMode) {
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
  await delay(180);
  const lower = query.trim().toLowerCase();
  if (!lower) return [];

  return USERS
    .filter((user) => user.id !== currentUser.id)
    .filter((user) =>
      user.name.toLowerCase().includes(lower) ||
      user.username.toLowerCase().includes(lower) ||
      user.bio.toLowerCase().includes(lower),
    )
    .map((user) => toPerson(user));
}

const isUuid = (value: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** В API профиль открывается по UUID, в демо — по username; 'me' — всегда свой. */
export async function fetchProfile(handle: string): Promise<ProfileData | null> {
  if (isApiMode) {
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
      settings: settingsFor(data.person.id),
    };
  }

  await delay(300);
  const user = handle === 'me' ? currentUser : userByUsername(handle);
  if (!user) return null;

  const person = toPerson(user);
  const settings = settingsFor(user.id);
  const isSelf = user.id === currentUser.id;
  const isFriend = relationOf(user.id) === 'friend';

  // Закрытый профиль: посты и друзья видны только друзьям и владельцу.
  if (settings.isPrivate && !isSelf && !isFriend) {
    return {
      person,
      stats: { posts: 0, friends: 0, likes: 0 },
      posts: [],
      friends: [],
      settings,
      locked: true,
    };
  }

  const ownPosts = posts
    .filter((post) => post.authorId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(clonePost);

  const friends = isSelf
    ? peopleByIds(friendIds())
    : USERS
        .filter((other) => other.id !== user.id && relationOf(other.id) === 'friend')
        .slice(0, 6)
        .map((user) => toPerson(user));

  return { person, stats: statsFor(user.id), posts: ownPosts, friends, settings };
}

function applySettings(userId: string, update: ProfileUpdate): void {
  if (update.isPrivate === undefined && !update.style) return;
  const previous = settingsFor(userId);
  profileSettings = {
    ...profileSettings,
    [userId]: {
      isPrivate: update.isPrivate ?? previous.isPrivate,
      style: update.style ? { ...update.style } : previous.style,
    },
  };
  persistSettings();
}

export async function updateProfile(update: ProfileUpdate): Promise<SocialUser> {
  if (isApiMode) {
    const me = getCurrentUser();
    const user = await apiUpdateMe({
      displayName: update.name.trim() || me.name,
      bio: update.bio.trim(),
    });
    currentUser = remember(fromUserOut(user));
    // Приватность и оформление храним локально: в API этих полей нет,
    // в API-режиме соответствующие контролы скрыты.
    applySettings(currentUser.id, update);
    return currentUser;
  }

  await delay(360);
  const next: SocialUser = {
    ...currentUser,
    name: update.name.trim() || currentUser.name,
    bio: update.bio.trim(),
    location: update.location.trim(),
  };
  currentUser = next;

  const index = USERS.findIndex((user) => user.id === next.id);
  if (index >= 0) USERS[index] = next;
  posts = posts.map((post) =>
    post.authorId === next.id ? { ...post, authorId: next.id } : post,
  );
  applySettings(next.id, update);

  return next;
}

/** Загрузка аватара: в API — multipart, в демо — локальный object URL. */
export async function uploadAvatar(file: File): Promise<SocialUser> {
  if (isApiMode) {
    const user = await apiUploadAvatar(file);
    currentUser = remember(fromUserOut(user));
    return currentUser;
  }

  await delay(280);
  const url = URL.createObjectURL(file);
  const next: SocialUser = { ...currentUser, avatarUrl: url };
  currentUser = next;
  const index = USERS.findIndex((user) => user.id === next.id);
  if (index >= 0) USERS[index] = next;
  return next;
}

// ── Карточки: сохранение сгенерированного превью на сервере ──
const mapCard = (card: CardOut): CardOut => ({
  ...card,
  image_url: resolveMediaUrl(card.image_url) ?? card.image_url,
});

export async function fetchCards(): Promise<CardOut[]> {
  if (!isApiMode) return [];
  const result = await apiCards(50, 0);
  return result.items.map(mapCard);
}

export async function createSavedCard(input: {
  title: string;
  subtitle?: string;
  template: CardTemplate;
}): Promise<CardOut | null> {
  if (!isApiMode) return null;
  return mapCard(await apiCreateCard(input));
}

export async function deleteSavedCard(cardId: string): Promise<void> {
  if (!isApiMode) return;
  await apiDeleteCard(cardId);
}
