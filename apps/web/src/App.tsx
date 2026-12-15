import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { IntroBackdrop } from './components/IntroBackdrop';
import { TimeMachine } from './components/TimeMachine';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { VerifyPage } from './pages/VerifyPage';
import { ConfirmEmailPage } from './pages/ConfirmEmailPage';
import { RecoverPage } from './pages/RecoverPage';
import { FeedPage } from './pages/FeedPage';
import { FriendsPage } from './pages/FriendsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { CardStudioPage } from './pages/CardStudioPage';
import { KitPage } from './pages/KitPage';
import { LogicContractPage } from './pages/LogicContractPage';

const titles: Record<string, string> = {
  '/': 'spaceHack — вход на орбиту',
  '/login': 'Вход — spaceHack',
  '/register': 'Регистрация — spaceHack',
  '/verify': 'Подтверждение почты — spaceHack',
  '/confirm-email': 'Подтверждение почты — spaceHack',
  '/recover': 'Восстановление доступа — spaceHack',
  '/feed': 'Лента — spaceHack',
  '/friends': 'Друзья — spaceHack',
  '/cards': 'Генератор карточек — spaceHack',
  '/me': 'Мой профиль — spaceHack',
  '/kit': 'Дизайн-кит — spaceHack',
  '/logic-contract': 'Контракт логики — spaceHack',
};

function RouteEffects() {
  const { pathname } = useLocation();

  useEffect(() => {
    const key = pathname.startsWith('/profile/') ? '/me' : pathname;
    document.title = titles[key] ?? 'spaceHack';
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default function App() {
  const { pathname } = useLocation();
  // Фон входа живёт здесь, а не на страницах: один <video> на всё приложение,
  // поэтому переход между экранами не перезапускает и не «мигает» картинкой.
  const showIntroControls = pathname === '/' || pathname === '/kit';
  // Внутри приложения видео-фон выключен: плотные панели и экономия батареи.
  const appRoute =
    pathname === '/feed' ||
    pathname === '/friends' ||
    pathname === '/me' ||
    pathname === '/cards' ||
    pathname === '/settings' ||
    pathname.startsWith('/profile/');

  return (
    <>
      <IntroBackdrop controls={showIntroControls} video={!appRoute} />
      <RouteEffects />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/recover" element={<RecoverPage />} />

        <Route path="/feed" element={<FeedPage />} />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/cards" element={<CardStudioPage />} />
        <Route path="/me" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/profile/:username" element={<ProfilePage />} />
        <Route path="/app" element={<Navigate to="/feed" replace />} />

        <Route path="/kit" element={<KitPage />} />
        <Route path="/logic-contract" element={<LogicContractPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TimeMachine active={pathname === '/'} />
    </>
  );
}
