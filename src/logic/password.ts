/** Правила пароля, как в вебе (apps/web/src/logic/passwordRules.ts). */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 22;

export function passwordValid(value: string): boolean {
  const letters = /[A-Za-zА-Яа-яЁё]/.test(value);
  const digits = /\d/.test(value);
  const specials = /[^A-Za-zА-Яа-яЁё0-9\s]/.test(value);
  return value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX && letters && digits && specials;
}

export const PASSWORD_HINT = `${PASSWORD_MIN}–${PASSWORD_MAX} символа: буквы, цифры и спецсимвол.`;
