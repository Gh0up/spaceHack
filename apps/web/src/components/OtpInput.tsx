import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import './otp.css';

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  label: string;
}

/**
 * Поле для 6-значного кода: отдельная ячейка на цифру.
 * Поддерживает вставку из буфера (вся строка распределяется по ячейкам),
 * автопереход, Backspace, стрелки, Home/End.
 */
export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  invalid = false,
  disabled = false,
  autoFocus = false,
  label,
}: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const completedRef = useRef<string | null>(null);

  const chars = Array.from({ length }, (_, index) => value[index] ?? '');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (value.length === length && value !== completedRef.current) {
      completedRef.current = value;
      onComplete?.(value);
    }
    if (value.length < length) completedRef.current = null;
  }, [value, length, onComplete]);

  const focusCell = (index: number) => {
    const input = refs.current[Math.max(0, Math.min(length - 1, index))];
    input?.focus();
    input?.select();
  };

  const commit = (next: string) => {
    onChange(next.slice(0, length));
  };

  const handleChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return;

    if (digits.length > 1) {
      const next = Array.from({ length }, (_, i) => value[i] ?? '');
      let cursor = index;
      for (const digit of digits) {
        if (cursor >= length) break;
        next[cursor] = digit;
        cursor += 1;
      }
      commit(next.join(''));
      focusCell(cursor);
      return;
    }

    const next = Array.from({ length }, (_, i) => value[i] ?? '');
    next[index] = digits;
    commit(next.join(''));
    focusCell(index + 1);
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const next = Array.from({ length }, (_, i) => value[i] ?? '');
      if (next[index]) {
        next[index] = '';
        commit(next.join(''));
        focusCell(index);
      } else if (index > 0) {
        next[index - 1] = '';
        commit(next.join(''));
        focusCell(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusCell(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusCell(index + 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusCell(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusCell(length - 1);
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!digits) return;
    event.preventDefault();

    const next = Array.from({ length }, (_, i) => value[i] ?? '');
    let cursor = index;
    for (const digit of digits) {
      if (cursor >= length) break;
      next[cursor] = digit;
      cursor += 1;
    }
    commit(next.join(''));
    focusCell(cursor);
  };

  return (
    <div
      className={['otp', invalid ? 'otp--invalid' : ''].filter(Boolean).join(' ')}
      role="group"
      aria-label={label}
    >
      {Array.from({ length }, (_, index) => (
        <input
          key={index}
          ref={(element) => {
            refs.current[index] = element;
          }}
          className={
            chars[index]
              ? 'otp__cell otp__cell--filled'
              : 'otp__cell'
          }
          value={chars[index]}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => event.currentTarget.select()}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Цифра ${index + 1} из ${length}`}
          aria-invalid={invalid || undefined}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
