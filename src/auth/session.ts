import { useSyncExternalStore } from 'react';
import { local, session as tabStorage, uuid } from '@/lib/utils';

interface StoredSession { token: string; userId: string; email: string; username: string }
export type ExpiryReason = 'SESSION_EXPIRED' | 'SESSION_INVALID';

const KEY = 'kurio.session';
const GUEST_CART = 'kurio.guestCartId';

type Listener = () => void;
const listeners = new Set<Listener>();
let current: StoredSession | null = local.read<StoredSession>(KEY);
let expired: ExpiryReason | null = null;
let version = 0;

function emit() {
  version++;
  listeners.forEach((l) => l());
}

/** Fonte única da verdade da sessão. Token opaco em localStorage; senhas nunca são guardadas no cliente. */
export const sessionStore = {
  getToken: () => current?.token ?? null,
  getUser: () => current,
  getUserId: () => current?.userId ?? null,
  getVersion: () => version,
  getExpiry: () => expired,
  getGuestCartId(): string {
    let id = local.read<string>(GUEST_CART);
    if (!id) {
      id = `guest-${uuid()}`;
      local.write(GUEST_CART, id);
    }
    return id;
  },
  login(s: StoredSession) {
    current = s;
    expired = null;
    local.write(KEY, s);
    emit();
  },
  logout() {
    current = null;
    expired = null;
    local.remove(KEY);
    tabStorage.remove('kurio.checkoutDraft');
    emit();
  },
  /** Sessão expirada no servidor: limpa credenciais e sinaliza o motivo para a UI (retomada do contexto). */
  expire(reason: ExpiryReason) {
    if (!current) return;
    current = null;
    expired = reason;
    local.remove(KEY);
    emit();
  },
  clearExpiry() {
    expired = null;
    emit();
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useSession() {
  useSyncExternalStore(sessionStore.subscribe, sessionStore.getVersion, sessionStore.getVersion);
  return {
    user: sessionStore.getUser(),
    userId: sessionStore.getUserId(),
    isAuthenticated: !!sessionStore.getToken(),
    expiry: sessionStore.getExpiry(),
  };
}
