import type { User } from './user';

export interface Post {
  id: string;
  authorId: string;
  author?: User;
  text: string;
  imageUrl?: string;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  createdAt: string;
}