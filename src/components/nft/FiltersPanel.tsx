import { useEffect, useState } from 'react';
import type { CategoryKey, NetworkKey, NftListResponse } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  'arte-digital': 'Arte digital', fotografia: 'Fotografia', musica: 'Música', 'arte-3d': 'Arte 3D', colecionaveis: 'Colecionáveis',
  generativa: 'Generativa', jogos: 'Jogos', assinaturas: 'Assinaturas', utilidade: 'Utilidade',
};
const NETWORK_LABELS: Record<NetworkKey, string> = { ethereum: 'Ethereum', polygon: 'Polygon', solana: 'Solana' };

const toCents = (s: string) => Math.round(Number(s) * 100);
const fromCents = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const pt = (c: number) => fromCents(c).replace('.', ',');

interface Props {
  facets?: NftListResponse['facets'];
  bounds?: NftListResponse['priceBounds'];
  category?: CategoryKey;
  network?: NetworkKey;
  min?: string;
  max?: string;
  onCategory: (c?: CategoryKey) => void;
  onNetwork: (n?: NetworkKey) => void;
  onPrice: (min?: string, max?: string) => void;
}

export function FiltersPanel({ facets, bounds, category, network, min, max, onCategory, onNetwork, onPrice }: Props) {
  const lowB = bounds ? toCents(bounds.min) : 2;
  const highB = bounds ? toCents(bounds.max) : 1230;
  const [lo, setLo] = useState(min ? toCents(min) : lowB);
  const [hi, setHi] = useState(max ? toCents(max) : highB);
  useEffect(() => { setLo(min ? toCents(min) : lowB); setHi(max ? toCents(max) : highB); }, [min, max, lowB, highB]);

  const item = (active: boolean) => cn('flex w-full items-center justify-between rounded-sm py-[7px] pl-3 text-left text-[15px] hover:text-accent-text', active ? 'text-accent-text' : 'text-sand');
  const pct = (v: number) => ((v - lowB) / Math.max(1, highB - lowB)) * 100;

  return (
    <div className="flex flex-col gap-8 bg-surface px-5 py-5 max-md:bg-transparent max-md:px-0">
      <section aria-labelledby="f-col">
        <h2 id="f-col" className="mb-3 text-[18px] font-bold">Coleções</h2>
        <ul className="px-3 max-md:px-0">
          {(Object.keys(CATEGORY_LABELS) as CategoryKey[]).map((c) => (
            <li key={c}>
              <button type="button" aria-pressed={category === c} className={item(category === c)} onClick={() => onCategory(category === c ? undefined : c)}>
                <span>{CATEGORY_LABELS[c]}</span>
                {facets ? <span className="pr-0 text-sand">({facets.categories[c]})</span> : <Skeleton className="h-4 w-8" />}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="f-price">
        <h2 id="f-price" className="mb-4 text-[18px] font-bold">Faixa de preço</h2>
        <div className="px-3 max-md:px-0">
          <div className="range-dual">
            <div aria-hidden className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-line" />
            <div aria-hidden className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-accent" style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }} />
            <input type="range" aria-label="Preço mínimo em ETH" min={lowB} max={highB} step={1} value={lo} onChange={(e) => setLo(Math.min(Number(e.target.value), hi))} />
            <input type="range" aria-label="Preço máximo em ETH" min={lowB} max={highB} step={1} value={hi} onChange={(e) => setHi(Math.max(Number(e.target.value), lo))} />
          </div>
          <p className="mt-3 text-[15px] text-sand">Preço: {pt(lo)} - {pt(hi)} ETH</p>
          <Button size="sm" className="mt-3 h-[34px] px-4" onClick={() => onPrice(lo > lowB ? fromCents(lo) : undefined, hi < highB ? fromCents(hi) : undefined)}>Aplicar</Button>
        </div>
      </section>
      <section aria-labelledby="f-net">
        <h2 id="f-net" className="mb-3 text-[18px] font-bold">Rede</h2>
        <ul className="px-3 max-md:px-0">
          {(Object.keys(NETWORK_LABELS) as NetworkKey[]).map((n) => (
            <li key={n}>
              <button type="button" aria-pressed={network === n} className={item(network === n)} onClick={() => onNetwork(network === n ? undefined : n)}>
                <span>{NETWORK_LABELS[n]}</span>
                {facets ? <span>({facets.networks[n]})</span> : <Skeleton className="h-4 w-8" />}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
