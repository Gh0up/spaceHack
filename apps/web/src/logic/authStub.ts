/**
 * Аккаунт: мост к реальному FastAPI.
 *
 * Используются настоящие эндпоинты `/auth/register`, `/auth/login`,
 * `/auth/confirm-email`, `/auth/forgot-password`, `/auth/reset-password`
 * и `/auth/change-password`. Где бэкенд расходится с ТЗ (6-значный код,
 * сброс пароля) — смотри docs/logic-contract.md: интерфейс показывает
 * честное состояние, тестовых аккаунтов и кодов больше нет.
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

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const messageOf = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (error.status === 0) return 'Сервер недоступен. Попробуйте ещё раз позже.';
    return error.message;
  }
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
};

export async function loginWithEmail(email: string, password: string): Promise<LoginResult> {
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

export async function registerAccount(payload: RegisterPayload): Promise<RegisterResult> {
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

export async function confirmEmailCode(code: string): Promise<CodeResult> {
  try {
    await apiConfirmEmail(code.trim());
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return 'invalid_code';
    return 'error';
  }
}

/** Подтверждение по ссылке из письма — для перехода по адресу из письма. */
export async function confirmEmailToken(token: string): Promise<CodeResult> {
  try {
    await apiConfirmEmail(token.trim());
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return 'invalid_code';
    return 'error';
  }
}

export async function confirmRecoveryCode(code: string): Promise<CodeResult> {
  return /^\d{6}$/.test(code.trim()) ? 'ok' : 'invalid_code';
}

export async function requestRecoveryCode(email: string): Promise<ResetRequestResult> {
  try {
    await apiForgotPassword(normalizeEmail(email));
    return 'sent';
  } catch {
    return 'unsupported';
  }
}

export async function resetPassword(
  email: string,
  code: string,
  newPassword?: string,
): Promise<CodeResult> {
  if (!newPassword) return 'error';
  try {
    await apiResetPassword(normalizeEmail(email), code.trim(), newPassword);
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return 'invalid_code';
    return 'error';
  }
}

/** Смена пароля из настроек/безопасности. */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<CodeResult> {
  try {
    await apiChangePassword(currentPassword, newPassword);
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return 'invalid_code';
    return 'error';
  }
}

export async function resendEmailCode(_email: string): Promise<'sent' | 'unsupported'> {
  return 'unsupported';
}

export async function logoutSession(): Promise<void> {
  await apiLogout();
}
