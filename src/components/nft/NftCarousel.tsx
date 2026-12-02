import { Link } from '@tanstack/react-router';
import type { Nft } from '@/api/types';
import { NftImage } from './NftImage';
import { Price } from './NftCard';
import { Skeleton } from '@/components/ui/skeleton';

/** Carrossel por scroll-snap (teclável: os cards são links focáveis). */
export function NftCarousel({ title, items, loading, titleId }: { title: string; items: Nft[]; loading: boolean; titleId: string }) {
  return (
    <section aria-labelledby={titleId} className="mt-16">
      <h2 id={titleId} className="border-b border-line pb-2 text-[17px] font-bold text-accent-text">{title}</h2>
      <ul className="mt-6 flex snap-x gap-[25px] overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
        {loading ? Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="w-[200px] shrink-0 lg:w-auto"><Skeleton className="aspect-[220/178]" /><Skeleton className="mt-3 h-5 w-3/4" /></li>
        )) : items.map((n) => (
          <li key={n.id} className="w-[200px] shrink-0 snap-start lg:w-auto">
            <Link to="/nft/$nftId" params={{ nftId: n.id }} className="block rounded-[6px] bg-surface p-[10px]" aria-label={`Ver ${n.name}`}>
              <div className="aspect-[200/160] overflow-hidden rounded-[14px]"><NftImage image={n.image} alt={`${n.name}, arte digital`} sizes="220px" /></div>
            </Link>
            <p className="mt-2 text-[15px]">{n.name}</p>
            <Price nft={n} className="text-[16px]" />
          </li>
        ))}
      </ul>
      <div aria-hidden className="mt-4 hidden justify-center gap-2 lg:flex">
        {[0, 1, 2].map((d) => <span key={d} className={`h-[10px] w-[10px] rounded-full border border-accent ${d === 1 ? 'bg-accent' : ''}`} />)}
      </div>
    </section>
  );
}
