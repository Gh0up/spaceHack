import { isAxiosError } from 'axios';
import type { ValidationErrorItem } from '../types';

/** Единая ошибка API. Совместима с форматом FastAPI (detail: string | ValidationError[]). */
export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status = 0, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export function extractErrorMessage(detail: unknown): string | null {
  if (typeof detail === 'string') return detail;

  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        const error = item as ValidationErrorItem;
        if (!error || typeof error.msg !== 'string') return null;
        const field = Array.isArray(error.loc)
          ? error.loc.filter((part) => part !== 'body').join('.')
          : '';
        return field ? `${field}: ${error.msg}` : error.msg;
      })
      .filter((part): part is string => Boolean(part));

    if (parts.length > 0) return parts.join('; ');
  }

  return null;
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (isAxiosError(error)) {
    const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
    const message = extractErrorMessage(detail) ?? error.message ?? 'Ошибка сети';
    return new ApiError(message, error.response?.status ?? 0, detail);
  }

  if (error instanceof Error) return new ApiError(error.message);
  return new ApiError('Неизвестная ошибка');
}

export function getErrorMessage(error: unknown, fallback = 'Что-то пошло не так'): string {
  return normalizeApiError(error).message || fallback;
}
