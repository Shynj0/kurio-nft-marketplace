import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { api } from '@/api/endpoints';
import { isApiError } from '@/api/client';
import { useSession } from '@/auth/session';
import { useAddToCart, useApplyCoupon, useCart, useRemoveCartItem, useRemoveCoupon, useUpdateCartItem } from '@/queries/cart';
import { useNftList } from '@/queries/catalog';
import { keys } from '@/queries/keys';
import { Breadcrumb } from '@/components/layout/Breadcrumb';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QtyStepper } from '@/components/ui/qty';
import { Skeleton } from '@/components/ui/skeleton';
import { NftImage } from '@/components/nft/NftImage';
import { NftCarousel } from '@/components/nft/NftCarousel';
import { SummaryRows } from '@/components/CartLines';
import { EmptyState } from './Home';
import { usePageTitle } from '@/hooks/usePageTitle';
import type { Cart } from '@/api/types';

function CouponBox({ cart }: { cart: Cart }) {
  const [code, setCode] = useState('');
  const apply = useApplyCoupon();
  const remove = useRemoveCoupon();
  const err = apply.error && isApiError(apply.error) ? apply.error.fieldErrors?.code ?? apply.error.message : undefined;
  if (cart.coupon) {
    return (
      <div className="flex items-center justify-between text-[14px]">
        <p>Cupom <b className="text-accent-text">{cart.coupon.code}</b> aplicado.</p>
        <Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => remove.mutate()}>Remover cupom</Button>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (code.trim()) apply.mutate(code.trim()); }}>
      <label htmlFor="coupon" className="mb-2 block text-[14px] font-bold">Código promocional</label>
      <div className="flex">
        <Input id="coupon" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Digite o código promocional..." aria-invalid={!!err} aria-describedby={err ? 'coupon-err' : undefined} className="rounded-r-none text-[12px]" />
        <Button type="submit" className="rounded-l-none" disabled={apply.isPending}>{apply.isPending ? '…' : 'Aplicar'}</Button>
      </div>
      {err && <p id="coupon-err" role="alert" className="mt-2 text-[13px] text-danger">{err}</p>}
    </form>
  );
}

