import type {
  FeedResponse,
  LoginPayload,
  MessageResponse,
  PickedImage,
  Post,
  RegisterPayload,
  RegisterResponse,
  TokenPair,
  User,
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
