/** Эндпоинты ленты и профилей, которые уже есть в бэкенде. */

import { apiRequest } from './client';
import { extensionFor, prepareImageForUpload } from './images';
import type { FeedOut, PostOut, UserPublicOut } from './types';

export async function apiFeed(limit = 40, offset = 0): Promise<FeedOut> {
  return apiRequest<FeedOut>(`/feed?limit=${limit}&offset=${offset}`, { auth: false });
}

export async function apiCreatePost(text: string, image?: Blob): Promise<PostOut> {
  const form = new FormData();
  if (text) form.append('text', text);
  if (image) {
    const prepared = await prepareImageForUpload(image);
    form.append('file', prepared, `post.${extensionFor(prepared)}`);
  }
  return apiRequest<PostOut>('/posts', { method: 'POST', form });
}

export async function apiDeletePost(postId: string): Promise<void> {
  await apiRequest<void>(`/posts/${postId}`, { method: 'DELETE' });
}

export async function apiGetUser(userId: string): Promise<UserPublicOut> {
  return apiRequest<UserPublicOut>(`/users/${userId}`, { auth: false });
}
