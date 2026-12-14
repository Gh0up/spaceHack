import type { User } from './user';

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  author?: User;
  text: string;
  createdAt: string;
}