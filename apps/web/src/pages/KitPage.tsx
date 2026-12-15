import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { IntroBackdrop } from '../components/IntroBackdrop';
import { Notice } from '../components/Notice';
import { OtpInput } from '../components/OtpInput';
import { PasswordMeter, PasswordRules } from '../components/PasswordMeter';
import { PostCard } from '../components/PostCard';
import { TextField } from '../components/TextField';
import { replayTimeMachine } from '../components/time-machine-events';
import { INTRO_VARIANTS } from '../config/introMedia';
import { analyzePassword } from '../logic/passwordRules';
import type { Post, SocialUser, UserTint } from '../logic/socialTypes';
import './kit.css';

const palette = [
  { name: 'void', hex: '#07041C', role: 'Фон, глубина' },
  { name: 'deep', hex: '#0F0A2E', role: 'Верхний градиент' },
  { name: 'surface', hex: '#16103A', role: 'Карточки, панели' },
  { name: 'violet', hex: '#8B6DFF', role: 'Основной акцент' },
  { name: 'blue', hex: '#4F7CFF', role: 'Средний акцент' },
  { name: 'cyan', hex: '#63E6FF', role: 'Ссылки, фокус' },
  { name: 'success', hex: '#64E6B0', role: 'Успех, «хороший пароль»' },
  { name: 'warning', hex: '#FFC76B', role: '«Средний пароль»' },
  { name: 'danger', hex: '#FF7497', role: 'Ошибки' },
];

const typeScale = [
  { name: 'Display / Unbounded 500', sample: 'spaceHack', className: 'kit__type-display' },
  { name: 'H1 / Unbounded 500', sample: 'С возвращением', className: 'kit__type-h1' },
  { name: 'Body / Manrope 400', sample: 'Лента, друзья и карточки-воспоминания.', className: 'kit__type-body' },
  { name: 'Caption / Manrope 500', sample: '8–128 символов, буквы, цифры и спецсимволы', className: 'kit__type-caption' },
];

const bemExamples = [
  { block: 'auth-card', elements: ['auth-card__head', 'auth-card__title', 'auth-card__corner'], modifiers: ['auth-card--compact'] },
  { block: 'text-field', elements: ['text-field__label', 'text-field__control', 'text-field__input', 'text-field__error'], modifiers: ['text-field--invalid'] },
  { block: 'password-meter', elements: ['password-meter__track', 'password-meter__fill', 'password-meter__caption'], modifiers: ['password-meter--bad', '--medium', '--good'] },
  { block: 'otp', elements: ['otp__cell', 'otp__cell--filled'], modifiers: ['otp--invalid'] },
  { block: 'time-machine', elements: ['time-machine__layer', 'time-machine__planet', 'time-machine__content'], modifiers: ['time-machine--leaving'] },
];

const meterSamples = [
  { label: 'Красный — не соблюдены требования', value: 'space' },
  { label: 'Жёлтый — все требования выполнены', value: 'Space#2026' },
  { label: 'Зелёный — 12+, 2 спецсимвола, заглавные и цифры', value: 'Space#2026#X' },
];

const avatarSamples: { name: string; tint: UserTint }[] = [
  { name: 'Захар Дучкофф', tint: 'violet' },
  { name: 'Мирослав Федечкин', tint: 'blue' },
  { name: 'Демо Пользователь', tint: 'cyan' },
  { name: 'Алиса Орлова', tint: 'orchid' },
];

const kitAuthor: SocialUser = {
  id: 'kit-author',
  username: 'cosmo',
  name: 'Космо Котов',
  bio: '',
  location: '',
  tint: 'violet',
};

const kitPost: Post = {
  id: 'kit-post',
  authorId: kitAuthor.id,
  text: 'Так выглядит запись в ленте: текст и максимум одно фото. Лайк и комментарии — часть дизайна, данные придут из API.',
  createdAt: new Date().toISOString(),
  likes: 12,
  liked: false,
  comments: [],
};

