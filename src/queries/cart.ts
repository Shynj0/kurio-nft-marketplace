import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { isApiError } from '@/api/client';
import { useSession } from '@/auth/session';
import type { Cart, EditionId } from '@/api/types';
import { announce } from '@/hooks/announce';
import { keys } from './keys';

export function useCart() {
  const { userId } = useSession();
  return useQuery({
    queryKey: keys.cart(userId ?? 'guest'),
    queryFn: ({ signal }) => api.getCart({ signal }),
    staleTime: 10_000,
  });
}

function useCartMutation<V>(fn: (v: V) => Promise<Cart>, okMessage?: string | ((v: V) => string)) {
  const qc = useQueryClient();
  const { userId } = useSession();
  return useMutation({
    mutationFn: fn,
    onSuccess: (cart, v) => {
      qc.setQueryData(keys.cart(userId ?? 'guest'), cart);
      if (okMessage) announce(typeof okMessage === 'function' ? okMessage(v) : okMessage, 'success');
    },
    onError: (err) => {
      if (isApiError(err) && !err.code.startsWith('SESSION')) {
        if (err.code === 'COUPON_INVALID' || err.code === 'COUPON_EXPIRED') return; // exibido junto ao campo
        announce(err.code === 'SOLD_OUT' ? err.message : 'Não foi possível atualizar o carrinho.', 'error');
      }
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: keys.cart(userId ?? 'guest') }),
  });
}

export const useAddToCart = () =>
  useCartMutation((v: { nftId: string; edition: EditionId; quantity: number }) => api.addCartItem(v), 'Adicionado ao carrinho.');
export const useUpdateCartItem = () =>
  useCartMutation((v: { itemId: string; quantity: number }) => api.updateCartItem(v.itemId, v.quantity));
export const useRemoveCartItem = () => useCartMutation((itemId: string) => api.removeCartItem(itemId), 'Item removido do carrinho.');
export const useApplyCoupon = () => useCartMutation((code: string) => api.setCoupon(code), 'Cupom aplicado.');
export const useRemoveCoupon = () => useCartMutation(() => api.removeCoupon(), 'Cupom removido.');
