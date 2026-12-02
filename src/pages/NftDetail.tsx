import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { ChevronLeft, Heart, Linkedin, Mail, ShoppingCart, Star, Twitter, ZoomIn } from 'lucide-react';
import { useNft, } from '@/queries/catalog';
import { useNftList } from '@/queries/catalog';
import { useAddToCart } from '@/queries/cart';
import { useFavorites, useToggleFavorite } from '@/queries/favorites';
import { useSession } from '@/auth/session';
import { isApiError } from '@/api/client';
import type { EditionId } from '@/api/types';
import { Breadcrumb } from '@/components/layout/Breadcrumb';
import { Button } from '@/components/ui/button';
import { QtyStepper } from '@/components/ui/qty';
import { Skeleton } from '@/components/ui/skeleton';
import { NftImage } from '@/components/nft/NftImage';
import { NftCarousel } from '@/components/nft/NftCarousel';
import { DEFAULT_EDITION_ORDER } from '@/components/nft/NftCard';
import { EmptyState } from './Home';
import { announce } from '@/hooks/announce';
import { usePageTitle } from '@/hooks/usePageTitle';
import { cn } from '@/lib/cn';

function DetailSkeleton() {
  return (
    <div className="container-kurio mt-5 md:mt-[28px] md:min-h-[1500px]" aria-busy="true" aria-label="Carregando NFT">
      <div className="h-6 max-md:hidden" />
      <div className="mt-4 grid gap-6 md:mt-3 md:grid-cols-[100px_minmax(0,442px)_1fr] md:gap-[30px]">
        <div className="hidden flex-col gap-[10px] md:flex">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[100px] w-[100px]" />)}</div>
        <Skeleton className="aspect-square w-full" />
        <div className="flex flex-col gap-4"><Skeleton className="h-11 w-2/3" /><Skeleton className="h-8 w-32" /><Skeleton className="h-20 w-full" /><Skeleton className="h-10 w-1/2" /><Skeleton className="h-12 w-full" /><Skeleton className="h-24 w-full" /></div>
      </div>
    </div>
  );
}

