export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isPassword = (v: string) => v.length >= 8 && v.length <= 128;
export const isUsername = (v: string) => /^[a-zA-Z0-9_]{3,50}$/.test(v);
