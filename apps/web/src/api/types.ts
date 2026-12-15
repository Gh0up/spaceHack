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
}

export interface FeedOut {
  items: PostOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface MessageOut {
  message: string;
}

/** Ошибка FastAPI: detail — строка или список ошибок валидации. */
export interface ApiErrorPayload {
  detail?: string | { loc?: (string | number)[]; msg?: string }[];
}
