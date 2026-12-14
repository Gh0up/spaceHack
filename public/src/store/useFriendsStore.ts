import { create } from 'zustand';
import { friendsApi } from '../api/endpoints';
import type { FriendRequest, User } from '../types';

interface FriendsState {
  friends: User[];
  requests: FriendRequest[];
  loading: boolean;
  fetchAll: () => Promise<void>;
  respond: (id: string, accept: boolean) => Promise<void>;
}

export const useFriendsStore = create<FriendsState>((set, get) => ({
  friends: [], requests: [], loading: false,
  async fetchAll() {
    set({ loading: true });
    try {
      const [friends, requests] = await Promise.all([friendsApi.list(), friendsApi.requests()]);
      set({ friends, requests });
    } finally { set({ loading: false }); }
  },
  async respond(id, accept) {
    await friendsApi.respond(id, accept);
    await get().fetchAll();
  },
}));    