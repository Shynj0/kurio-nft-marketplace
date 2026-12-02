import type { Socket } from 'socket.io-client';
import type { QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import type { Cart, Nft, NftListResponse, NftUpdatedEvent, Order, OrderUpdatedEvent } from '@/api/types';
import { sessionStore } from '@/auth/session';
import { announce } from '@/hooks/announce';
import { keys } from '@/queries/keys';
import { orderAttempt } from '@/lib/attempt';

export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
let status: RealtimeStatus = 'disconnected';
const statusListeners = new Set<() => void>();
const setStatus = (s: RealtimeStatus) => {
  status = s;
  statusListeners.forEach((l) => l());
};
export const useRealtimeStatus = () =>
  useSyncExternalStore(
    (l) => {
      statusListeners.add(l);
      return () => {
        statusListeners.delete(l);
      };
    },
    () => status,
    () => status,
  );

const MAX_SEEN = 500;

/**
 * Cliente Socket.IO real (socket.io-client). Em demonstração/testes o servidor é o MSW
 * (@mswjs/socket.io-binding) — o cliente é o mesmo que falaria com um servidor de produção.
 *
 * Garantias:
 *  - Deduplicação por `event.id` e descarte de versões antigas por recurso (nunca regride estado).
 *  - Eventos de outro usuário (scope.userId) são descartados.
 *  - Após reconexão, os recursos ativos são reconciliados com a API REST (invalidateQueries).
 *  - `stop()` remove listeners e encerra a conexão (chamado na troca de sessão/unmount).
 */
function startRealtime(qc: QueryClient, io: typeof import('socket.io-client').io): () => void {
  const userId = sessionStore.getUserId();
  const token = sessionStore.getToken();
  const seenIds: string[] = [];
  const seenSet = new Set<string>();
  const applied = new Map<string, number>();
  let connectedOnce = false;

  const socket: Socket = io(window.location.origin, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 400,
    reconnectionDelayMax: 2000,
  });
  setStatus('connecting');

  const accept = (e: { id: string; scope: { userId: string | null }; resource: { type: string; id: string }; version: number }) => {
    if (e.scope.userId !== null && e.scope.userId !== userId) return false; // outra sessão
    if (seenSet.has(e.id)) return false; // duplicata
    seenSet.add(e.id);
    seenIds.push(e.id);
    if (seenIds.length > MAX_SEEN) seenSet.delete(seenIds.shift() as string);
    const k = `${e.resource.type}:${e.resource.id}`;
    if (e.version <= (applied.get(k) ?? 0)) return false; // evento antigo
    applied.set(k, e.version);
    return true;
  };

  const onNftUpdated = (e: NftUpdatedEvent) => {
    if (!accept(e)) return;
    const id = e.resource.id;
    const patch = (n: Nft): Nft => (n.id === id && n.version < e.version ? { ...n, ...e.data, version: e.version } : n);
    const detail = qc.getQueryData<Nft>(keys.nftDetail(id));
    if (detail) qc.setQueryData<Nft>(keys.nftDetail(id), (old) => (old ? patch(old) : old));
    qc.setQueriesData<NftListResponse>({ queryKey: [...keys.nfts, 'list'] }, (old) => (old ? { ...old, items: old.items.map(patch) } : old));
    const cart = qc.getQueryData<Cart>(keys.cart());
    const inCart = cart?.items.find((i) => i.nftId === id);
    if (inCart) {
      announce(`${inCart.name} teve preço ou disponibilidade alterados. O resumo foi atualizado.`, 'info', 9000);
    }
    // O carrinho é recalculado pelo servidor: reconcilia via REST (fonte da cotação).
    void qc.invalidateQueries({ queryKey: [...keys.cart()] });
  };

  const onOrderUpdated = (e: OrderUpdatedEvent) => {
    if (!accept(e)) return;
    const order = e.data.order;
    // pedido criado, mas a resposta do POST nunca chegou: guarda o id (a tela de checkout assume dali)
    const attempt = orderAttempt.get(userId);
    if (attempt && !attempt.orderId) orderAttempt.setOrderId(order.id);
    const cached = qc.getQueryData<Order>(keys.order(order.id));
    if (!cached || cached.version < order.version) qc.setQueryData(keys.order(order.id), order);
    if (order.status === 'confirmed') void qc.invalidateQueries({ queryKey: keys.cart() });
    if (order.status === 'declined') announce('Pagamento recusado. Seus itens foram mantidos no carrinho.', 'error', 9000);
  };

  socket.on('connect', () => {
    setStatus('connected');
    socket.emit('session.subscribe', { token });
    if (connectedOnce) {
      // Reconciliação REST após reconexão (eventos podem ter sido perdidos).
      void qc.invalidateQueries({ queryKey: keys.nfts });
      void qc.invalidateQueries({ queryKey: keys.cart() });
      void qc.invalidateQueries({ queryKey: keys.orders });
    }
    connectedOnce = true;
  });
  socket.on('disconnect', () => setStatus('reconnecting'));
  socket.io.on('reconnect_attempt', () => setStatus('reconnecting'));
  socket.on('connect_error', () => setStatus('reconnecting'));
  socket.on('nft.updated', onNftUpdated);
  socket.on('order.updated', onOrderUpdated);

  return () => {
    socket.off('nft.updated', onNftUpdated);
    socket.off('order.updated', onOrderUpdated);
    socket.removeAllListeners();
    socket.io.removeAllListeners();
    if (socket.connected) socket.disconnect();
    else socket.once('connect', () => socket.disconnect());
    setStatus('disconnected');
  };
}

export function connectRealtime(qc: QueryClient): () => void {
  let cancelled = false;
  let stop: (() => void) | undefined;
  void import('socket.io-client').then(({ io }) => {
    if (!cancelled) stop = startRealtime(qc, io);
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}