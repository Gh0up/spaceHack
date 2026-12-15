// DTO поста из бэкенда (app/schemas/post.py -> PostOut)
export interface Post {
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