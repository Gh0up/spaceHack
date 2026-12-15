// DTO пользователя из бэкенда (app/schemas/user.py -> UserOut)
export interface User {
  id: string;
  email: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  email_confirmed: boolean;
}

// Публичный профиль: app/schemas/user.py -> UserPublicOut (GET /users/{id})
export interface UserPublic {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
}