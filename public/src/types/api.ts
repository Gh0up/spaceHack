export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'bearer';
  user: import('./user').User;
}

export interface ApiErrorDTO {
  detail: string;
}