export interface User {
  id: string;
  email: string;
  username?: string;
  name?: string;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  friendsCount?: number;
  postsCount?: number;
  createdAt?: string;
}

export interface UpdateProfilePayload {
  name?: string;
  bio?: string;
  avatarUri?: string;
}