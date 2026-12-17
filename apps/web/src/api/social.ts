/** Эндпоинты ленты, постов, друзей, лайков, комментариев и карточек. */

import { apiRequest } from './client';
import { extensionFor, prepareImageForUpload } from './images';
import type {
  CommentListOut,
  CommentOut,
  FeedOut,
  FriendRequestOut,
  FriendshipStatus,
  LikeStateOut,
  PostOut,
  UserProfileOut,
  UserPublicOut,
} from './types';

// ── Лента и посты ─────────────────────────────────────
export async function apiFeed(limit = 40, offset = 0): Promise<FeedOut> {
  return apiRequest<FeedOut>(`/feed?limit=${limit}&offset=${offset}`);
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

// ── Лайки ─────────────────────────────────────────────
export async function apiSetLike(postId: string, liked: boolean): Promise<LikeStateOut> {
  return apiRequest<LikeStateOut>(`/posts/${postId}/like`, {
    method: liked ? 'POST' : 'DELETE',
  });
}

// ── Комментарии ───────────────────────────────────────
export async function apiComments(
  postId: string,
  limit = 100,
  offset = 0,
): Promise<CommentListOut> {
  return apiRequest<CommentListOut>(
    `/posts/${postId}/comments?limit=${limit}&offset=${offset}`,
  );
}

export async function apiCreateComment(
  postId: string,
  text: string,
  replyToCommentId?: string,
): Promise<CommentOut> {
  return apiRequest<CommentOut>(`/posts/${postId}/comments`, {
    method: 'POST',
    json: {
      text,
      ...(replyToCommentId ? { parent_id: replyToCommentId } : {}),
    },
  });
}

// ── Профили ───────────────────────────────────────────
export async function apiProfile(userId: string, limit = 20): Promise<UserProfileOut> {
  return apiRequest<UserProfileOut>(`/users/${userId}/profile?limit=${limit}`);
}

// ── Друзья ────────────────────────────────────────────
export async function apiFriends(): Promise<UserPublicOut[]> {
  return apiRequest<UserPublicOut[]>('/friends');
}

export async function apiSearchUsers(query: string, limit = 20): Promise<UserPublicOut[]> {
  return apiRequest<UserPublicOut[]>(
    `/friends/search?q=${encodeURIComponent(query)}&limit=${limit}`,
  );
}

export async function apiFriendStatus(userId: string): Promise<FriendshipStatus> {
  const result = await apiRequest<{ status: FriendshipStatus }>(`/friends/status/${userId}`);
  return result.status;
}

export async function apiIncomingRequests(): Promise<FriendRequestOut[]> {
  return apiRequest<FriendRequestOut[]>('/friends/requests');
}

export async function apiOutgoingRequests(): Promise<FriendRequestOut[]> {
  return apiRequest<FriendRequestOut[]>('/friends/requests/outgoing');
}

export async function apiSendFriendRequest(toUserId: string): Promise<FriendRequestOut> {
  return apiRequest<FriendRequestOut>('/friends/requests', {
    method: 'POST',
    json: { to_user_id: toUserId },
  });
}

export async function apiRespondRequest(
  requestId: string,
  accept: boolean,
): Promise<FriendRequestOut> {
  return apiRequest<FriendRequestOut>(`/friends/requests/${requestId}/respond`, {
    method: 'POST',
    json: { accept },
  });
}

export async function apiCancelRequest(requestId: string): Promise<void> {
  await apiRequest<void>(`/friends/requests/${requestId}`, { method: 'DELETE' });
}

export async function apiRemoveFriend(userId: string): Promise<void> {
  await apiRequest<void>(`/friends/${userId}`, { method: 'DELETE' });
}

