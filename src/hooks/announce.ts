import { useSyncExternalStore } from 'react';

export interface Toast { id: number; text: string; tone: 'info' | 'success' | 'error' }
let toasts: Toast[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Feedback acessível (aria-live) e visual para mutations e eventos em tempo real. */
export function announce(text: string, tone: Toast['tone'] = 'info', ttl = 6000) {
  const id = ++seq;
  toasts = [...toasts, { id, text, tone }].slice(-4);
  emit();
  setTimeout(() => dismissToast(id), ttl);
}
export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}
export const useToasts = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => toasts,
    () => toasts,
  );
