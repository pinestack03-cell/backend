export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

type Listener = (toasts: ToastItem[]) => void;

let toasts: ToastItem[] = [];
const listeners = new Set<Listener>();
let nextId = 1;

/** Errors stay a little longer so they can be read; everything else is snappier. */
const DURATIONS: Record<ToastType, number> = {
  success: 4200,
  info: 4200,
  error: 6000,
};

interface TimerState {
  handle: ReturnType<typeof setTimeout> | null;
  /** epoch ms at which the toast would auto-dismiss if not paused */
  expiresAt: number;
  /** ms left before auto-dismiss (kept up to date while paused) */
  remaining: number;
}

const timers = new Map<number, TimerState>();

function emit() {
  listeners.forEach((listener) => listener([...toasts]));
}

function scheduleDismiss(id: number, delay: number) {
  const state = timers.get(id);
  if (!state) return;
  state.remaining = delay;
  state.expiresAt = Date.now() + delay;
  state.handle = setTimeout(() => {
    timers.delete(id);
    removeToast(id);
  }, delay);
}

function removeToast(id: number) {
  const state = timers.get(id);
  if (state?.handle != null) clearTimeout(state.handle);
  timers.delete(id);
  if (!toasts.some((t) => t.id === id)) return;
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function push(type: ToastType, message: string) {
  const id = nextId++;
  toasts = [...toasts, { id, type, message }];
  timers.set(id, { handle: null, expiresAt: 0, remaining: 0 });
  emit();
  scheduleDismiss(id, DURATIONS[type]);
}

export const toast = {
  success: (message: string) => push('success', message),
  error: (message: string) => push('error', message),
  info: (message: string) => push('info', message),
  dismiss: (id: number) => removeToast(id),
};

/** Dismiss a toast immediately (e.g. from its close button). */
export function dismissToast(id: number): void {
  removeToast(id);
}

/** Pause a toast's auto-dismiss timer (hover/focus), preserving the remaining time. */
export function pauseToastTimer(id: number): void {
  const state = timers.get(id);
  if (!state || state.handle === null) return;
  clearTimeout(state.handle);
  state.handle = null;
  state.remaining = Math.max(0, state.expiresAt - Date.now());
}

/** Resume a paused toast's auto-dismiss timer with whatever time was left. */
export function resumeToastTimer(id: number): void {
  const state = timers.get(id);
  if (!state || state.handle !== null) return;
  scheduleDismiss(id, state.remaining);
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener);
  // Sync the new subscriber with any toasts that are already on screen.
  listener([...toasts]);
  return () => {
    listeners.delete(listener);
  };
}
