import { create } from 'zustand';
import {
  createPost as apiCreatePost,
  deletePost as apiDeletePost,
  getFeed,
} from '../api/endpoints';
import { getErrorMessage } from '../api/errors';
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
  clearError: () => void;
}

export const useFeedStore = create<FeedState>((set, get) => ({
  posts: [],
  total: 0,
  hasMore: false,
  isLoading: false,
  isLoadingMore: false,
  error: null,

  clearError: () => set({ error: null }),

  async fetchFeed() {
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
    const created = await apiCreatePost(text, image);
    set({ posts: [created, ...get().posts], total: get().total + 1 });
    return created;
  },

  async deletePost(postId) {
    await apiDeletePost(postId);
    const posts = get().posts.filter((post) => post.id !== postId);
    set({ posts, total: Math.max(0, get().total - 1) });
  },
}));