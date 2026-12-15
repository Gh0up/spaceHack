import { useState, type FormEvent } from 'react';
import type { Comment, Post, SocialUser } from '../logic/socialTypes';
import { addComment, toggleLike } from '../logic/socialStub';
import { formatRelative, plural } from '../lib/format';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import './post-card.css';

interface PostCardProps {
  post: Post;
  author: SocialUser;
  /** Авторы комментариев (по id), чтобы не тянуть хранилище в разметку. */
  people: Record<string, SocialUser>;
  onOpenAuthor?: (username: string) => void;
  /** Удаление доступно только автору; родитель решает, показывать ли кнопку. */
  onDelete?: () => void;
}

export function PostCard({ post, author, people, onOpenAuthor, onDelete }: PostCardProps) {
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [likePending, setLikePending] = useState(false);

  const [comments, setComments] = useState<Comment[]>(post.comments);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const handleLike = async () => {
    if (likePending) return;
    setLikePending(true);
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikes((value) => value + (nextLiked ? 1 : -1));

    try {
      const result = await toggleLike(post.id);
      setLiked(result.liked);
      setLikes(result.likes);
    } catch {
      setLiked(!nextLiked);
      setLikes((value) => value + (nextLiked ? -1 : 1));
    } finally {
      setLikePending(false);
    }
  };

  const handleComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const comment = await addComment(post.id, text);
      setComments((list) => [...list, comment]);
      setDraft('');
      setCommentsOpen(true);
    } catch {
      // Демо-заглушка может не знать о посте из дизайн-кита — просто не добавляем.
    } finally {
      setSending(false);
    }
  };

  const authorLink = (person: SocialUser) => (
    <button
      type="button"
      className="post__author-link"
      onClick={() => onOpenAuthor?.(person.username)}
    >
      {person.name}
    </button>
  );

  return (
    <article className="post">
      <header className="post__head">
        <button
          type="button"
          className="post__avatar"
          onClick={() => onOpenAuthor?.(author.username)}
          aria-label={`Профиль ${author.name}`}
        >
          <Avatar user={author} size={44} />
        </button>

        <div className="post__meta">
          {authorLink(author)}
          <p className="post__sub">
            <span>@{author.username}</span>
            <span className="post__dot" aria-hidden="true">·</span>
            <time dateTime={post.createdAt}>{formatRelative(post.createdAt)}</time>
          </p>
        </div>

        {onDelete && (
          confirming ? (
            <span className="post__confirm">
              <button
                type="button"
                className="post__confirm-yes"
                onClick={() => {
                  setConfirming(false);
                  onDelete();
                }}
              >
                Удалить
              </button>
              <button
                type="button"
                className="post__confirm-no"
                onClick={() => setConfirming(false)}
              >
                Отмена
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="post__delete"
              onClick={() => setConfirming(true)}
              aria-label="Удалить запись"
              title="Удалить запись"
            >
              <Icon name="trash" size={15} />
            </button>
          )
        )}
      </header>

      <p className="post__text">{post.text}</p>

      {post.image && (
        <div className="post__media">
          <img className="post__image" src={post.image} alt="" loading="lazy" decoding="async" />
        </div>
      )}

      <footer className="post__actions">
        <button
          type="button"
          className={liked ? 'post__action post__action--liked' : 'post__action'}
          onClick={handleLike}
          aria-pressed={liked}
          aria-label={liked ? 'Убрать лайк' : 'Поставить лайк'}
        >
          <Icon name="heart" size={17} />
          <span>{likes}</span>
        </button>

        <button
          type="button"
          className="post__action"
          onClick={() => setCommentsOpen((open) => !open)}
          aria-expanded={commentsOpen}
        >
          <Icon name="comment" size={17} />
          <span>
            {comments.length > 0
              ? `${comments.length} ${plural(comments.length, 'комментарий', 'комментария', 'комментариев')}`
              : 'Комментировать'}
          </span>
        </button>
      </footer>

      {commentsOpen && (
        <section className="post-comments" aria-label="Комментарии">
          {comments.length > 0 && (
            <ul className="post-comments__list">
              {comments.map((comment) => {
                const person = people[comment.authorId];
                return (
                  <li className="post-comments__item" key={comment.id}>
                    <Avatar
                      user={person ?? { name: 'Гость', username: 'guest', tint: 'blue' }}
                      size={26}
                    />
                    <div className="post-comments__body">
                      <p className="post-comments__head">
                        <span className="post-comments__name">{person?.name ?? 'Гость'}</span>
                        <time dateTime={comment.createdAt}>{formatRelative(comment.createdAt)}</time>
                      </p>
                      <p className="post-comments__text">{comment.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form className="post-comments__form" onSubmit={handleComment}>
            <input
              className="post-comments__input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Написать комментарий…"
              maxLength={280}
              aria-label="Комментарий"
            />
            <button
              type="submit"
              className="post-comments__send"
              disabled={!draft.trim() || sending}
              aria-label="Отправить комментарий"
            >
              <Icon name="send" size={16} />
            </button>
          </form>
        </section>
      )}
    </article>
  );
}
