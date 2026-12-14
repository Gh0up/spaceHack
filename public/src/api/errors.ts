import { AxiosError } from 'axios';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

export function normalizeError(e: unknown): ApiError {
  if (e instanceof AxiosError) {
    const detail = (e.response?.data as any)?.detail;
    const msg = typeof detail === 'string' ? detail : e.message || 'Network error';
    return new ApiError(msg, e.response?.status ?? 0);
  }
  return new ApiError(e instanceof Error ? e.message : 'Unknown error');
}