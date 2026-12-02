import type { CreateOrderBody } from '@/api/types';
import { local, uuid } from './utils';

/**
 * Tentativa de pedido em andamento. Persistida (localStorage) para sobreviver a refresh/reconexão.
 * A mesma `key` (Idempotency-Key) é reutilizada enquanto o desfecho for desconhecido ou pendente,
 * de modo que cliques repetidos e reenvios após timeout recuperem o MESMO pedido.
 */
export interface OrderAttempt {
  key: string;
  userId: string;
  body: CreateOrderBody;
  orderId: string | null;
  startedAt: number;
}

const KEY = 'kurio.orderAttempt';

export const orderAttempt = {
  get(userId: string | null): OrderAttempt | null {
    const a = local.read<OrderAttempt>(KEY);
    return a && userId && a.userId === userId ? a : null; // nunca expõe tentativa de outro usuário
  },
  ensure(userId: string, body: CreateOrderBody): OrderAttempt {
    const existing = this.get(userId);
    if (existing) return existing;
    const a: OrderAttempt = { key: `idem-${uuid()}`, userId, body, orderId: null, startedAt: Date.now() };
    local.write(KEY, a);
    return a;
  },
  setOrderId(orderId: string) {
    const a = local.read<OrderAttempt>(KEY);
    if (a) local.write(KEY, { ...a, orderId });
  },
  clear() {
    local.remove(KEY);
  },
};
