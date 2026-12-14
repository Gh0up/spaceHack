import { create } from 'zustand';
import { friendsApi } from '../api/endpoints';
import type { FriendRequest, User } from '../types';

interface FriendsState {
  friends: User[];
  requests: FriendRequest[];
  loading: boolean;
  error: string | null;
  fetchAll: () => Promise<void>;
  respond: (id: string, accept: boolean) => Promise<void>;
}

export const useFriendsStore = create<FriendsState>((set, get) => ({
  friends: [],
  requests: [],
  loading: false,
  error: null,

  async fetchAll() {
    set({ loading: true, error: null });
    try {
      const [friends, requests] = await Promise.all([
        friendsApi.list(),
        friendsApi.requests(),
      ]);
      set({ friends, requests, loading: false });
    } catch (e: any) {
      set({ loading: false, error: e?.detail ?? e?.message ?? 'Ошибка' });
    }
  },

  async respond(id, accept) {
    try {
      await friendsApi.respond(id, accept);
      await get().fetchAll();
    } catch (e: any) {
      set({ error: e?.detail ?? e?.message ?? 'Ошибка' });
    }
  },
}));