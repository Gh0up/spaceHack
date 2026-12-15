import type { Post } from './post';
import type { User } from './user';

// ── Auth (app/schemas/auth.py) ────────────────────────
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

// TokenPair
export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// RegisterOut
export interface RegisterResponse {
  user: User;
  message: string;
}

// MessageOut
export interface MessageResponse {
  message: string;
}

// ── Users (app/schemas/user.py -> UserUpdate) ─────────
export interface UserUpdatePayload {
  display_name?: string | null;
  bio?: string | null;
}

// ── Posts (app/schemas/post.py -> FeedOut) ────────────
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

// ── File upload helpers ───────────────────────────────
export interface PickedImage {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
}

// ── Ошибки FastAPI ────────────────────────────────────
export interface ValidationErrorItem {
  loc?: (string | number)[];
  msg?: string;
  type?: string;
}

export interface ApiErrorPayload {
  detail: string | ValidationErrorItem[];
}