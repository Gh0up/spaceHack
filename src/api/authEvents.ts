type UnauthorizedListener = () => void;

let listener: UnauthorizedListener | null = null;

/**
 * Подписка на «сессия истекла»: вызывается, когда refresh-токен не сработал.
 * Позволяет client.ts не зависеть от zustand-стора (без циклических импортов).
 */
export function setUnauthorizedHandler(fn: UnauthorizedListener | null) {
  listener = fn;
}

export function notifyUnauthorized() {
  listener?.();
}
