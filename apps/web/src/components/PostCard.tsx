import { useRef, useState, type FormEvent } from 'react';
import type { Comment, Post, SocialUser } from '../logic/socialTypes';
import { addComment, fetchComments, toggleLike, userById } from '../logic/socialStub';
import { formatRelative, plural } from '../lib/format';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { ImageLightbox } from './ImageLightbox';
import './post-card.css';

interface PostCardProps {
  post: Post;
  author: SocialUser;
  /** Авторы комментариев (по id), чтобы не тянуть хранилище в разметку. */
  people: Record<string, SocialUser>;
  onOpenAuthor?: (username: string) => void;
  /** Удаление доступно только автору; родитель решает, показывать ли кнопку. */
  onDelete?: () => void;
  /** Репост: родитель создаёт новую запись и подкладывает её в ленту. */
  onRepost?: () => void;
  /** В API репостов нет — тогда кнопку не показываем. */
  repostEnabled?: boolean;
}

const LONG_TEXT = 420;

export function PostCard({
  post,
  author,
  people,
  onOpenAuthor,
  onDelete,
  onRepost,
  repostEnabled = false,
}: PostCardProps) {
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [likePending, setLikePending] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [repostPending, setRepostPending] = useState(false);

  const [comments, setComments] = useState<Comment[]>(post.comments);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount ?? post.comments.length);
  const [commentsLoaded, setCommentsLoaded] = useState(post.comments.length > 0);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [expanded, setExpanded] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);

  const handleLike = async () => {
    if (likePending) return;
    setLikePending(true);
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikes((value) => value + (nextLiked ? 1 : -1));

    try {
      const result = await toggleLike(post.id, liked);
      setLiked(result.liked);
      setLikes(result.likes);
    } catch {
      setLiked(!nextLiked);
      setLikes((value) => value + (nextLiked ? -1 : 1));
    } finally {
      setLikePending(false);
    }
  };

  const openComments = async () => {
    const opening = !commentsOpen;
    setCommentsOpen(opening);
    if (!opening || commentsLoaded) return;

    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const list = await fetchComments(post.id);
      setComments(list);
      setCommentsCount(Math.max(list.length, post.commentsCount ?? 0));
      setCommentsLoaded(true);
    } catch (error) {
      setCommentsError(
        error instanceof Error ? error.message : 'Не удалось загрузить комментарии.',
      );
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleRepost = () => {
    if (!onRepost || repostPending || reposted) return;
    setRepostPending(true);
    try {
      onRepost();
      setReposted(true);
    } finally {
      setRepostPending(false);
    }
  };

  const startReply = (comment: Comment) => {
    setReplyTo(comment);
    setCommentsOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const comment = await addComment(
        post.id,
        text,
        replyTo
          ? {
              commentId: replyTo.id,
              authorId: replyTo.authorId,
              authorName:
                people[replyTo.authorId]?.name ??
                userById(replyTo.authorId)?.name ??
                'Гость',
              authorUsername:
                people[replyTo.authorId]?.username ??
                userById(replyTo.authorId)?.username ??
                'guest',
            }
          : undefined,
      );
      setComments((list) => [...list, comment]);
      setCommentsCount((count) => count + 1);
      setDraft('');
      setReplyTo(null);
      setCommentsOpen(true);
    } catch (error) {
      setCommentsError(
        error instanceof Error ? error.message : 'Не удалось отправить комментарий.',
      );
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

  /** @username превращаем в кликабельные отметки — без innerHTML. */
  const renderText = (value: string) =>
    value.split(/(@[a-zA-Z0-9_]{2,32})/g).map((part, index) => {
      if (part.startsWith('@') && part.length > 2) {
        return (
          <button
            key={index}
            type="button"
            className="post__mention"
            onClick={() => onOpenAuthor?.(part.slice(1))}
          >
            {part}
          </button>
        );
      }
      return <span key={index}>{part}</span>;
    });

  const body = post.text.trim();
  const isLong = body.length > LONG_TEXT;
  const quote = post.repostOf;
  const quoteAuthor = quote
    ? people[quote.authorId] ?? {
        name: quote.authorName,
        username: quote.authorUsername,
      }
    : null;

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
            {quote && (
              <>
                <span className="post__dot" aria-hidden="true">·</span>
                <span className="post__badge">репост</span>
              </>
            )}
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

      {post.image && !quote && (
        <div className="post__media">
          <button
            type="button"
            className="post__media-open"
            onClick={() => setViewer(post.image ?? null)}
            aria-label="Открыть фото в полном размере"
          >
            <img className="post__image" src={post.image} alt="" loading="lazy" decoding="async" />
          </button>
        </div>
      )}

      {body && (
        <div className={isLong && !expanded ? 'post__text post__text--clamped' : 'post__text'}>
          {renderText(body)}
        </div>
      )}

      {isLong && (
        <button
          type="button"
          className="post__more"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          {expanded ? 'Свернуть' : 'Читать дальше'}
        </button>
      )}

      {quote && (
        <div className="post__quote">
          <p className="post__quote-head">
            <span className="post__quote-name">{quoteAuthor?.name}</span>
            <span className="post__quote-user">@{quote.authorUsername}</span>
            <span className="post__dot" aria-hidden="true">·</span>
            <time dateTime={quote.createdAt}>{formatRelative(quote.createdAt)}</time>
          </p>
          {quote.text && <p className="post__quote-text">{renderText(quote.text)}</p>}
          {quote.image && (
            <button
              type="button"
              className="post__media-open post__media-open--quote"
              onClick={() => setViewer(quote.image ?? null)}
              aria-label="Открыть фото в полном размере"
            >
              <img
                className="post__image post__image--quote"
                src={quote.image}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </button>
          )}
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
          onClick={() => void openComments()}
          aria-expanded={commentsOpen}
        >
          <Icon name="comment" size={17} />
          <span>
            {commentsCount > 0
              ? `${commentsCount} ${plural(commentsCount, 'комментарий', 'комментария', 'комментариев')}`
              : 'Комментировать'}
          </span>
        </button>

        {repostEnabled && onRepost && (
          <button
            type="button"
            className={reposted ? 'post__action post__action--active' : 'post__action'}
            onClick={handleRepost}
            disabled={repostPending || reposted}
            aria-label="Сделать репост"
            title="Сделать репост"
          >
            <Icon name="reverse" size={17} />
            <span>{reposted ? 'У вас в ленте' : 'Репост'}</span>
          </button>
        )}
      </footer>

      {commentsOpen && (
        <section className="post-comments" aria-label="Комментарии">
          {commentsLoading && <p className="post-comments__empty">Загружаем комментарии…</p>}
          {commentsError && (
            <p className="post-comments__empty" role="alert">{commentsError}</p>
          )}
          {comments.length > 0 && (
            <ul className="post-comments__list">
              {comments.map((comment) => {
                const person = people[comment.authorId] ?? userById(comment.authorId);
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
                        <button
                          type="button"
                          className="post-comments__reply-button"
                          onClick={() => startReply(comment)}
                        >
                          Ответить
                        </button>
                      </p>
                      {comment.replyTo && (
                        <p className="post-comments__reply">
                          ответ{' '}
                          <button
                            type="button"
                            className="post-comments__reply-link"
                            onClick={() =>
                              comment.replyTo &&
                              onOpenAuthor?.(comment.replyTo.authorUsername)
                            }
                          >
                            @{comment.replyTo.authorUsername}
                          </button>
                        </p>
                      )}
                      <p className="post-comments__text">
                        {comment.replyTo && (
                          <span className="post-comments__mention">
                            @{comment.replyTo.authorUsername}
                          </span>
                        )}{' '}
                        {comment.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form className="post-comments__form" onSubmit={handleComment}>
            {replyTo && (
              <div className="post-comments__replybar">
                <span>
                  Ответ{' '}
                  <span className="post-comments__mention">
                    @{people[replyTo.authorId]?.username ?? userById(replyTo.authorId)?.username ?? 'guest'}
                  </span>
                </span>
                <button
                  type="button"
                  className="post-comments__reply-cancel"
                  onClick={() => setReplyTo(null)}
                  aria-label="Отменить ответ"
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
            )}
            <input
              ref={inputRef}
              className="post-comments__input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                replyTo
                  ? `Ответ @${people[replyTo.authorId]?.username ?? userById(replyTo.authorId)?.username ?? 'guest'}…`
                  : 'Написать комментарий…'
              }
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

      {viewer && (
        <ImageLightbox src={viewer} alt={`Фото ${author.name}`} onClose={() => setViewer(null)} />
      )}
    </article>
  );
}
