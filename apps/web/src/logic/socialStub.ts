/**
 * ДЕМО-ЗАГЛУШКА социальной части (лента, друзья, профиль).
 *
 * ВАЖНО: это витрина дизайна, а не логика. Все данные живут в памяти вкладки:
 * после перезагрузки страницы посты и заявки возвращаются к исходным.
 * При интеграции каждая функция ниже заменяется вызовом API — контракт
 * «событие → эндпоинт» описан в docs/logic-contract.md.
 */

import type {
  Comment,
  FeedData,
  FriendsData,
  NewPostInput,
  Person,
  Post,
  ProfileData,
  ProfileUpdate,
  SocialUser,
} from './socialTypes';

const CURRENT_USER_ID = 'u-duchkoff';

const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const USERS: SocialUser[] = [
  {
    id: 'u-duchkoff',
    username: 'duchkoff',
    name: 'Захар Дучкофф',
    bio: 'Собираю обломки орбиты в одну ленту. Дизайн, космос и немного кода.',
    location: 'Москва',
    tint: 'violet',
  },
  {
    id: 'u-miroslav',
    username: 'miroslav',
    name: 'Мирослав Федечкин',
    bio: 'Бэкенд, FastAPI и PostgreSQL. Люблю, когда всё летает.',
    location: 'Казань',
    tint: 'blue',
  },
  {
    id: 'u-demo',
    username: 'demo',
    name: 'Демо Пользователь',
    bio: 'Аккаунт для тестов. Можно лайкать и комментировать без последствий.',
    location: 'Орбита',
    tint: 'cyan',
  },
  {
    id: 'u-alisa',
    username: 'alisa',
    name: 'Алиса Орлова',
    bio: 'Фотографирую закаты с высоты 400 км. Кофе в невесомости — плохая идея.',
    location: 'Санкт-Петербург',
    tint: 'orchid',
  },
  {
    id: 'u-timur',
    username: 'timur',
    name: 'Тимур Ким',
    bio: 'Пишу про спутники и антенны. Иногда складываю карточки-воспоминания.',
    location: 'Новосибирск',
    tint: 'blue',
  },
  {
    id: 'u-nika',
    username: 'nika',
    name: 'Ника Соколова',
    bio: 'Иллюстратор. Рисую космос плоскими слоями, потому что так честнее.',
    location: 'Екатеринбург',
    tint: 'violet',
  },
  {
    id: 'u-lev',
    username: 'lev',
    name: 'Лев Гринберг',
    bio: 'Собираю плейлисты для долгих перелётов. Без чатов — только лента.',
    location: 'Тбилиси',
    tint: 'cyan',
  },
  {
    id: 'u-margo',
    username: 'margo',
    name: 'Марго Ли',
    bio: 'Тестирую прототип и приношу самые полезные баги.',
    location: 'Алматы',
    tint: 'orchid',
  },
];

let relations: Record<string, 'friend' | 'incoming' | 'outgoing' | 'none'> = {
  'u-miroslav': 'friend',
  'u-demo': 'friend',
  'u-alisa': 'friend',
  'u-timur': 'incoming',
  'u-nika': 'incoming',
  'u-lev': 'none',
  'u-margo': 'none',
};

let posts: Post[] = [
  {
    id: 'p-1',
    authorId: 'u-miroslav',
    text: 'Первый день на орбите. Лента собирается, друзья подтягиваются, «машина времени» уже прогрета.',
    image: '/media/posts/post-1.jpg',
    createdAt: minutesAgo(12),
    likes: 24,
    liked: false,
    comments: [
      {
        id: 'c-1',
        authorId: 'u-alisa',
        text: 'Кольца на месте — значит, всё получилось.',
        createdAt: minutesAgo(7),
      },
    ],
  },
  {
    id: 'p-2',
    authorId: 'u-alisa',
    text: 'Нашла старую карточку-воспоминание. Тогда у нас ещё не было ленты, только одна фотография и подпись.',
    image: '/media/posts/post-2.jpg',
    createdAt: minutesAgo(38),
    likes: 51,
    liked: true,
    comments: [
      {
        id: 'c-2',
        authorId: 'u-duchkoff',
        text: 'Это же тот самый закат над Тихим океаном?',
        createdAt: minutesAgo(30),
      },
      {
        id: 'c-3',
        authorId: 'u-alisa',
        text: 'Он самый. Хорошо, что карточки остались.',
        createdAt: minutesAgo(26),
      },
    ],
  },
  {
    id: 'p-3',
    authorId: 'u-duchkoff',
    text: 'Собрал «машину времени» из пяти 2D-слоёв: туманность, два плана звёзд, warp-линии и планета. Только transform и opacity — даже на слабом ноутбуке летает.',
    createdAt: minutesAgo(122),
    likes: 18,
    liked: false,
    comments: [],
  },
  {
    id: 'p-4',
    authorId: 'u-demo',
    text: 'Тестовый пост без фото. По ТЗ в записи может быть текст и максимум одно изображение — проверяем оба варианта.',
    createdAt: minutesAgo(245),
    likes: 3,
    liked: false,
    comments: [],
  },
  {
    id: 'p-5',
    authorId: 'u-timur',
    text: 'Кто-нибудь разбирал старые антенны с «Союза»? Интересно, как они пережили вход в атмосферу.',
    image: '/media/posts/post-3.jpg',
    createdAt: minutesAgo(380),
    likes: 12,
    liked: false,
    comments: [
      {
        id: 'c-4',
        authorId: 'u-nika',
        text: 'У меня есть фото из музея — скину в карточке.',
        createdAt: minutesAgo(360),
      },
    ],
  },
  {
    id: 'p-6',
    authorId: 'u-nika',
    text: 'Плоский космос честнее фотореализма: небо должно выглядеть как небо, а не как обои.',
    createdAt: minutesAgo(520),
    likes: 33,
    liked: true,
    comments: [],
  },
];

