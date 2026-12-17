import type { Post } from './post';
import type { User } from './user';

export interface RegisterPayload {
  email: string;
  password: string;
  username: string;
  display_name?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface RegisterResponse {
  user: User;
  message: string;
}

export interface MessageResponse {
  message: string;
}

export interface UserUpdatePayload {
  display_name?: string | null;
  bio?: string | null;
}

export interface FeedResponse {
  items: Post[];
  total: number;
  limit: number;
  offset: number;
}

export interface FeedQuery {
  limit?: number;
  offset?: number;
}

export interface PickedImage {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
}

export interface ValidationErrorItem {
  loc?: (string | number)[];
  msg?: string;
  type?: string;
}

export interface ApiErrorPayload {
  detail: string | ValidationErrorItem[];
}

export interface LikeStateResponse {
  liked: boolean;
  likes_count: number;
}

export interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  text: string;
  created_at: string;
  author_username: string | null;
  author_display_name: string | null;
  author_avatar_url: string | null;
}

export interface CommentListResponse {
  items: Comment[];
  total: number;
  limit: number;
  offset: number;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';
export type FriendshipStatus = 'self' | 'none' | 'pending' | 'incoming' | 'friends';

export interface FriendRequest {
  id: string;
  from_user_id: string;
  to_user_id: string;
  status: FriendRequestStatus;
  created_at: string;
  updated_at: string;
  from_user: import('./user').UserPublic | null;
  to_user: import('./user').UserPublic | null;
}

export interface FriendshipStatusResponse {
  status: FriendshipStatus;
}

export interface ProfileStats {
  posts: number;
  friends: number;
  likes: number;
}

export interface UserProfileResponse {
  person: import('./user').UserPublic;
  relation: 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';
  mutual_friends: number;
  stats: ProfileStats;
  posts: Post[];
  friends: import('./user').UserPublic[];
}

export type CardTemplate = 'cosmic' | 'retro' | 'minimal';

export interface Card {
  id: string;
  owner_id: string;
  title: string;
  subtitle: string | null;
  template: CardTemplate;
  image_url: string;
  created_at: string;
  owner_username: string | null;
  owner_display_name: string | null;
  owner_avatar_url: string | null;
}

export interface CardListResponse {
  items: Card[];
  total: number;
  limit: number;
  offset: number;
}