export function KitPage() {
  const [otp, setOtp] = useState('123');

  return (
    <>
      <IntroBackdrop />
      <div className="stage kit">
        <header className="kit__bar">
          <Brand to="/" />
          <div className="kit__bar-actions">
            <Button variant="ghost" size="sm" icon="arrow-left" iconSide="left" onClick={() => window.history.back()}>
              Назад
            </Button>
            <Link className="link" to="/login">К входу</Link>
          </div>
        </header>

        <main className="kit__main">
          <header className="kit__head">
            <p className="kit__eyebrow">дизайн-система · прототип</p>
            <h1 className="kit__title">Дизайн-кит</h1>
            <p className="kit__lead">
              Токены, состояния и компоненты экранов входа. Всё, что нужно разработчику логики,
              чтобы подключить реальные запросы вместо заглушек.
            </p>
            <div className="kit__head-actions">
              <Button size="sm" variant="ghost" icon="play" iconSide="left" onClick={replayTimeMachine}>
                Повторить «машину времени»
              </Button>
              <Link className="kit__doc-link" to="/logic-contract">Контракт логики →</Link>
            </div>
          </header>

          <section className="kit__section" aria-labelledby="kit-colors">
            <h2 className="kit__section-title" id="kit-colors">Палитра</h2>
            <ul className="kit__palette">
              {palette.map((color) => (
                <li className="kit__swatch" key={color.name}>
                  <span className="kit__swatch-color" style={{ background: color.hex }} />
                  <span className="kit__swatch-name">{color.name}</span>
                  <span className="kit__swatch-hex">{color.hex}</span>
                  <span className="kit__swatch-role">{color.role}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="kit__section" aria-labelledby="kit-type">
            <h2 className="kit__section-title" id="kit-type">Типографика</h2>
            <div className="kit__type-list">
              {typeScale.map((item) => (
                <div className="kit__type-row" key={item.name}>
                  <p className={item.className}>{item.sample}</p>
                  <span className="kit__type-name">{item.name}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="kit__section" aria-labelledby="kit-controls">
            <h2 className="kit__section-title" id="kit-controls">Кнопки и поля</h2>
            <div className="kit__grid">
              <div className="kit__panel">
                <p className="kit__panel-title">Кнопки</p>
                <div className="kit__stack">
                  <Button>Основная</Button>
                  <Button variant="ghost" icon="arrow-right">Ghost</Button>
                  <Button variant="quiet" icon="arrow-left" iconSide="left">Quiet</Button>
                  <Button variant="link">Ссылка-кнопка →</Button>
                  <Button loading>Загрузка</Button>
                  <Button disabled>Недоступна</Button>
                </div>
              </div>

              <div className="kit__panel">
                <p className="kit__panel-title">Поля</p>
                <div className="kit__stack">
                  <TextField label="Почта" placeholder="you@spacehack.app" hint="Подсказка под полем" />
                  <TextField label="Логин" prefix="@" defaultValue="cosmonaut" />
                  <TextField label="Почта" defaultValue="not-an-email" error="Похоже, в почте опечатка" />
                </div>
              </div>
            </div>
          </section>

          <section className="kit__section" aria-labelledby="kit-password">
            <h2 className="kit__section-title" id="kit-password">Пароль</h2>
            <div className="kit__grid kit__grid--three">
              {meterSamples.map((sample) => {
                const analysis = analyzePassword(sample.value);
                return (
                  <div className="kit__panel" key={sample.label}>
                    <p className="kit__panel-title">«{sample.value}»</p>
                    <PasswordMeter analysis={analysis} visible />
                    <PasswordRules rules={analysis.rules} visible />
                    <p className="kit__panel-note">{sample.label}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="kit__section" aria-labelledby="kit-otp">
            <h2 className="kit__section-title" id="kit-otp">Код подтверждения</h2>
            <div className="kit__grid">
              <div className="kit__panel">
                <p className="kit__panel-title">Обычное состояние</p>
                <OtpInput label="Демонстрационный код" value={otp} onChange={setOtp} />
                <p className="kit__panel-note">Вставка из буфера распределяет все 6 цифр сразу.</p>
              </div>
              <div className="kit__panel">
                <p className="kit__panel-title">Ошибка</p>
                <OtpInput label="Демонстрационный код с ошибкой" value="000000" onChange={() => undefined} invalid />
                <Notice tone="danger" icon="shield" title="Код не подошёл">
                  Неверный код. Проверьте цифры и попробуйте ещё раз.
                </Notice>
              </div>
            </div>
          </section>

          <section className="kit__section" aria-labelledby="kit-app">
            <h2 className="kit__section-title" id="kit-app">Компоненты приложения</h2>
            <p className="kit__section-lead">
              Лента, друзья и профиль собраны из тех же токенов. Аватары — градиент и
              инициалы, без фотографий; в записи не больше одного кадра.
            </p>
            <div className="kit__grid">
              <div className="kit__panel">
                <p className="kit__panel-title">Аватары</p>
                <div className="kit__avatars">
                  {avatarSamples.map((sample) => (
                    <Avatar
                      key={sample.tint}
                      user={{ name: sample.name, username: 'spacehack', tint: sample.tint }}
                      size={52}
                    />
                  ))}
                </div>
                <p className="kit__panel-note">Четыре оттенка: violet, blue, cyan, orchid.</p>
                <p className="kit__panel-note">
                  <Link className="link" to="/feed">Открыть живую ленту →</Link>
                </p>
              </div>

              <div className="kit__panel">
                <p className="kit__panel-title">Запись ленты</p>
                <PostCard post={kitPost} author={kitAuthor} people={{}} />
                <p className="kit__panel-note">
                  Лайк и комментарии работают на демо-данных.
                </p>
              </div>
            </div>
          </section>

          <section className="kit__section" aria-labelledby="kit-video">
            <h2 className="kit__section-title" id="kit-video">Фоновая анимация входа</h2>
            <p className="kit__section-lead">
              Шесть готовых видео под разные пропорции + обратная версия каждого. Файлы
              генерируются <code>scripts/generate_intro_video.py</code>, в браузере только
              воспроизводятся.
            </p>
            <ul className="kit__video-list">
              {Object.values(INTRO_VARIANTS).map((variant) => (
                <li className="kit__video" key={variant.key}>
                  <img className="kit__video-poster" src={variant.poster} alt="" loading="lazy" />
                  <div className="kit__video-meta">
                    <p className="kit__video-name">{variant.key}</p>
                    <p className="kit__video-size">{variant.width} × {variant.height}</p>
                    <p className="kit__video-links">
                      <a className="link" href={variant.forward} target="_blank" rel="noreferrer">fwd.mp4</a>
                      <a className="link" href={variant.reverse} target="_blank" rel="noreferrer">rev.mp4</a>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="kit__section" aria-labelledby="kit-bem">
            <h2 className="kit__section-title" id="kit-bem">БЭМ</h2>
            <p className="kit__section-lead">
              Классы — только по БЭМ. Логика не живёт в разметке: обработчики и заглушки вынесены
              в <code>src/logic/</code>.
            </p>
            <div className="kit__bem">
              {bemExamples.map((item) => (
                <div className="kit__bem-row" key={item.block}>
                  <code className="kit__bem-block">{item.block}</code>
                  <span className="kit__bem-list">{item.elements.join(' · ')}</span>
                  <span className="kit__bem-mods">{item.modifiers.join(' · ')}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="kit__section" aria-labelledby="kit-handoff">
            <h2 className="kit__section-title" id="kit-handoff">Передача логики</h2>
            <div className="kit__handoff">
              <p>
                Реальные запросы: <code>POST /api/v1/auth/register</code>,{' '}
                <code>POST /api/v1/auth/login</code>. Заглушки — в{' '}
                <code>apps/web/src/logic/authStub.ts</code>.
              </p>
              <ul className="kit__handoff-list">
                <li><Icon name="check" size={14} /> Экраны и состояния сверстаны</li>
                <li><Icon name="check" size={14} /> Валидация пароля и кода показана</li>
                <li><Icon name="check" size={14} /> Видео и «машина времени» готовы</li>
                <li><Icon name="code" size={14} /> Осталось подключить API и хранение сессии</li>
              </ul>
              <Link className="kit__doc-link" to="/logic-contract">Открыть контракт логики →</Link>
            </div>
          </section>
        </main>

        <footer className="stage__footer kit__footer">
          <span>© 2026 spaceHack · дизайн-прототип</span>
          <Link className="link" to="/">На главную</Link>
        </footer>
      </div>
    </>
  );
}