let currentUser: SocialUser =
  USERS.find((user) => user.id === CURRENT_USER_ID) ?? USERS[0];
let sequence = 100;

const delay = (ms = 240) => new Promise<void>((resolve) => {
  window.setTimeout(resolve, ms);
});

const clonePost = (post: Post): Post => ({
  ...post,
  comments: post.comments.map((comment) => ({ ...comment })),
});

export const userById = (id: string): SocialUser | undefined =>
  USERS.find((user) => user.id === id);

export const userByUsername = (username: string): SocialUser | undefined =>
  USERS.find((user) => user.username === username);

export function getCurrentUser(): SocialUser {
  return currentUser;
}

export function relationOf(id: string): Person['relation'] {
  if (id === currentUser.id) return 'self';
  return relations[id] ?? 'none';
}

const toPerson = (user: SocialUser): Person => ({
  ...user,
  relation: relationOf(user.id),
  mutualFriends: user.id === currentUser.id ? 0 : ((user.id.length * 3) % 7) + 2,
});

const peopleByIds = (ids: string[]): Person[] =>
  ids
    .map((id) => userById(id))
    .filter((user): user is SocialUser => Boolean(user))
    .map(toPerson);

const friendIds = (): string[] =>
  Object.entries(relations)
    .filter(([, relation]) => relation === 'friend')
    .map(([id]) => id);

const incomingIds = (): string[] =>
  Object.entries(relations)
    .filter(([, relation]) => relation === 'incoming')
    .map(([id]) => id);

function statsFor(userId: string): ProfileData['stats'] {
  const own = posts.filter((post) => post.authorId === userId);
  return {
    posts: own.length,
    friends: userId === currentUser.id ? friendIds().length : 0,
    likes: own.reduce((sum, post) => sum + post.likes, 0),
  };
}

/** Лента: свежие сверху, с авторами одним словарём. */
export async function fetchFeed(): Promise<FeedData> {
  await delay(320);
  const authors: Record<string, SocialUser> = {};
  posts.forEach((post) => {
    const author = userById(post.authorId);
    if (author) authors[author.id] = author;
  });

  return {
    posts: posts
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clonePost),
    authors,
  };
}

export async function createPost(input: NewPostInput): Promise<Post> {
  await delay(420);
  sequence += 1;
  const post: Post = {
    id: `p-${sequence}`,
    authorId: currentUser.id,
    text: input.text.trim(),
    ...(input.image ? { image: input.image } : {}),
    createdAt: new Date().toISOString(),
    likes: 0,
    liked: false,
    comments: [],
  };
  posts = [post, ...posts];
  return clonePost(post);
}

export async function toggleLike(postId: string): Promise<Pick<Post, 'likes' | 'liked'>> {
  await delay(160);
  const post = posts.find((item) => item.id === postId);
  if (!post) throw new Error('Пост не найден');

  post.liked = !post.liked;
  post.likes += post.liked ? 1 : -1;
  return { likes: post.likes, liked: post.liked };
}

export async function addComment(postId: string, text: string): Promise<Comment> {
  await delay(280);
  const post = posts.find((item) => item.id === postId);
  if (!post) throw new Error('Пост не найден');

  sequence += 1;
  const comment: Comment = {
    id: `c-${sequence}`,
    authorId: currentUser.id,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  post.comments = [...post.comments, comment];
  return comment;
}

export async function fetchFriends(): Promise<FriendsData> {
  await delay(280);
  const friends = peopleByIds(friendIds());
  const incoming = peopleByIds(incomingIds());
  const suggested = USERS
    .filter((user) => relationOf(user.id) === 'none')
    .map(toPerson);

  return { friends, incoming, suggested };
}

export async function respondToRequest(userId: string, accept: boolean): Promise<FriendsData> {
  await delay(300);
  if (relations[userId] === 'incoming') {
    relations = { ...relations, [userId]: accept ? 'friend' : 'none' };
  }
  return fetchFriends();
}

export async function sendRequest(userId: string): Promise<FriendsData> {
  await delay(300);
  if (relationOf(userId) === 'none') {
    relations = { ...relations, [userId]: 'outgoing' };
  }
  return fetchFriends();
}

export async function searchPeople(query: string): Promise<Person[]> {
  await delay(180);
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  return USERS
    .filter((user) => user.id !== currentUser.id)
    .filter((user) =>
      user.name.toLowerCase().includes(needle) ||
      user.username.toLowerCase().includes(needle) ||
      user.bio.toLowerCase().includes(needle),
    )
    .map(toPerson);
}

export async function fetchProfile(username: string): Promise<ProfileData | null> {
  await delay(300);
  const user = userByUsername(username);
  if (!user) return null;

  const person = toPerson(user);
  const ownPosts = posts
    .filter((post) => post.authorId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(clonePost);

  const friends = user.id === currentUser.id
    ? peopleByIds(friendIds())
    : USERS
        .filter((other) => other.id !== user.id && relationOf(other.id) === 'friend')
        .slice(0, 6)
        .map(toPerson);

  return { person, stats: statsFor(user.id), posts: ownPosts, friends };
}

export async function updateProfile(update: ProfileUpdate): Promise<SocialUser> {
  await delay(360);
  const next: SocialUser = {
    ...currentUser,
    name: update.name.trim() || currentUser.name,
    bio: update.bio.trim(),
    location: update.location.trim(),
  };
  currentUser = next;

  const index = USERS.findIndex((user) => user.id === next.id);
  if (index >= 0) USERS[index] = next;
  posts = posts.map((post) =>
    post.authorId === next.id ? { ...post, authorId: next.id } : post,
  );

  return next;
}
