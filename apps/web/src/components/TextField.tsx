import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { Icon } from './Icon';
import './text-field.css';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  prefix?: string;
  revealable?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

export function TextField({
  label,
  hint,
  error,
  optional,
  prefix,
  revealable,
  inputRef,
  type = 'text',
  className,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={['text-field', error ? 'text-field--invalid' : '', className ?? ''].filter(Boolean).join(' ')}>
      <label className="text-field__label" htmlFor={id}>
        <span>{label}</span>
        {optional && <span className="text-field__optional">необязательно</span>}
      </label>

      <div className="text-field__control">
        {prefix && <span className="text-field__prefix" aria-hidden="true">{prefix}</span>}
        <input
          {...rest}
          ref={inputRef}
          id={id}
          type={revealable && revealed ? 'text' : type}
          className="text-field__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        {revealable && (
          <button
            type="button"
            className="text-field__toggle"
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={revealed}
            tabIndex={-1}
          >
            <Icon name={revealed ? 'eye-off' : 'eye'} size={18} />
          </button>
        )}
      </div>

      {error ? (
        <p className="text-field__error" id={errorId} role="alert">{error}</p>
      ) : (
        hint && <p className="text-field__hint" id={hintId}>{hint}</p>
      )}
    </div>
  );
}
