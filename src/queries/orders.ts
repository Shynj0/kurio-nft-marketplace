import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { isApiError } from '@/api/client';
import { useSession } from '@/auth/session';
import type { CreateOrderBody, Order } from '@/api/types';
import { orderAttempt } from '@/lib/attempt';
import { keys } from './keys';

export function useOrder(id: string | null | undefined) {
  const { userId } = useSession();
  return useQuery({
    queryKey: keys.order(id ?? 'none', userId ?? 'guest'),
    queryFn: ({ signal }) => api.getOrder(id as string, { signal }),
    enabled: !!id && !!userId,
    // Fallback ao Socket.IO: enquanto pendente, consulta periodicamente. Estados terminais não mudam mais.
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 3000 : false),
    staleTime: (q) => (q.state.data && q.state.data.status !== 'pending' ? Infinity : 0),
  });
}

/**
 * Criação idempotente. Falhas transitórias (timeout/rede/5xx) mantêm a tentativa; o reenvio
 * reutiliza a mesma Idempotency-Key. Falhas definitivas (4xx) descartam a tentativa.
 */
export function useCreateOrder() {
  const qc = useQueryClient();
  const { userId } = useSession();
  return useMutation<Order, unknown, CreateOrderBody>({
    mutationFn: (body) => {
      if (!userId) throw new Error('Sessão necessária');
      const attempt = orderAttempt.ensure(userId, body);
      return api.createOrder(attempt.body, attempt.key);
    },
    onSuccess: (order) => {
      orderAttempt.setOrderId(order.id);
      qc.setQueryData(keys.order(order.id, userId ?? 'guest'), order);
      if (order.status !== 'pending') orderAttempt.clear();
      void qc.invalidateQueries({ queryKey: keys.cart(userId ?? 'guest') });
    },
    onError: (err) => {
      // 409 IDEMPOTENCY_CONFLICT significa "há tentativa em aberto com outro conteúdo": mantém a tentativa.
      if (isApiError(err) && !err.transient && err.code !== 'IDEMPOTENCY_CONFLICT') orderAttempt.clear();
    },
  });
}
