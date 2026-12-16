import type { Post } from '../types';
import { DEMO_IMAGES } from './demoImages';

/**
 * Демо-лента: приложение должно показывать продукт и без бэкенда.
 * Тексты и авторы повторяют демо-заглушку веба, фото — те же три кадра.
 */

const [POST_IMAGE_1, POST_IMAGE_2, POST_IMAGE_3] = DEMO_IMAGES;

const startedAt = Date.now();
const ago = (hours: number) => new Date(startedAt - hours * 3600 * 1000).toISOString();

const SEED: Post[] = [
  {
    id: 'demo-post-1',
    author_id: 'u-miroslav',
    author_username: 'miroslav',
    author_display_name: 'Мирослав Федечкин',
    author_avatar_url: null,
    text: 'Сегодня орбита особенно тихая. Собрал три старых снимка в одну карточку — кажется, это лучший способ хранить воспоминания. @nika, смотри, что получилось.',
    image_url: POST_IMAGE_1,
    created_at: ago(1.2),
  },
  {
    id: 'demo-post-2',
    author_id: 'u-alisa',
    author_username: 'alisa',
    author_display_name: 'Алиса Орлова',
    author_avatar_url: null,
    text: 'Закат с высоты 400 км. Кофе в невесомости всё ещё плохая идея, но вид стоит риска.',
    image_url: POST_IMAGE_2,
    created_at: ago(3.4),
  },
  {
    id: 'demo-post-3',
    author_id: 'u-demo',
    author_username: 'demo',
    author_display_name: 'Демо Пользователь',
    author_avatar_url: null,
    text: 'Аккаунт для тестов. Можно лайкать и комментировать без последствий — всё живёт на этом устройстве.',
    image_url: null,
    created_at: ago(5.1),
  },
  {
    id: 'demo-post-4',
    author_id: 'u-nika',
    author_username: 'nika',
    author_display_name: 'Ника Соколова',
    author_avatar_url: null,
    text: 'Рисую космос плоскими слоями, потому что так честнее. Никакого фотошопа — только цвет, орбиты и немного смелости.',
    image_url: POST_IMAGE_3,
    created_at: ago(8.6),
  },
  {
    id: 'demo-post-5',
    author_id: 'u-timur',
    author_username: 'timur',
    author_display_name: 'Тимур Ким',
    author_avatar_url: null,
    text: 'Пишу про спутники и антенны. Если хотите понять, как работает связь на орбите — начните с антенны и терпения.',
    image_url: null,
    created_at: ago(13),
  },
  {
    id: 'demo-post-6',
    author_id: 'u-lev',
    author_username: 'lev',
    author_display_name: 'Лев Гринберг',
    author_avatar_url: null,
    text: 'Собрал плейлист для долгого перелёта. Без чатов — только лента и карточки, как и обещали.',
    image_url: null,
    created_at: ago(21),
  },
];

/** Живая копия: лайки, посты и репосты в демо-режиме не трогают сид. */
let demoPosts: Post[] = SEED.map((post) => ({ ...post }));

export function demoFeed(): Post[] {
  return demoPosts;
}

export function demoCreatePost(post: Post): void {
  demoPosts = [post, ...demoPosts];
}

export function demoDeletePost(postId: string): void {
  demoPosts = demoPosts.filter((post) => post.id !== postId);
}

export function demoInsertRepost(post: Post): void {
  demoPosts = [post, ...demoPosts];
}

export function resetDemoFeed(): void {
  demoPosts = SEED.map((post) => ({ ...post }));
}
