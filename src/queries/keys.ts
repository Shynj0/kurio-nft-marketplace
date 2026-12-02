import type { NftListParams } from '@/api/types';
import { sessionStore } from '@/auth/session';

const owner = () => sessionStore.getUserId() ?? 'guest';

/**
 * Chaves de cache. Dados privados incluem o dono (userId | "guest"), garantindo isolamento
 * entre usuários mesmo antes de o cache ser limpo na troca de sessão.
 */
export const keys = {
  nfts: ['nfts'] as const,
  nftList: (p: NftListParams, who = owner()) => ['nfts', 'list', who, p] as const,
  nftDetail: (id: string) => ['nfts', 'detail', id] as const,
  favorites: (who = owner()) => ['favorites', who] as const,
  cart: (who = owner()) => ['cart', who] as const,
  order: (id: string, who = owner()) => ['orders', who, id] as const,
  orders: ['orders'] as const,
  profile: (who = owner()) => ['profile', who] as const,
  wallets: (who = owner()) => ['wallets', who] as const,
};
