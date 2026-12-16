import { create } from 'zustand';
import {
  createPost as apiCreatePost,
  deletePost as apiDeletePost,
  getFeed,
} from '../api/endpoints';
import { getErrorMessage } from '../api/errors';
import { demoCreatePost, demoDeletePost, demoFeed, demoInsertRepost, resetDemoFeed } from '../logic/demoFeed';
import { useAuthStore } from './useAuthStore';
import type { PickedImage, Post } from '../types';

const PAGE_SIZE = 20;

export interface FeedState {
  posts: Post[];
  total: number;
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;

  fetchFeed: () => Promise<void>;
  loadMore: () => Promise<void>;
  createPost: (text?: string, image?: PickedImage) => Promise<Post>;
  deletePost: (postId: string) => Promise<void>;
  /** Репост живёт локально: в API такого эндпоинта нет. */
  repostPost: (post: Post) => Post;
  clearError: () => void;
  /** После выхода из демо лента не должна показывать чужие записи. */
  reset: () => void;
}

export const useFeedStore = create<FeedState>((set, get) => ({
  posts: [],
  total: 0,
  hasMore: false,
  isLoading: false,
  isLoadingMore: false,
  error: null,

  clearError: () => set({ error: null }),

  reset: () => {
    resetDemoFeed();
    set({ posts: [], total: 0, hasMore: false, error: null, isLoading: false });
  },

  async fetchFeed() {
    if (useAuthStore.getState().isDemo) {
      const posts = demoFeed();
      set({ posts, total: posts.length, hasMore: false, isLoading: false, error: null });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const res = await getFeed(PAGE_SIZE, 0);
      set({
        posts: res.items,
        total: res.total,
        hasMore: res.items.length < res.total,
        isLoading: false,
      });
    } catch (e) {
      set({ isLoading: false, error: getErrorMessage(e, 'Не удалось загрузить ленту') });
    }
  },

  async loadMore() {
    const { posts, hasMore, isLoading, isLoadingMore } = get();
    if (!hasMore || isLoading || isLoadingMore) return;
    if (useAuthStore.getState().isDemo) return;

    set({ isLoadingMore: true });
    try {
      // Бэкенд пагинирует через limit/offset (GET /feed).
      const res = await getFeed(PAGE_SIZE, posts.length);
      const merged = [...get().posts, ...res.items];
      set({
        posts: merged,
        total: res.total,
        hasMore: res.items.length > 0 && merged.length < res.total,
        isLoadingMore: false,
      });
    } catch (e) {
      set({ isLoadingMore: false, error: getErrorMessage(e, 'Не удалось загрузить ещё посты') });
    }
  },

  async createPost(text, image) {
    const auth = useAuthStore.getState();
    const body = text?.trim() ? text.trim() : null;

    if (auth.isDemo && auth.user) {
      const created: Post = {
        id: `local-${Date.now()}`,
        author_id: auth.user.id,
        author_username: auth.user.username,
        author_display_name: auth.user.display_name,
        author_avatar_url: auth.user.avatar_url,
        text: body,
        image_url: image?.uri ?? null,
        created_at: new Date().toISOString(),
      };
      demoCreatePost(created);
      set({ posts: [created, ...get().posts], total: get().total + 1 });
      return created;
    }

    const created = await apiCreatePost(body ?? undefined, image);
    set({ posts: [created, ...get().posts], total: get().total + 1 });
    return created;
  },

  async deletePost(postId) {
    if (useAuthStore.getState().isDemo) {
      demoDeletePost(postId);
    } else {
      await apiDeletePost(postId);
    }
    const posts = get().posts.filter((post) => post.id !== postId);
    set({ posts, total: Math.max(0, posts.length) });
  },

  repostPost(post) {
    const auth = useAuthStore.getState();
    if (!auth.user) throw new Error('Нужно войти в аккаунт');

    const quote = post.repost_of ?? {
      author_name: post.author_display_name || post.author_username || 'Пользователь',
      author_username: post.author_username || '',
      text: post.text,
      image_url: post.image_url,
      created_at: post.created_at,
    };

    const repost: Post = {
      id: `repost-${Date.now()}`,
      author_id: auth.user.id,
      author_username: auth.user.username,
      author_display_name: auth.user.display_name,
      author_avatar_url: auth.user.avatar_url,
      text: null,
      image_url: null,
      created_at: new Date().toISOString(),
      repost_of: quote,
    };

    demoInsertRepost(repost);
    set({ posts: [repost, ...get().posts], total: get().total + 1 });
    return repost;
  },
}));
