import type { Cart } from '@/api/types';

export const discountLabel = (d: string) => (Number(d) === 0 ? '00.00' : d);

export function SummaryRows({ cart }: { cart: Cart }) {
  const q = cart.quote;
  return (
    <dl className="space-y-3 text-[15px]">
      <div className="flex justify-between"><dt>Subtotal</dt><dd className="text-[16px]">{q.subtotal} ETH</dd></div>
      <div className="flex justify-between"><dt>{cart.coupon ? `Desconto (${cart.coupon.code})` : 'Desconto do lançamento'}</dt><dd>(-) {discountLabel(q.discount)}</dd></div>
      <div className="flex justify-between"><dt>Taxa de rede</dt><dd className="text-[16px]">{q.networkFee} ETH</dd></div>
      <p className="-mt-2 text-right text-[11px] text-accent-text">Taxa estimada</p>
      <div className="flex items-center justify-between border-t border-line pt-4"><dt className="font-bold">Total</dt><dd className="text-[18px] font-bold text-accent-text" data-testid="cart-total">{q.total} ETH</dd></div>
    </dl>
  );
}