export function CartPage() {
  usePageTitle('Carrinho — Kurio');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isAuthenticated } = useSession();
  const cart = useCart();
  const update = useUpdateCartItem();
  const remove = useRemoveCartItem();
  const addAgain = useAddToCart();
  const ack = useMutation({ mutationFn: api.ackCart, onSuccess: (c) => qc.setQueryData(keys.cart(), c) });
  const suggestions = useNftList({ sort: 'price-asc', pageSize: 6, page: 1 });
  void addAgain;
  const data = cart.data;
  const changed = data?.items.filter((i) => i.priceChangedFrom) ?? [];
  const soldOut = data?.items.some((i) => i.soldOut) ?? false;
  const goCheckout = () => void navigate(isAuthenticated ? { to: '/checkout' } : { to: '/login', search: { redirect: '/checkout' } });

  return (
    <div className="container-kurio mt-5 md:mt-[28px]">
      <div className="mb-4 flex items-center gap-4 md:hidden">
        <Button variant="surface" size="icon" className="rounded-full" aria-label="Voltar" onClick={() => window.history.back()}><ChevronLeft className="h-5 w-5" aria-hidden /></Button>
        <h1 className="flex-1 pr-10 text-center text-[24px] font-bold">Carrinho de NFTs</h1>
      </div>
      <Breadcrumb trail={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/' }, { label: 'Carrinho' }]} />
      <h1 className="sr-only md:not-sr-only md:sr-only">Carrinho de NFTs</h1>

      {cart.isError && !data ? (
        <div className="mt-6"><EmptyState tone="error" title="Não foi possível carregar o carrinho" action={<Button onClick={() => void cart.refetch()}>Tentar novamente</Button>} /></div>
      ) : data && data.items.length === 0 ? (
        <div className="mt-6"><EmptyState title="Seu carrinho está vazio" text="Explore o catálogo e adicione NFTs." action={<Button asChild><Link to="/" search={{}}>Explorar NFTs</Link></Button>} /></div>
      ) : (
        <div className="mt-3 grid gap-10 lg:grid-cols-[1fr_332px] lg:gap-[68px]">
          <section aria-label="Itens do carrinho">
            {changed.length > 0 && (
              <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-accent bg-surface p-3 text-[14px]">
                <p>Preço ou disponibilidade mudaram em {changed.map((i) => i.name).join(', ')}. O resumo foi atualizado.</p>
                <Button size="sm" variant="outline" disabled={ack.isPending} onClick={() => ack.mutate()}>Entendi</Button>
              </div>
            )}
            <div className="hidden grid-cols-[1fr_120px_140px_140px_32px] gap-2 pb-2 text-[16px] font-bold md:grid" aria-hidden>
              <span>NFTs</span><span>Preço</span><span>Edições</span><span>Total</span><span />
            </div>
            <ul className="flex flex-col gap-3">
              {!data ? [0, 1, 2].map((i) => <li key={i}><Skeleton className="h-[70px]" /></li>) : data.items.map((it) => (
                <li key={it.id} className="grid grid-cols-[70px_1fr_auto] items-center gap-x-4 gap-y-2 rounded-[6px] bg-surface pr-3 md:grid-cols-[70px_1fr_120px_140px_140px_32px] md:gap-x-2">
                  <div className="h-[70px] w-[70px] overflow-hidden rounded-[6px]"><NftImage image={it.image} alt={`${it.name}, miniatura`} sizes="70px" width={160} /></div>
                  <div className="py-2">
                    <Link to="/nft/$nftId" params={{ nftId: it.nftId }} className="block font-bold hover:text-accent-text">{it.name}</Link>
                    <p className="text-[13px] text-sand">ID do token: {it.tokenId}</p>
                    <p className="text-[12px] text-sand md:hidden">Edição: {it.edition}</p>
                    {it.priceChangedFrom && <p className="text-[12px] text-accent-text">Preço atualizado (antes {it.priceChangedFrom} ETH)</p>}
                    {it.soldOut && <p role="alert" className="text-[12px] text-danger">Indisponível nesta quantidade (máx. {it.maxQuantity}). Ajuste ou remova.</p>}
                  </div>
                  <p className="font-bold text-accent-text max-md:col-start-3 max-md:row-start-1 md:col-start-3">{it.unitPrice} ETH</p>
                  <div className="max-md:col-span-2 max-md:col-start-2">
                    <QtyStepper value={it.quantity} max={Math.max(it.maxQuantity, it.quantity > it.maxQuantity ? it.quantity : 1)} label={it.name} disabled={update.isPending} onChange={(q) => update.mutate({ itemId: it.id, quantity: q })} />
                  </div>
                  <p className="font-bold text-accent-text max-md:hidden">{it.lineTotal} ETH</p>
                  <button type="button" aria-label={`Remover ${it.name} do carrinho`} disabled={remove.isPending} onClick={() => remove.mutate(it.id)} className="flex h-8 w-8 items-center justify-center text-sand hover:text-danger max-md:col-start-3 max-md:justify-self-end">
                    <Trash2 className="h-[18px] w-[18px]" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <aside aria-label="Resumo da carteira" className="max-lg:rounded-t-[28px] max-lg:bg-surface max-lg:p-5">
            <h2 className="border-b border-line pb-2 text-[18px] font-bold">Resumo da carteira</h2>
            <div className="mt-4 space-y-5" aria-busy={cart.isFetching}>
              {data ? <><CouponBox cart={data} /><SummaryRows cart={data} /></> : <><Skeleton className="h-10" /><Skeleton className="h-[170px]" /></>}
              <Button className="h-10 w-full" disabled={!data || soldOut || data.items.length === 0 || cart.isFetching && !data} onClick={goCheckout}>Conectar e finalizar</Button>
              <Button asChild variant="link" className="w-full justify-center"><Link to="/" search={{}}>Continuar explorando</Link></Button>
            </div>
          </aside>
        </div>
      )}
      <NftCarousel titleId="also" title="Colecionadores também viram" loading={suggestions.isPending} items={(suggestions.data?.items ?? []).slice(0, 5)} />
    </div>
  );
}
