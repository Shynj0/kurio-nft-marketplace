import { QueryClient } from '@tanstack/react-query';
import { isApiError } from '@/api/client';

/**
 * Política de cache/retry (ver ARCHITECTURE.md):
 * - staleTime 30s para catálogo; carrinho e pedidos usam valores menores por hook.
 * - gcTime 5min. Dados privados são descartados na troca/expiração de sessão (queryClient.clear()).
 * - Consultas: até 2 retries com backoff exponencial, somente para falhas transitórias (rede, 429, 5xx).
 * - Mutations: sem retry automático; reenvios de pedido são manuais e reutilizam a Idempotency-Key.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        retry: (count, error) => isApiError(error) && error.transient && count < 2,
        retryDelay: (attempt) => Math.min(400 * 2 ** attempt, 3000),
      },
      mutations: { retry: false },
    },
  });
}
