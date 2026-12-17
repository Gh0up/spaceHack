/**
 * Типы социальной части MVP: пользователи, посты, комментарии, друзья.
 *
 * Это контракт между вёрсткой и логикой. Реализация API — на стороне
 * разработчика логики, см. docs/logic-contract.md.
 */

/** Оттенок аватара и обложки профиля (дизайн-токен, не данные). */
export type UserTint = 'violet' | 'blue' | 'cyan' | 'orchid';

export interface SocialUser {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  tint: UserTint;
  /** Аватар из API, если загружен. */
  avatarUrl?: string;
  /** Статус почты из GET /users/me. */
  emailConfirmed?: boolean;
}

export type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';

export interface Person extends SocialUser {
  relation: Relation;
  mutualFriends: number;
  /** id заявки в API — нужен для accept/decline/cancel. */
  requestId?: string;
}

export interface CommentReply {
  /** Комментарий, на который отвечают. */
  commentId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
}

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  /** ISO-строка; форматирование «5 мин назад» — на вёрстке. */
  createdAt: string;
  /** Ответ на комментарий: отмечаем автора исходного сообщения. */
  replyTo?: CommentReply;
}

export interface Post {
  id: string;
  authorId: string;
  text: string;
  /** По ТЗ в посте не больше одного фото. */
  image?: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: Comment[];
  /** Всего комментариев из API (сами комментарии грузятся при открытии). */
  commentsCount?: number;
}

export interface ProfileStats {
  posts: number;
  friends: number;
  likes: number;
}

export interface ProfileData {
  person: Person;
  stats: ProfileStats;
  posts: Post[];
  friends: Person[];
}

export interface FeedData {
  posts: Post[];
  /** Авторы постов, чтобы не дёргать хранилище на каждый рендер. */
  authors: Record<string, SocialUser>;
}

export type FriendTab = 'friends' | 'incoming' | 'outgoing' | 'search';

export interface FriendsData {
  friends: Person[];
  incoming: Person[];
  /** Исходящие заявки: можно отменить. */
  outgoing: Person[];
}

export interface NewPostInput {
  text: string;
  /** data-URL единственного фото или undefined. */
  image?: string;
}

export interface ProfileUpdate {
  name: string;
  bio: string;
}
