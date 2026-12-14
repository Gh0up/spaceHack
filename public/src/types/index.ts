export * from './user';
export * from './post';
export * from './comment';
export * from './friend';
export * from './card';

// ── Общие API-типы ────────────────────────────────────
export interface Paginated<T> {
    items: T[];
    total: number;
    page: number;
    limit: number;
}

export interface AuthResponse {
    accessToken: string;
    tokenType: 'bearer';
    user: import('./user').User;
}

// Тип ошибки, которую отдаёт API (FastAPI detail)
export interface ApiError {
    detail: string;
    status?: number;
}