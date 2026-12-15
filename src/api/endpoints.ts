import type {
  Card,
  CardListResponse,
  CardTemplate,
  Comment,
  CommentListResponse,
  FeedResponse,
  FriendRequest,
  FriendshipStatusResponse,
  LikeStateResponse,
  LoginPayload,
  MessageResponse,
  PickedImage,
  Post,
  RegisterPayload,
  RegisterResponse,
  TokenPair,
  User,
  UserProfileResponse,
  UserPublic,
  UserUpdatePayload,
} from '../types';
import { client } from './client';
import { API_UPLOAD_TIMEOUT } from './config';
import { appendImageField } from './upload';

// ── AUTH (app/routers/auth.py) ────────────────────────
export const register = (payload: RegisterPayload) =>
  client.post<RegisterResponse>('/auth/register', payload).then((r) => r.data);

export const login = (payload: LoginPayload) =>
  client.post<TokenPair>('/auth/login', payload).then((r) => r.data);

export const refresh = (refresh_token: string) =>
  client.post<TokenPair>('/auth/refresh', { refresh_token }).then((r) => r.data);

export const logout = (refresh_token: string) =>
  client.post<MessageResponse>('/auth/logout', { refresh_token }).then((r) => r.data);

export const logoutAll = () =>
  client.post<MessageResponse>('/auth/logout-all').then((r) => r.data);

export const confirmEmail = (token: string) =>
  client
    .get<MessageResponse>('/auth/confirm-email', { params: { token } })
    .then((r) => r.data);

export const resendConfirmation = () =>
  client.post<MessageResponse>('/auth/resend-confirmation').then((r) => r.data);

// ── USERS (app/routers/users.py) ──────────────────────
export const getMe = () => client.get<User>('/users/me').then((r) => r.data);

export const usersApi = {
  getMe: () => getMe(),

  /** GET /users/{user_id} -> UserPublicOut (без email) */
  getById: (userId: string) =>
    client.get<UserPublic>(`/users/${userId}`).then((r) => r.data),

  /** GET /users/{user_id}/profile — профиль с постами, друзьями и статистикой */
  getProfile: (userId: string, limit = 20) =>
    client
      .get<UserProfileResponse>(`/users/${userId}/profile`, { params: { limit } })
      .then((r) => r.data),

  /** PATCH /users/me — JSON-тело: display_name, bio */
  updateMe: (payload: UserUpdatePayload) =>
    client.patch<User>('/users/me', payload).then((r) => r.data),

  /** POST /users/me/avatar — multipart, имя поля "file" */
  uploadAvatar: async (image: PickedImage) => {
    const form = new FormData();
    await appendImageField(form, 'file', image);
    return client.post<User>('/users/me/avatar', form, { timeout: API_UPLOAD_TIMEOUT }).then((r) => r.data);
  },
};

// ── POSTS / FEED (app/routers/posts.py) ───────────────
/** GET /feed?limit&offset -> FeedOut */
export const getFeed = (limit = 20, offset = 0) =>
  client.get<FeedResponse>('/feed', { params: { limit, offset } }).then((r) => r.data);

/** POST /posts — multipart: text + file */
export const createPost = async (text?: string, image?: PickedImage) => {
  const form = new FormData();
  if (text) form.append('text', text);
  if (image) await appendImageField(form, 'file', image);
  return client.post<Post>('/posts', form, { timeout: API_UPLOAD_TIMEOUT }).then((r) => r.data);
};

export const getPost = (postId: string) =>
  client.get<Post>(`/posts/${postId}`).then((r) => r.data);

export const deletePost = (postId: string) =>
  client.delete<void>(`/posts/${postId}`).then(() => undefined);

// ── ЛАЙКИ (app/routers/likes.py) ──────────────────────
export const setLike = (postId: string, liked: boolean) =>
  client
    .request<LikeStateResponse>({
      url: `/posts/${postId}/like`,
      method: liked ? 'POST' : 'DELETE',
    })
    .then((r) => r.data);

// ── КОММЕНТАРИИ (app/routers/comments.py) ─────────────
export const getComments = (postId: string, limit = 100, offset = 0) =>
  client
    .get<CommentListResponse>(`/posts/${postId}/comments`, { params: { limit, offset } })
    .then((r) => r.data);

export const addComment = (postId: string, text: string) =>
  client
    .post<Comment>(`/posts/${postId}/comments`, { text })
    .then((r) => r.data);

export const deleteComment = (commentId: string) =>
  client.delete<void>(`/comments/${commentId}`).then(() => undefined);

// ── ДРУЗЬЯ (app/routers/friends.py) ───────────────────
export const friendsApi = {
  list: () => client.get<UserPublic[]>('/friends').then((r) => r.data),

  search: (query: string, limit = 20) =>
    client
      .get<UserPublic[]>('/friends/search', { params: { q: query, limit } })
      .then((r) => r.data),

  incoming: () => client.get<FriendRequest[]>('/friends/requests').then((r) => r.data),

  outgoing: () =>
    client.get<FriendRequest[]>('/friends/requests/outgoing').then((r) => r.data),

  send: (toUserId: string) =>
    client
      .post<FriendRequest>('/friends/requests', { to_user_id: toUserId })
      .then((r) => r.data),

  respond: (requestId: string, accept: boolean) =>
    client
      .post<FriendRequest>(`/friends/requests/${requestId}/respond`, { accept })
      .then((r) => r.data),

  cancel: (requestId: string) =>
    client.delete<void>(`/friends/requests/${requestId}`).then(() => undefined),

  remove: (userId: string) =>
    client.delete<void>(`/friends/${userId}`).then(() => undefined),

  status: (userId: string) =>
    client
      .get<FriendshipStatusResponse>(`/friends/status/${userId}`)
      .then((r) => r.data),
};

// ── КАРТОЧКИ (app/routers/cards.py) ───────────────────
export const cardsApi = {
  list: (limit = 30, offset = 0) =>
    client
      .get<CardListResponse>('/cards', { params: { limit, offset } })
      .then((r) => r.data),

  create: (title: string, template: CardTemplate, subtitle?: string) =>
    client
      .post<Card>('/cards', {
        title,
        subtitle: subtitle ?? null,
        template,
      })
      .then((r) => r.data),

  get: (cardId: string) => client.get<Card>(`/cards/${cardId}`).then((r) => r.data),

  remove: (cardId: string) =>
    client.delete<void>(`/cards/${cardId}`).then(() => undefined),
};
