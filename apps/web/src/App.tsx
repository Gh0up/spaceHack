import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { isApiMode } from './api/config';
import { tokenStore } from './api/tokens';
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

/** В API-режиме со входом нельзя открыть экран логина/регистрации. */
function GuestOnly({ children }: { children: ReactNode }) {
  if (isApiMode && tokenStore.hasSession()) return <Navigate to="/feed" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <>
      <RouteEffects />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/recover" element={<RecoverPage />} />

        <Route path="/feed" element={<FeedPage />} />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/cards" element={<CardStudioPage />} />
        <Route path="/me" element={<ProfilePage />} />
        <Route path="/profile/:username" element={<ProfilePage />} />
        <Route path="/app" element={<Navigate to="/feed" replace />} />

        <Route path="/kit" element={<KitPage />} />
        <Route path="/logic-contract" element={<LogicContractPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TimeMachine />
    </>
  );
}
