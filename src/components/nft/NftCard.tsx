import { Link, useNavigate } from '@tanstack/react-router';
import { Heart, Search, ShoppingCart } from 'lucide-react';
import type { EditionId, Nft } from '@/api/types';
import { useSession } from '@/auth/session';
import { useFavorites, useToggleFavorite } from '@/queries/favorites';
import { useAddToCart } from '@/queries/cart';
import { announce } from '@/hooks/announce';
import { Skeleton } from '@/components/ui/skeleton';
import { NftImage } from './NftImage';
import { cn } from '@/lib/cn';

export const DEFAULT_EDITION_ORDER: EditionId[] = ['1/50', '1/10', '1/1', 'ABERTA'];
export const firstAvailableEdition = (n: Nft) => DEFAULT_EDITION_ORDER.find((id) => (n.editions.find((e) => e.id === id)?.available ?? 0) > 0);

export function Price({ nft, className }: { nft: Pick<Nft, 'price' | 'previousPrice'>; className?: string }) {
  return (
    <p className={cn('flex flex-wrap gap-x-2 text-[18px] font-bold leading-tight text-accent-text', className)}>
      <span>{nft.price} ETH</span>
      {nft.previousPrice && (
        <span className="font-normal text-sand line-through">
          <span className="sr-only">preço anterior </span>
          {nft.previousPrice} ETH
        </span>
      )}
    </p>
  );
}

export function NftCard({ nft, priority, compact }: { nft: Nft; priority?: boolean; compact?: boolean }) {
  const { isAuthenticated } = useSession();
  const navigate = useNavigate();
  const favorites = useFavorites();
  const toggle = useToggleFavorite();
  const add = useAddToCart();
  const isFav = !!favorites.data?.includes(nft.id);
  const edition = firstAvailableEdition(nft);
  const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-md bg-ink/90 text-sand hover:text-accent-text disabled:opacity-40';

  const onFav = () => {
    if (!isAuthenticated) {
      announce('Entre na sua conta para favoritar NFTs.', 'info');
      return void navigate({ to: '/login', search: { redirect: window.location.pathname + window.location.search } });
    }
    toggle.mutate({ nftId: nft.id, favorite: !isFav });
  };

  return (
    <article className="group relative flex flex-col" aria-label={nft.name}>
      <div className="relative rounded-[14px] bg-surface px-2 py-[14px] md:py-[18px]">
        {nft.rare && <span className="absolute left-0 top-3 z-10 bg-accent px-3 py-1 text-[12px] font-bold uppercase text-ink">Raro</span>}
        <Link to="/nft/$nftId" params={{ nftId: nft.id }} className="block aspect-[244/262] overflow-hidden rounded-[18px]" aria-label={`Ver detalhes de ${nft.name}`}>
          <NftImage image={nft.image} alt={`${nft.name}, arte digital`} sizes="(min-width: 1200px) 244px, (min-width: 768px) 30vw, 46vw" priority={priority} />
        </Link>
        <div className="absolute inset-x-0 bottom-6 z-10 flex justify-center gap-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-md:hidden">
          <button type="button" className={iconBtn} aria-label={`Adicionar ${nft.name} ao carrinho`} disabled={!edition || add.isPending} onClick={() => edition && add.mutate({ nftId: nft.id, edition, quantity: 1 })}>
            <ShoppingCart className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className={iconBtn} aria-pressed={isFav} aria-label={isFav ? `Remover ${nft.name} dos favoritos` : `Favoritar ${nft.name}`} onClick={onFav}>
            <Heart className={cn('h-4 w-4', isFav && 'fill-accent-text text-accent-text')} aria-hidden />
          </button>
          <Link to="/nft/$nftId" params={{ nftId: nft.id }} className={iconBtn} aria-label={`Visualizar ${nft.name}`}><Search className="h-4 w-4" aria-hidden /></Link>
        </div>
        {compact && (
          <button type="button" aria-pressed={isFav} aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar'} onClick={onFav} className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-accent-text md:hidden">
            <Heart className={cn('h-4 w-4', isFav && 'fill-accent-text')} aria-hidden />
          </button>
        )}
      </div>
      <h3 className="mt-3 text-[16px] leading-tight">
        <Link to="/nft/$nftId" params={{ nftId: nft.id }} className="hover:text-accent-text">{nft.name}</Link>
      </h3>
      <Price nft={nft} className="mt-1" />
    </article>
  );
}

export function NftCardSkeleton() {
  return (
    <div className="flex flex-col" aria-hidden>
      <Skeleton className="h-[298px] rounded-[14px] max-md:h-[236px]" />
      <Skeleton className="mt-3 h-5 w-3/4" />
      <Skeleton className="mt-2 h-5 w-1/3" />
    </div>
  );
}
