/** Эндпоинты аккаунта: auth.py + users/me. */

import { apiRequest } from './client';
import { extensionFor, prepareImageForUpload } from './images';
import { tokenStore } from './tokens';
import type { MessageOut, RegisterOut, TokenPair, UserOut } from './types';

export interface RegisterInput {
  email: string;
  password: string;
  username: string;
  displayName: string;
}

export async function apiRegister(input: RegisterInput): Promise<RegisterOut> {
  return apiRequest<RegisterOut>('/auth/register', {
    method: 'POST',
    auth: false,
    json: {
      email: input.email,
      password: input.password,
      username: input.username,
      display_name: input.displayName,
    },
  });
}

export async function apiLogin(email: string, password: string): Promise<TokenPair> {
  const pair = await apiRequest<TokenPair>('/auth/login', {
    method: 'POST',
    auth: false,
    json: { email, password },
  });
  tokenStore.save(pair.access_token, pair.refresh_token);
  return pair;
}

export async function apiMe(): Promise<UserOut> {
  const user = await apiRequest<UserOut>('/users/me');
  tokenStore.saveUser(user);
  return user;
}

/** Бэкенд подтверждает почту длинным токеном из ссылки, а не 6-значным кодом. */
export async function apiConfirmEmail(token: string): Promise<MessageOut> {
  return apiRequest<MessageOut>(`/auth/confirm-email?token=${encodeURIComponent(token)}`, {
    auth: false,
  });
}

export async function apiResendConfirmation(): Promise<MessageOut> {
  return apiRequest<MessageOut>('/auth/resend-confirmation', { method: 'POST' });
}

export async function apiForgotPassword(email: string): Promise<MessageOut> {
  return apiRequest<MessageOut>('/auth/forgot-password', {
    method: 'POST',
    auth: false,
    json: { email },
  });
}

export async function apiResetPassword(
  email: string,
  code: string,
  newPassword: string,
): Promise<MessageOut> {
  return apiRequest<MessageOut>('/auth/reset-password', {
    method: 'POST',
    auth: false,
    json: { email, code, new_password: newPassword },
  });
}

export async function apiChangePassword(
  currentPassword: string,
  newPassword: string,
): Promise<MessageOut> {
  return apiRequest<MessageOut>('/auth/change-password', {
    method: 'POST',
    json: { current_password: currentPassword, new_password: newPassword },
  });
}

export async function apiLogout(): Promise<void> {
  const refresh = tokenStore.refresh();
  try {
    if (refresh) {
      await apiRequest('/auth/logout', {
        method: 'POST',
        auth: false,
        json: { refresh_token: refresh },
      });
    }
  } catch {
    // даже если сервер недоступен, локальную сессию очищаем
  } finally {
    tokenStore.clear();
  }
}

export async function apiUpdateMe(update: {
  displayName: string;
  bio: string;
}): Promise<UserOut> {
  const user = await apiRequest<UserOut>('/users/me', {
    method: 'PATCH',
    json: { display_name: update.displayName, bio: update.bio },
  });
  tokenStore.saveUser(user);
  return user;
}

export async function apiUploadAvatar(blob: Blob): Promise<UserOut> {
  const prepared = await prepareImageForUpload(blob);
  const form = new FormData();
  form.append('file', prepared, `avatar.${extensionFor(prepared)}`);
  const user = await apiRequest<UserOut>('/users/me/avatar', { method: 'POST', form });
  tokenStore.saveUser(user);
  return user;
}
