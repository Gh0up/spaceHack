export type UserTint = 'violet' | 'blue' | 'cyan' | 'orchid';

export interface SocialUser {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  tint: UserTint;
  avatarUrl?: string;
  emailConfirmed?: boolean;
}

export type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'none';

export interface Person extends SocialUser {
  relation: Relation;
  requestId?: string;
}

export interface CommentReply {
  commentId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
}

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
  replyTo?: CommentReply;
}

export interface Post {
  id: string;
  authorId: string;
  text: string;
  image?: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  comments: Comment[];
  commentsCount?: number;
}

export interface ProfileStats {
  posts: number;
  friends: number;
  likes: number;
}

export interface ProfileData {
  person: Person;
  stats: ProfileStats;
  posts: Post[];
  friends: Person[];
}

export interface FeedData {
  posts: Post[];
  authors: Record<string, SocialUser>;
}

export type FriendTab = 'friends' | 'incoming' | 'outgoing' | 'search';

export interface FriendsData {
  friends: Person[];
  incoming: Person[];
  outgoing: Person[];
}

export interface NewPostInput {
  text: string;
  image?: string;
}

export interface ProfileUpdate {
  name: string;
  bio: string;
}
