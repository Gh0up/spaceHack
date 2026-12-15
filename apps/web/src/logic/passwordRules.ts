/**
 * Правила пароля — витрина дизайна.
 *
 * ВАЖНО: это единственные «правила», которые нужны интерфейсу, чтобы
 * показать чек-лист и шкалу сложности. Настоящая валидация обязана
 * дублироваться на бэкенде и быть источником истины (см. docs/logic-contract.md).
 *
 * Требования API (app/schemas/auth.py -> RegisterIn):
 *  - длина 8–128 символов;
 *  - буквы, цифры и спецсимволы — рекомендации для индикатора сложности.
 *  - «зелёный» уровень: от 12 символов, 2 спецсимвола, заглавные буквы и цифры.
 */

export const PASSWORD_MIN = 8;
/** app/schemas/auth.py -> RegisterIn: password = Field(min_length=8, max_length=128). */
export const PASSWORD_MAX = 128;

export const PASSWORD_GOOD_MIN = 12;
export const PASSWORD_GOOD_SPECIALS = 2;

export type PasswordStrength = 'bad' | 'medium' | 'good';

export interface PasswordRuleState {
  id: 'length' | 'letters' | 'digits' | 'special';
  label: string;
  met: boolean;
}

export interface PasswordAnalysis {
  rules: PasswordRuleState[];
  baseValid: boolean;
  strength: PasswordStrength;
  strengthLabel: string;
}

const LETTERS = /[A-Za-zА-Яа-яЁё]/;
const DIGITS = /\d/;
const SPECIALS = /[^A-Za-zА-Яа-яЁё0-9\s]/g;
const UPPERCASE = /[A-ZА-ЯЁ]/;

export function analyzePassword(value: string): PasswordAnalysis {
  const letters = LETTERS.test(value);
  const digits = DIGITS.test(value);
  const specials = value.match(SPECIALS) ?? [];

  const rules: PasswordRuleState[] = [
    { id: 'length', label: `Длина ${PASSWORD_MIN}–${PASSWORD_MAX} символов`, met: value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX },
    { id: 'letters', label: 'Есть буквы', met: letters },
    { id: 'digits', label: 'Есть цифры', met: digits },
    { id: 'special', label: 'Есть спецсимволы', met: specials.length > 0 },
  ];

  // Бэкенд проверяет только длину; остальные пункты — рекомендации для надёжности.
  const baseValid = rules[0].met;

  const good =
    rules.every((rule) => rule.met) &&
    value.length >= PASSWORD_GOOD_MIN &&
    specials.length >= PASSWORD_GOOD_SPECIALS &&
    UPPERCASE.test(value) &&
    DIGITS.test(value);

  const strength: PasswordStrength = !baseValid ? 'bad' : good ? 'good' : 'medium';

  return {
    rules,
    baseValid,
    strength,
    strengthLabel:
      strength === 'bad' ? 'Плохой пароль' : strength === 'medium' ? 'Средний пароль' : 'Хороший пароль',
  };
}

/** Логин: 3–50 символов, латиница, цифры и подчёркивание (как в бэкенде). */
export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,50}$/;

export function isUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value.trim());
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
