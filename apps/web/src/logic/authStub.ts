/**
 * ⚠️ ЗАГЛУШКА ДИЗАЙН-ПРОТОТИПА — НЕ НАСТОЯЩАЯ ЛОГИКА.
 *
 * Всю реальную логику делает разработчик логики (ветка `dl`:
 * Expo-приложение с API-клиентом, и `main`: FastAPI-бэкенд).
 * Здесь только имитация ответов, чтобы дизайнер мог показать все состояния:
 * ошибки, «почта не зарегистрирована», код подтверждения, таймеры.
 *
 * Что заменить при интеграции:
 *  1. Каждую функцию ниже — на вызов соответствующего эндпоинта.
 *  2. Демо-почты и DEMO_CODE — убрать.
 *  3. Ветку `email_not_registered` — включить только если бэкенд реально
 *     умеет отличать «нет такой почты» от «неверный пароль».
 *  4. Хранение сессии (access_token / refresh_token) — на стороне логики.
 *
 * Полный контракт: apps/web/docs/logic-contract.md
 */

export const DEMO_CODE = '123456';
export const DEMO_PASSWORD = 'Space#2026';

export interface DemoAccount {
  email: string;
  username: string;
  displayName: string;
  password: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'demo@spacehack.app', username: 'demo', displayName: 'Демо Пользователь', password: DEMO_PASSWORD },
  { email: 'duchkoff@spacehack.app', username: 'duchkoff', displayName: 'Захар Дучкофф', password: DEMO_PASSWORD },
  { email: 'miroslav@spacehack.app', username: 'miroslav', displayName: 'Мирослав Федечкин', password: DEMO_PASSWORD },
];

// «База» демо-режима: регистрация и сброс пароля живут до перезагрузки вкладки,
// чтобы можно было пройти весь сценарий без бэкенда. При интеграции — удалить.
const accounts: DemoAccount[] = [...DEMO_ACCOUNTS];

export type LoginResult =
  | { kind: 'ok'; email: string }
  | { kind: 'email_not_registered' }
  | { kind: 'invalid_password' };

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}

export type RegisterResult =
  | { kind: 'ok' }
  | { kind: 'email_taken' }
  | { kind: 'username_taken' };

export type CodeResult = 'ok' | 'invalid_code';

export type ResetRequestResult = 'sent' | 'email_not_registered';

const latency = (ms = 600) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const findAccount = (email: string) =>
  accounts.find((account) => account.email === normalizeEmail(email));

export async function loginWithEmail(email: string, password: string): Promise<LoginResult> {
  await latency();
  const account = findAccount(email);
  // В реальном API: POST /api/v1/auth/login → 401 «Invalid credentials».
  // Различать причину 401 сейчас нельзя — см. docs/logic-contract.md.
  if (!account) return { kind: 'email_not_registered' };
  if (account.password !== password) return { kind: 'invalid_password' };
  return { kind: 'ok', email: normalizeEmail(email) };
}

export async function registerAccount(payload: RegisterPayload): Promise<RegisterResult> {
  await latency(750);
  const email = normalizeEmail(payload.email);
  if (findAccount(email)) return { kind: 'email_taken' };
  if (accounts.some((account) => account.username === payload.username.trim())) {
    return { kind: 'username_taken' };
  }

  accounts.push({
    email,
    username: payload.username.trim(),
    displayName: [payload.firstName, payload.lastName].filter(Boolean).join(' '),
    password: payload.password,
  });
  return { kind: 'ok' };
}

export async function confirmEmailCode(code: string): Promise<CodeResult> {
  await latency(500);
  return code === DEMO_CODE ? 'ok' : 'invalid_code';
}

export async function confirmRecoveryCode(code: string): Promise<CodeResult> {
  return confirmEmailCode(code);
}

export async function requestRecoveryCode(email: string): Promise<ResetRequestResult> {
  await latency(650);
  return findAccount(email) ? 'sent' : 'email_not_registered';
}

export async function resetPassword(email: string, code: string, newPassword?: string): Promise<CodeResult> {
  await latency(500);
  if (code !== DEMO_CODE) return 'invalid_code';

  const account = findAccount(email);
  if (account && newPassword) account.password = newPassword;
  return 'ok';
}

export async function resendEmailCode(_email: string): Promise<'sent'> {
  await latency(400);
  return 'sent';
}
