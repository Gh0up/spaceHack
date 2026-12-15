// Валидация под ограничения бэкенда:
// app/schemas/auth.py -> RegisterIn (password 8..128, username 3..50, ^[a-zA-Z0-9_]+$)
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isPassword = (v: string) => v.length >= 8 && v.length <= 128;
export const isUsername = (v: string) => /^[a-zA-Z0-9_]{3,50}$/.test(v);
