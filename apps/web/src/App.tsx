import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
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
import { SavedCardsPage } from './pages/SavedCardsPage';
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
  '/cards/all': 'Все карточки — spaceHack',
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

  return (
    <>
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
        <Route path="/cards/all" element={<SavedCardsPage />} />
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
