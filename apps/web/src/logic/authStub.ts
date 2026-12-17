/**
 * Аккаунт: демо-заглушка и мост к реальному FastAPI.
 *
 * Демо-режим (по умолчанию) не требует сервера и проходит все сценарии
 * дизайна: неизвестная почта, код 123456, восстановление пароля.
 *
 * Режим API включается через `VITE_API_URL` и использует настоящие
 * эндпоинты `/auth/register`, `/auth/login`, `/auth/confirm-email`.
 * Где бэкенд расходится с ТЗ (6-значный код, сброс пароля) — смотри
 * docs/logic-contract.md: интерфейс показывает честное состояние.
 */

import {
  apiChangePassword,
  apiConfirmEmail,
  apiForgotPassword,
  apiLogin,
  apiLogout,
  apiMe,
  apiRegister,
  apiResetPassword,
} from '../api/auth';
import { ApiError } from '../api/client';
import { isApiMode } from '../api/config';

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

// «База» демо-режима: регистрация и сброс пароля живут до перезагрузки вкладки.
const accounts: DemoAccount[] = [...DEMO_ACCOUNTS];

export type LoginResult =
  | { kind: 'ok'; email: string }
  | { kind: 'email_not_registered' }
  | { kind: 'invalid_password' }
  /** API не различает «нет почты» и «неверный пароль» — оба дают 401. */
  | { kind: 'invalid_credentials' }
  | { kind: 'error'; message: string };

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
  | { kind: 'username_taken' }
  /** Бэкенд отдаёт один 409 на оба случая. */
  | { kind: 'taken' }
  | { kind: 'error'; message: string };

export type CodeResult = 'ok' | 'invalid_code' | 'error';

export type ResetRequestResult = 'sent' | 'email_not_registered' | 'unsupported';

const latency = (ms = 600) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const findAccount = (email: string) =>
  accounts.find((account) => account.email === normalizeEmail(email));

const messageOf = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (error.status === 0) return 'Сервер недоступен. Попробуйте ещё раз позже.';
    return error.message;
  }
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
};

export async function loginWithEmail(email: string, password: string): Promise<LoginResult> {
  if (isApiMode) {
    try {
      await apiLogin(normalizeEmail(email), password);
      await apiMe();
      return { kind: 'ok', email: normalizeEmail(email) };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return { kind: 'invalid_credentials' };
      }
      return { kind: 'error', message: messageOf(error) };
    }
  }

  await latency();
  const account = findAccount(email);
  if (!account) return { kind: 'email_not_registered' };
  if (account.password !== password) return { kind: 'invalid_password' };
  return { kind: 'ok', email: normalizeEmail(email) };
}

export async function registerAccount(payload: RegisterPayload): Promise<RegisterResult> {
  if (isApiMode) {
    try {
      await apiRegister({
        email: normalizeEmail(payload.email),
        password: payload.password,
        username: payload.username.trim(),
        displayName: [payload.firstName, payload.lastName].filter(Boolean).join(' ').trim(),
      });
      return { kind: 'ok' };
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) return { kind: 'taken' };
      return { kind: 'error', message: messageOf(error) };
    }
  }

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
  if (isApiMode) {
    try {
      await apiConfirmEmail(code.trim());
      return 'ok';
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) return 'invalid_code';
      return 'error';
    }
  }
  await latency(500);
  return code === DEMO_CODE ? 'ok' : 'invalid_code';
}

/** Подтверждение по ссылке из письма — для перехода по адресу из письма. */
export async function confirmEmailToken(token: string): Promise<CodeResult> {
  if (!isApiMode) return confirmEmailCode(token);
  try {
    await apiConfirmEmail(token.trim());
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return 'invalid_code';
    return 'error';
  }
}

/** Достаёт token из ссылки вида http://…/confirm-email?token=… или из голого токена. */
export function extractConfirmToken(value: string): string {
  const text = value.trim();
  if (!text) return '';
  try {
    const url = new URL(text);
    return url.searchParams.get('token') ?? '';
  } catch {
    return /^[\w-]{16,}$/.test(text) ? text : '';
  }
}

export async function confirmRecoveryCode(code: string): Promise<CodeResult> {
  if (isApiMode) return /^\d{6}$/.test(code.trim()) ? 'ok' : 'invalid_code';
  return confirmEmailCode(code);
}

export async function requestRecoveryCode(email: string): Promise<ResetRequestResult> {
  if (isApiMode) {
    try {
      await apiForgotPassword(normalizeEmail(email));
      return 'sent';
    } catch {
      return 'unsupported';
    }
  }
  await latency(650);
  return findAccount(email) ? 'sent' : 'email_not_registered';
}

export async function resetPassword(
  email: string,
  code: string,
  newPassword?: string,
): Promise<CodeResult> {
  if (isApiMode) {
    if (!newPassword) return 'error';
    try {
      await apiResetPassword(normalizeEmail(email), code.trim(), newPassword);
      return 'ok';
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) return 'invalid_code';
      return 'error';
    }
  }
  await latency(500);
  if (code !== DEMO_CODE) return 'invalid_code';

  const account = findAccount(email);
  if (account && newPassword) account.password = newPassword;
  return 'ok';
}

/** Смена пароля из настроек/безопасности. */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<CodeResult> {
  if (isApiMode) {
    try {
      await apiChangePassword(currentPassword, newPassword);
      return 'ok';
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) return 'invalid_code';
      return 'error';
    }
  }
  await latency(350);
  const account = accounts.find((item) => item.password === currentPassword);
  if (!account) return 'invalid_code';
  account.password = newPassword;
  return 'ok';
}

export async function resendEmailCode(_email: string): Promise<'sent' | 'unsupported'> {
  if (isApiMode) return 'unsupported';
  await latency(400);
  return 'sent';
}

export async function logoutSession(): Promise<void> {
  if (!isApiMode) return;
  await apiLogout();
}
