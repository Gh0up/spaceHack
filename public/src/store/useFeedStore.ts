import { create } from 'zustand';
import {
  getFeed,
  createPost as apiCreatePost,
  likePost,
  unlikePost,
} from '../api/endpoints';
import type { Post, ApiError } from '../types';

export interface FeedState {
  posts: Post[];
  page: number;
  hasMore: boolean;
  isLoading: boolean;
  error: string | null;

  fetchFeed: () => Promise<void>;
  loadMore: () => Promise<void>;
  createPost: (text: string, imageUri?: string) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  updateCommentsCount: (postId: string, delta: number) => void;
}

export const useFeedStore = create<FeedState>((set, get) => ({
  posts: [],
  page: 1,
  hasMore: true,
  isLoading: false,
  error: null,

  async fetchFeed() {
    set({ isLoading: true, error: null });
    try {
      const res = await getFeed(1, 20);
      set({
        posts: res.items,
        page: 1,
        hasMore: res.items.length < res.total,
        isLoading: false,
      });
    } catch (e: any) {
      set({ isLoading: false, error: (e as ApiError)?.detail ?? e?.message ?? 'Ошибка загрузки' });
    }
  },

  async loadMore() {
    const { page, hasMore, isLoading } = get();
    if (!hasMore || isLoading) return;
    set({ isLoading: true });
    try {
      const res = await getFeed(page + 1, 20);
      const merged = [...get().posts, ...res.items];
      set({
        posts: merged,
        page: page + 1,
        hasMore: merged.length < res.total,
        isLoading: false,
      });
    } catch (e: any) {
      set({ isLoading: false, error: (e as ApiError)?.detail ?? e?.message ?? 'Ошибка' });
    }
  },

  async createPost(text, imageUri) {
    // optimistic prepend
    const created = await apiCreatePost(text, imageUri);
    set({ posts: [created, ...get().posts] });
  },

  async toggleLike(postId) {
    const prev = get().posts;
    const target = prev.find((p) => p.id === postId);
    if (!target) return;

    // мгновенный оптимистичный UI
    set({
      posts: prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likesCount: p.likesCount + (p.likedByMe ? -1 : 1),
            }
          : p,
      ),
    });

    try {
      const res = target.likedByMe
        ? await unlikePost(postId)
        : await likePost(postId);
      set({
        posts: get().posts.map((p) =>
          p.id === postId
            ? { ...p, likedByMe: res.liked, likesCount: res.likesCount }
            : p,
        ),
      });
    } catch {
      // откат при ошибке
      set({ posts: prev });
    }
  },

  updateCommentsCount(postId, delta) {
    set({
      posts: get().posts.map((p) =>
        p.id === postId ? { ...p, commentsCount: p.commentsCount + delta } : p,
      ),
    });
  },
}));