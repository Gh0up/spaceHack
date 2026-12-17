type UnauthorizedListener = () => void;

let listener: UnauthorizedListener | null = null;

export function setUnauthorizedHandler(fn: UnauthorizedListener | null) {
  listener = fn;
}

export function notifyUnauthorized() {
  listener?.();
}
