/** DTO бэкенда (app/schemas/*.py). Имена полей — snake_case, как в FastAPI. */

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface UserOut {
  id: string;
  email: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  email_confirmed: boolean;
}

export interface UserPublicOut {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
}

export interface RegisterOut {
  user: UserOut;
  message: string;
}

export interface PostOut {
  id: string;
  author_id: string;
  text: string | null;
  image_url: string | null;
  created_at: string;
  author_username: string | null;
  author_display_name: string | null;
  author_avatar_url: string | null;
  likes_count: number;
  comments_count: number;
  liked_by_me: boolean;
}

export interface FeedOut {
  items: PostOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface LikeStateOut {
  liked: boolean;
  likes_count: number;
}

export interface UserListOut {
  items: UserPublicOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface CommentReplyOut {
  comment_id: string;
  author_id: string | null;
  author_username: string | null;
  author_display_name: string | null;
}

export interface CommentOut {
  id: string;
  post_id: string;
  author_id: string;
  text: string;
  created_at: string;
  author_username: string | null;
  author_display_name: string | null;
  author_avatar_url: string | null;
  /** Ответ на комментарий (ответы на комментарии в API). */
  parent_id?: string | null;
  reply_to_comment_id?: string | null;
  replies_count?: number;
  reply_to?: CommentReplyOut | null;
}

export interface CommentListOut {
  items: CommentOut[];
  total: number;
  limit: number;
  offset: number;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';
export type FriendshipStatus = 'self' | 'none' | 'pending' | 'incoming' | 'friends';

export interface FriendRequestOut {
  id: string;
  from_user_id: string;
  to_user_id: string;
  status: FriendRequestStatus;
  created_at: string;
  updated_at: string;
  from_user: UserPublicOut | null;
  to_user: UserPublicOut | null;
}

export interface ProfileStatsOut {
  posts: number;
  friends: number;
  likes: number;
}

export interface UserProfileOut {
  person: UserPublicOut;
  relation: 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';
  mutual_friends: number;
  stats: ProfileStatsOut;
  posts: PostOut[];
  friends: UserPublicOut[];
}

export interface MessageOut {
  message: string;
}

/** Ошибка FastAPI: detail — строка или список ошибок валидации. */
export interface ApiErrorPayload {
  detail?: string | { loc?: (string | number)[]; msg?: string }[];
}
