import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { ACCENTS, COVER_TEMPLATES } from '../logic/demoPeople';
import type { ThemeName } from '../theme/tokens';

const KEY = 'spacehack.prefs.v1';

export interface Comment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CoverPrefs {
  mode: 'template' | 'photo';
  photoUri: string | null;
  templateId: string;
  accent: string;
  planet: 'left' | 'right' | 'none';
  /** Приближение кадра 1–1.8. */
  zoom: number;
  /** Сдвиг кадра по вертикали, 0–100. */
  shift: number;
  size: 'compact' | 'regular' | 'tall';
}

interface PrefsState {
  hydrated: boolean;
  theme: ThemeName;
  privateProfile: boolean;
  twoFactor: boolean;
  showStats: boolean;

  cover: CoverPrefs;
  /** Город хранится локально: в PATCH /users/me такого поля нет. */
  city: string | null;
  /** Аватар в демо-режиме: файл остаётся на устройстве. */
  localAvatar: string | null;

  friends: string[];
  requests: string[];
  outgoing: string[];
  blocked: string[];
  seenAuthors: string[];

  likes: Record<string, boolean>;
  comments: Record<string, Comment[]>;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeName) => void;
  setPrivateProfile: (value: boolean) => void;
  setTwoFactor: (value: boolean) => void;
  setShowStats: (value: boolean) => void;
  setCity: (city: string | null) => void;
  setLocalAvatar: (uri: string | null) => void;
  patchCover: (patch: Partial<CoverPrefs>) => void;

  markSeen: (authorId: string) => void;
  toggleLike: (postId: string) => void;
  addComment: (postId: string, text: string, author: string) => void;

  acceptRequest: (personId: string) => void;
  declineRequest: (personId: string) => void;
  removeFriend: (personId: string) => void;
  addFriend: (personId: string) => void;
  cancelRequest: (personId: string) => void;
  blockPerson: (personId: string) => void;
  unblockPerson: (personId: string) => void;
}

const DEFAULT_COVER: CoverPrefs = {
  mode: 'template',
  photoUri: null,
  templateId: 'orbit',
  accent: ACCENTS[0],
  planet: 'right',
  zoom: 1,
  shift: 50,
  size: 'regular',
};

const DEFAULTS = {
  theme: 'space' as ThemeName,
  privateProfile: false,
  twoFactor: false,
  showStats: true,
  cover: DEFAULT_COVER,
  city: null as string | null,
  localAvatar: null as string | null,
  friends: ['u-miroslav', 'u-alisa', 'u-demo'],
  requests: ['u-timur', 'u-nika'],
  outgoing: [] as string[],
  blocked: [] as string[],
  seenAuthors: [] as string[],
  likes: {} as Record<string, boolean>,
  comments: {} as Record<string, Comment[]>,
};

type Persisted = Omit<PrefsState, 'hydrated' | keyof Actions>;

// Маркер нужен только для типа: функции не сохраняем в AsyncStorage.
type Actions = {
  hydrate: unknown;
  setTheme: unknown;
  setPrivateProfile: unknown;
  setTwoFactor: unknown;
  setShowStats: unknown;
  setCity: unknown;
  setLocalAvatar: unknown;
  patchCover: unknown;
  markSeen: unknown;
  toggleLike: unknown;
  addComment: unknown;
  acceptRequest: unknown;
  declineRequest: unknown;
  removeFriend: unknown;
  addFriend: unknown;
  cancelRequest: unknown;
  blockPerson: unknown;
  unblockPerson: unknown;
};

function pickPersisted(state: PrefsState): Partial<Persisted> {
  return {
    theme: state.theme,
    privateProfile: state.privateProfile,
    twoFactor: state.twoFactor,
    showStats: state.showStats,
    cover: state.cover,
    city: state.city,
    localAvatar: state.localAvatar,
    friends: state.friends,
    requests: state.requests,
    outgoing: state.outgoing,
    blocked: state.blocked,
    seenAuthors: state.seenAuthors,
    likes: state.likes,
    comments: state.comments,
  };
}