export function NftDetailPage() {
  const { nftId } = useParams({ from: '/nft/$nftId' });
  const navigate = useNavigate();
  const { isAuthenticated } = useSession();
  const nft = useNft(nftId);
  const related = useNftList({ category: nft.data?.category, pageSize: 6, page: 1 });
  const add = useAddToCart();
  const favorites = useFavorites();
  const toggle = useToggleFavorite();
  const [edition, setEdition] = useState<EditionId | null>(null);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<'details' | 'reviews'>('details');

  const data = nft.data;
  usePageTitle(data ? `${data.name} — Kurio` : 'NFT — Kurio');
  // Edição padrão = primeira disponível; ajusta quando eventos em tempo real esgotam a edição escolhida.
  useEffect(() => {
    if (!data) return;
    const ok = (id: EditionId | null) => !!id && (data.editions.find((e) => e.id === id)?.available ?? 0) > 0;
    if (!ok(edition)) setEdition(DEFAULT_EDITION_ORDER.find((id) => ok(id)) ?? null);
  }, [data, edition]);
  const available = data?.editions.find((e) => e.id === edition)?.available ?? 0;
  const max = Math.min(available, 99);
  useEffect(() => { if (max > 0 && qty > max) setQty(max); }, [max, qty]);

  if (nft.isPending) return <DetailSkeleton />;
  if (nft.isError || !data) {
    const notFound = isApiError(nft.error) && nft.error.code === 'NOT_FOUND';
    return (
      <div className="container-kurio mt-10">
        <EmptyState tone={notFound ? undefined : 'error'} title={notFound ? 'NFT não encontrado' : 'Não foi possível carregar este NFT'}
          text={notFound ? 'O item não existe ou foi removido.' : undefined}
          action={notFound ? <Button asChild><Link to="/" search={{}}>Voltar ao catálogo</Link></Button> : <Button onClick={() => void nft.refetch()}>Tentar novamente</Button>} />
      </div>
    );
  }
  const isFav = !!favorites.data?.includes(data.id);
  const onFav = () => {
    if (!isAuthenticated) { announce('Entre na sua conta para favoritar NFTs.', 'info'); return void navigate({ to: '/login', search: { redirect: `/nft/${data.id}` } }); }
    toggle.mutate({ nftId: data.id, favorite: !isFav });
  };
  const buy = async () => {
    if (!edition) return;
    try { await add.mutateAsync({ nftId: data.id, edition, quantity: qty }); void navigate({ to: '/cart' }); } catch { /* feedback via toast */ }
  };
  const shareUrl = encodeURIComponent(window.location.href);
  const soldOut = !data.editions.some((e) => e.available > 0);

  return (
    <>
      <div className="container-kurio mt-5 md:mt-[28px]">
        <div className="flex items-center justify-between md:hidden">
          <Button variant="surface" size="icon" className="rounded-full" onClick={() => window.history.back()} aria-label="Voltar"><ChevronLeft className="h-5 w-5" aria-hidden /></Button>
          <Button variant="surface" size="icon" className="rounded-full" aria-pressed={isFav} aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar'} onClick={onFav}><Heart className={cn('h-5 w-5 text-accent-text', isFav && 'fill-accent-text')} aria-hidden /></Button>
        </div>
        <Breadcrumb trail={[{ label: 'Início', to: '/' }, { label: 'Mercado' }]} />
        <div className="mt-4 grid gap-6 md:grid-cols-[100px_minmax(0,442px)_1fr] md:gap-[30px] md:mt-3">
          <ul className="hidden flex-col gap-[10px] md:flex" aria-label="Galeria">
            {[0, 1, 2, 3].map((i) => (
              <li key={i}><div className={cn('h-[100px] w-[100px] overflow-hidden rounded-[8px] bg-surface p-1', i === 0 && 'ring-1 ring-accent')}><NftImage image={data.image} alt={`${data.name}, vista ${i + 1}`} sizes="100px" width={160} className="rounded-[6px]" /></div></li>
            ))}
          </ul>
          <div className="relative aspect-square overflow-hidden rounded-[24px] bg-surface p-3 md:rounded-[8px]">
            <NftImage image={data.image} alt={`${data.name}, arte digital`} sizes="(min-width: 768px) 442px, 100vw" priority width={960} className="rounded-[22px]" />
            <span aria-hidden className="absolute right-6 top-6 text-ink/80"><ZoomIn className="h-5 w-5" /></span>
          </div>

          <div className="max-md:-mx-4 max-md:rounded-t-[28px] max-md:bg-surface max-md:p-5 max-md:pb-32">
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-[24px] font-bold leading-tight md:text-[28px]">{data.name}</h1>
              <p className="flex items-center gap-1 rounded-full border border-accent px-3 py-1 text-[14px] md:hidden"><Star className="h-4 w-4 fill-accent-text text-accent-text" aria-hidden />{data.rating}({data.reviewCount})</p>
            </div>
            <div className="mt-2 flex items-center justify-between border-b border-line pb-2 max-md:hidden">
              <p className="text-[22px] font-bold text-accent-text" aria-label={`Preço ${data.price} ETH`}>{data.price} ETH</p>
              <p className="flex items-center gap-2 text-[15px]">
                <span aria-hidden className="flex">{[0, 1, 2, 3, 4].map((s) => <Star key={s} className="h-[15px] w-[15px] fill-accent-text text-accent-text" />)}</span>
                <span>{data.reviewCount} avaliações de colecionadores</span><span className="sr-only">nota {data.rating} de 5</span>
              </p>
            </div>
            <h2 className="mt-4 text-[15px] font-bold">Sobre este NFT:</h2>
            <p className="mt-2 max-w-[563px] text-[14px] leading-[1.6] text-sand">{data.description}</p>
            <fieldset className="mt-4">
              <legend className="text-[15px] font-bold">Edição:</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.editions.map((e) => {
                  const off = e.available <= 0;
                  return (
                    <label key={e.id} className={cn('relative cursor-pointer rounded-full border px-3 py-[3px] text-[13px]', edition === e.id ? 'border-accent-text text-accent-text' : 'border-line text-sand', off && 'cursor-not-allowed opacity-50 line-through', 'focus-within:ring-2 focus-within:ring-ring')}>
                      <input type="radio" name="edition" className="sr-only" disabled={off} checked={edition === e.id} onChange={() => { setEdition(e.id); setQty(1); }} />
                      {e.id}{off && <span className="sr-only"> (esgotada)</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <p className="mt-2 text-[13px] text-sand" role="status">
              {soldOut ? 'Todas as edições estão esgotadas.' : edition ? `${available > 999 ? '999+' : available} disponíveis nesta edição${qty >= max ? ' — limite atingido' : ''}.` : ''}
            </p>

            <div className="mt-4 hidden items-center justify-between md:flex">
              <QtyStepper value={qty} max={Math.max(max, 1)} onChange={setQty} label={data.name} disabled={!edition} />
              <div className="flex gap-3">
                <Button className="h-10 w-[134px] uppercase" disabled={!edition || add.isPending} onClick={buy}>{add.isPending ? 'Aguarde…' : 'Comprar'}</Button>
                <Button variant="outline" aria-pressed={isFav} onClick={onFav}><Heart className={cn('h-4 w-4', isFav && 'fill-accent-text text-accent-text')} aria-hidden />Favoritar</Button>
              </div>
            </div>
            <dl className="mt-6 space-y-3 text-[15px] text-sand">
              <div><dt className="inline">ID do token: </dt><dd className="inline">{data.tokenId}</dd></div>
              <div><dt className="inline">Coleção: </dt><dd className="inline">{data.collection}</dd></div>
              <div><dt className="inline">Atributos: </dt><dd className="inline">{data.attributes.join(', ')}</dd></div>
            </dl>
            <p className="mt-3 flex items-center gap-2 text-[15px] font-bold max-md:hidden">
              Compartilhar este NFT:
              <a aria-label="Compartilhar no LinkedIn (abre em nova aba)" target="_blank" rel="noopener noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`}><Linkedin className="h-4 w-4" aria-hidden /></a>
              <a aria-label="Compartilhar por e-mail" href={`mailto:?subject=${encodeURIComponent(data.name)}&body=${shareUrl}`}><Mail className="h-4 w-4" aria-hidden /></a>
              <a aria-label="Compartilhar no Twitter (abre em nova aba)" target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?url=${shareUrl}`}><Twitter className="h-4 w-4" aria-hidden /></a>
            </p>
          </div>
        </div>

        <section className="mt-14 max-md:hidden" aria-label="Informações adicionais">
          <div role="tablist" className="flex gap-8 border-b border-line">
            {([['details', 'Detalhes do NFT'], ['reviews', `Avaliações de colecionadores (${data.reviewCount})`]] as const).map(([id, label]) => (
              <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)} className={cn('-mb-px border-b-2 pb-2 text-[17px]', tab === id ? 'border-accent-text font-bold text-accent-text' : 'border-transparent')}>{label}</button>
            ))}
          </div>
          <div role="tabpanel" className="mt-6 space-y-4 text-[14px] leading-[1.7] text-sand">
            {tab === 'details' ? (
              <>
                <p>{data.name} é uma obra digital 1/50 finalizada à mão da coleção Kurio Editions. Cada atributo fica armazenado nos metadados do token e verificado na Ethereum. A obra explora identidade, movimento e luz em um mundo digital sem fronteiras.</p>
                <p>A propriedade inclui a arte em alta resolução, lançamentos exclusivos para colecionadores e um registro permanente de procedência registrada na rede. {data.creator} recebe {data.royaltyPct}% de direitos autorais nas vendas secundárias, apoiando novos trabalhos e lançamentos da comunidade.</p>
                <p><b className="text-cream">Rede:</b><br />Cunhado na Ethereum com procedência imutável e metadados armazenados no IPFS.</p>
                <p><b className="text-cream">Contrato:</b><br />Direitos autorais do criador: {data.royaltyPct}% nas vendas secundárias, pagos automaticamente pelos mercados compatíveis.</p>
                <p><b className="text-cream">Direitos autorais:</b><br />{data.contract} • Contrato inteligente ERC-721 verificado.</p>
              </>
            ) : <p>As avaliações dos colecionadores não fazem parte desta demonstração.</p>}
          </div>
        </section>

        <NftCarousel titleId="more" title="Mais desta coleção" loading={related.isPending} items={(related.data?.items ?? []).filter((n) => n.id !== data.id).slice(0, 5)} />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] bg-ink/95 p-4 backdrop-blur md:hidden">
        <div className="mb-3 flex items-center justify-between">
          <QtyStepper value={qty} max={Math.max(max, 1)} onChange={setQty} label={data.name} disabled={!edition} />
          <p className="text-[22px] font-bold text-accent-text">{data.price} ETH</p>
        </div>
        <div className="flex gap-3">
          <Button size="lg" className="flex-1 rounded-full" disabled={!edition || add.isPending} onClick={buy}>Comprar NFT</Button>
          <Button size="icon" variant="surface" className="h-12 w-12 rounded-full" aria-label="Adicionar ao carrinho" disabled={!edition || add.isPending} onClick={() => edition && add.mutate({ nftId: data.id, edition, quantity: qty })}><ShoppingCart className="h-5 w-5 text-accent-text" aria-hidden /></Button>
        </div>
      </div>
    </>
  );
}
