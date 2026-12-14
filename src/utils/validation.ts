export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isPassword = (v: string) => v.length >= 6;
export const isUsername = (v: string) => /^[a-zA-Z0-9_]{3,20}$/.test(v);