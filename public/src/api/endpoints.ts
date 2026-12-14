import type {
  AuthResponse,
  Card,
  Comment,
  FriendRequest,
  GenerateCardPayload,
  Paginated,
  Post,
  UpdateProfilePayload,
  User,
} from '../types';
import { client } from './client';

// ── AUTH ──────────────────────────────────────────────
export const register = (email: string, password: string) =>
  client.post<AuthResponse>('/auth/register', { email, password }).then(r => r.data);

export const login = (email: string, password: string) =>
  client.post<AuthResponse>('/auth/login', { email, password }).then(r => r.data);

export const getMe = () =>
  client.get<User>('/users/me').then(r => r.data);

// ── FEED ──────────────────────────────────────────────
export const getFeed = (page = 1, limit = 20) =>
  client.get<Paginated<Post>>('/posts', { params: { page, limit } }).then(r => r.data);

export const createPost = (text: string, imageUri?: string) => {
  const form = new FormData();
  form.append('text', text);
  if (imageUri) {
    const name = imageUri.split('/').pop() ?? 'photo.jpg';
    form.append('image', {
      uri: imageUri,
      name,
      type: 'image/jpeg',
    } as any);
  }
  return client
    .post<Post>('/posts', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then(r => r.data);
};

export const likePost = (postId: string) =>
  client.post<{ liked: boolean; likesCount: number }>(`/posts/${postId}/like`).then(r => r.data);

export const unlikePost = (postId: string) =>
  client.delete<{ liked: boolean; likesCount: number }>(`/posts/${postId}/like`).then(r => r.data);

// ── COMMENTS ──────────────────────────────────────────
export const getComments = (postId: string) =>
  client.get<Comment[]>(`/posts/${postId}/comments`).then(r => r.data);

export const addComment = (postId: string, text: string) =>
  client.post<Comment>(`/posts/${postId}/comments`, { text }).then(r => r.data);

// ── FRIENDS ───────────────────────────────────────────
export const getFriends = () =>
  client.get<User[]>('/friends').then(r => r.data);

export const sendFriendRequest = (userId: string) =>
  client.post<FriendRequest>('/friends/requests', { toUserId: userId }).then(r => r.data);

export const acceptFriendRequest = (id: string) =>
  client.post<FriendRequest>(`/friends/requests/${id}/accept`).then(r => r.data);

export const declineFriendRequest = (id: string) =>
  client.post<FriendRequest>(`/friends/requests/${id}/decline`).then(r => r.data);

// ── CARDS ─────────────────────────────────────────────
export const generateCard = (payload: GenerateCardPayload) =>
  client.post<Card>('/cards', payload).then(r => r.data);

// ── USERS (profile) ───────────────────────────────────
export const usersApi = {
  getMe: () => client.get<User>('/users/me').then(r => r.data),

  getUserById: (userId: string) =>
    client.get<User>(`/users/${userId}`).then(r => r.data),

  updateMe: (payload: UpdateProfilePayload) => {
    const form = new FormData();
    if (payload.name !== undefined) form.append('name', payload.name);
    if (payload.bio !== undefined) form.append('bio', payload.bio);
    if (payload.avatarUri) {
      const filename = payload.avatarUri.split('/').pop() ?? 'avatar.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';
      form.append('avatar', { uri: payload.avatarUri, name: filename, type } as any);
    }
    return client
      .put<User>('/users/me', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then(r => r.data);
  },
};

export const friendsApi = {
  sendRequest: (userId: string) =>
    client.post(`/friends/requests`, { userId }).then(r => r.data),

  getStatus: (userId: string) =>
    client.get<{ status: 'none' | 'pending' | 'friends' | 'incoming' }>(
      `/friends/status/${userId}`,
    ).then(r => r.data),

  // ── ДОБАВИТЬ ───────────────────────────────
  list: () =>
    client.get<User[]>('/friends').then(r => r.data),

  requests: () =>
    client.get<FriendRequest[]>('/friends/requests').then(r => r.data),

  respond: (id: string, accept: boolean) =>
    client.post(`/friends/requests/${id}/respond`, { accept }).then(r => r.data),
};