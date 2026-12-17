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
  /** Аватар из API; в демо-режиме обычно отсутствует. */
  avatarUrl?: string;
  /** Статус почты из GET /users/me. */
  emailConfirmed?: boolean;
}

export type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none' | 'blocked';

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

/** Снимок исходной записи внутри репоста. */
export interface RepostSource {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  text: string;
  image?: string;
  createdAt: string;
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
  /** Запись-репост: показываем исходник цитатой. */
  repostOf?: RepostSource;
  /** Сколько раз запись репостнули (демо-счётчик). */
  reposts?: number;
}

export interface ProfileStats {
  posts: number;
  friends: number;
  likes: number;
}

/** Оформление профиля повторяет настройки карточек: шаблон, акцент, планета. */
export type ProfileCoverSize = 'compact' | 'regular' | 'tall';

export interface ProfileStyle {
  /** id из CARD_TEMPLATES: те же градиенты, что у карточек. */
  templateId: string;
  accent: string;
  planet: 'left' | 'right' | 'none';
  coverSize: ProfileCoverSize;
  showStats: boolean;
  /** Своё фото обложки: data URL в демо, путь из API при интеграции. */
  coverImage?: string | null;
  /** Приближение фото обложки, 1–2.5. */
  coverZoom?: number;
  /** Вертикальный фокус кадра, 0–100. */
  coverShift?: number;
}

export interface ProfileSettings {
  /** Закрытый профиль: посты и друзья только для друзей. */
  isPrivate: boolean;
  style: ProfileStyle;
}

export interface ProfileData {
  person: Person;
  stats: ProfileStats;
  posts: Post[];
  friends: Person[];
  settings: ProfileSettings;
  /** Профиль закрыт для текущего зрителя. */
  locked?: boolean;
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
  blocked: Person[];
  suggested: Person[];
}

export interface NewPostInput {
  text: string;
  /** data-URL единственного фото или undefined. */
  image?: string;
}

export interface ProfileUpdate {
  name: string;
  bio: string;
  location: string;
  /** Настройки оформления/приватности: локальное демо, в API их нет. */
  isPrivate?: boolean;
  style?: ProfileStyle;
}
