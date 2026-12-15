import type { PasswordAnalysis, PasswordRuleState } from '../logic/passwordRules';
import './password-meter.css';

interface PasswordMeterProps {
  analysis: PasswordAnalysis;
  visible: boolean;
}

/** Шкала сложности: красный / жёлтый / зелёный + подпись под шкалой. */
export function PasswordMeter({ analysis, visible }: PasswordMeterProps) {
  if (!visible) return null;

  return (
    <div className={`password-meter password-meter--${analysis.strength}`}>
      <div className="password-meter__track" aria-hidden="true">
        <span className="password-meter__fill" />
      </div>
      <p className="password-meter__caption" aria-live="polite">{analysis.strengthLabel}</p>
    </div>
  );
}

interface PasswordRulesProps {
  rules: PasswordRuleState[];
  visible: boolean;
}

/**
 * Чек-лист требований. Показывается после того, как пользователь ушёл
 * из поля пароля (по ТЗ ошибки триггерятся на blur), а также при ошибке.
 */
export function PasswordRules({ rules, visible }: PasswordRulesProps) {
  if (!visible) return null;

  return (
    <ul className="password-rules" aria-label="Требования к паролю">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={
            rule.met
              ? 'password-rules__item password-rules__item--ok'
              : 'password-rules__item password-rules__item--fail'
          }
        >
          <span className="password-rules__dot" aria-hidden="true" />
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
