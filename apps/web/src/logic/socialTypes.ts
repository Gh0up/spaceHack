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
  /** Только для своего профиля из GET /users/me. */
  emailConfirmed?: boolean;
}

export type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';

export interface Person extends SocialUser {
  relation: Relation;
  mutualFriends: number;
}

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  /** ISO-строка; форматирование «5 мин назад» — на вёрстке. */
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

export type FriendTab = 'friends' | 'incoming' | 'search';

export interface FriendsData {
  friends: Person[];
  incoming: Person[];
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
}
