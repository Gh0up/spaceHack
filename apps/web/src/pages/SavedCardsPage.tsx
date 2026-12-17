import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { ImageLightbox } from '../components/ImageLightbox';
import { deleteSavedCard, listSavedCards, type SavedCard } from '../logic/savedCards';
import { formatRelative } from '../lib/format';
import './saved-cards.css';

/**
 * Все сохранённые карточки: крупнее, чем последние три в конструкторе,
 * с открытием, редактированием и удалением.
 */
export function SavedCardsPage() {
  const navigate = useNavigate();
  const [cards, setCards] = useState<SavedCard[]>(listSavedCards);
  const [viewer, setViewer] = useState<SavedCard | null>(null);

  const remove = (id: string) => {
    deleteSavedCard(id);
    setCards(listSavedCards());
  };

  return (
    <AppShell>
      <div className="saved">
        <header className="saved__head">
          <span className="eyebrow">мои карточки</span>
          <div className="saved__head-row">
            <h1 className="saved__title">Все карточки</h1>
            <span className="saved__count">{cards.length}</span>
          </div>
          <p className="saved__lead">
            Карточки сохранены в том виде, как вы их настроили. Откройте, измените или удалите
            любую.
          </p>
        </header>

        {cards.length === 0 ? (
          <div className="saved__empty">
            <Icon name="cards" size={26} />
            <p>Сохранённых карточек пока нет.</p>
            <Button icon="arrow-left" iconSide="left" onClick={() => navigate('/cards')}>
              В конструктор
            </Button>
          </div>
        ) : (
          <ul className="saved__grid">
            {cards.map((card) => (
              <li className="saved__item" key={card.id}>
                <button
                  type="button"
                  className="saved__image-button"
                  onClick={() => setViewer(card)}
                  aria-label={`Открыть карточку «${card.title}»`}
                  title="Открыть карточку"
                >
                  <img className="saved__image" src={card.image} alt="" loading="lazy" />
                </button>

                <div className="saved__meta">
                  <span className="saved__name">{card.title}</span>
                  <span className="saved__hint">
                    {card.design.template.name} · {formatRelative(card.createdAt)}
                  </span>
                </div>

                <div className="saved__actions">
                  <button
                    type="button"
                    className="saved__action"
                    onClick={() => navigate(`/cards?edit=${encodeURIComponent(card.id)}`)}
                  >
                    Изменить
                  </button>
                  <button
                    type="button"
                    className="saved__action saved__action--danger"
                    onClick={() => remove(card.id)}
                  >
                    Удалить
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="saved__footer">
          <Link className="saved__back" to="/cards">
            <Icon name="arrow-left" size={15} />
            К конструктору
          </Link>
        </div>
      </div>

      {viewer && (
        <ImageLightbox
          src={viewer.image}
          alt={viewer.title}
          onClose={() => setViewer(null)}
        />
      )}
    </AppShell>
  );
}