function save(state: PrefsState) {
  void AsyncStorage.setItem(KEY, JSON.stringify(pickPersisted(state))).catch(() => {
    // Приватный режим или переполнение — просто не запоминаем.
  });
}

export const usePrefsStore = create<PrefsState>((set, get) => {
  const patch = (update: Partial<PrefsState>) => {
    set(update);
    save(get());
  };

  return {
    hydrated: false,
    ...DEFAULTS,
    cover: { ...DEFAULT_COVER },

    async hydrate() {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<Persisted>;
          set({
            theme: saved.theme === 'quiet' ? 'quiet' : 'space',
            privateProfile: Boolean(saved.privateProfile),
            twoFactor: Boolean(saved.twoFactor),
            showStats: saved.showStats ?? true,
            cover: { ...DEFAULT_COVER, ...(saved.cover ?? {}) },
            city: saved.city ?? null,
            localAvatar: saved.localAvatar ?? null,
            friends: saved.friends ?? DEFAULTS.friends,
            requests: saved.requests ?? DEFAULTS.requests,
            outgoing: saved.outgoing ?? [],
            blocked: saved.blocked ?? [],
            seenAuthors: saved.seenAuthors ?? [],
            likes: saved.likes ?? {},
            comments: saved.comments ?? {},
          });
        }
      } catch {
        // битые данные — остаёмся на значениях по умолчанию
      } finally {
        set({ hydrated: true });
      }
    },

    setTheme: (theme) => patch({ theme }),
    setPrivateProfile: (value) => patch({ privateProfile: value }),
    setTwoFactor: (value) => patch({ twoFactor: value }),
    setShowStats: (value) => patch({ showStats: value }),
    setCity: (city) => patch({ city }),
    setLocalAvatar: (uri) => patch({ localAvatar: uri }),
    patchCover: (update) => patch({ cover: { ...get().cover, ...update } }),

    markSeen: (authorId) => {
      if (get().seenAuthors.includes(authorId)) return;
      patch({ seenAuthors: [...get().seenAuthors, authorId] });
    },

    toggleLike: (postId) => {
      const likes = { ...get().likes };
      if (likes[postId]) delete likes[postId];
      else likes[postId] = true;
      patch({ likes });
    },

    addComment: (postId, text, author) => {
      const list = get().comments[postId] ?? [];
      const comment: Comment = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        author,
        text,
        createdAt: new Date().toISOString(),
      };
      patch({ comments: { ...get().comments, [postId]: [...list, comment] } });
    },

    acceptRequest: (personId) => {
      patch({
        friends: get().friends.includes(personId) ? get().friends : [personId, ...get().friends],
        requests: get().requests.filter((id) => id !== personId),
      });
    },

    declineRequest: (personId) => {
      patch({ requests: get().requests.filter((id) => id !== personId) });
    },

    removeFriend: (personId) => {
      patch({ friends: get().friends.filter((id) => id !== personId) });
    },

    addFriend: (personId) => {
      if (get().friends.includes(personId)) return;
      patch({ outgoing: [...get().outgoing, personId] });
    },

    cancelRequest: (personId) => {
      patch({ outgoing: get().outgoing.filter((id) => id !== personId) });
    },

    blockPerson: (personId) => {
      const state = get();
      patch({
        blocked: state.blocked.includes(personId) ? state.blocked : [personId, ...state.blocked],
        friends: state.friends.filter((id) => id !== personId),
        requests: state.requests.filter((id) => id !== personId),
        outgoing: state.outgoing.filter((id) => id !== personId),
      });
    },

    unblockPerson: (personId) => {
      patch({ blocked: get().blocked.filter((id) => id !== personId) });
    },
  };
});

/** Текущий шаблон обложки — с фолбэком, если сохранён старый id. */
export function coverTemplate(id: string) {
  return COVER_TEMPLATES.find((item) => item.id === id) ?? COVER_TEMPLATES[0];
}
