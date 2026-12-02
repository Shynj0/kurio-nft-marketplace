import { useState } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowRight, ChevronDown, SlidersHorizontal, Search } from 'lucide-react';
import { useNftList } from '@/queries/catalog';
import { useSession } from '@/auth/session';
import { toListParams, type HomeSearch } from '@/lib/search';
import type { Nft } from '@/api/types';
import { NftCard, NftCardSkeleton } from '@/components/nft/NftCard';
import { NftImage } from '@/components/nft/NftImage';
import { FiltersPanel } from '@/components/nft/FiltersPanel';
import { Pagination } from '@/components/nft/Pagination';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { notAvailable } from '@/hooks/notAvailable';
import { isApiError } from '@/api/client';
import { cn } from '@/lib/cn';

const TABS: { id: NonNullable<HomeSearch['tab']> | 'all'; label: string }[] = [
  { id: 'all', label: 'Todos os NFTs' }, { id: 'new', label: 'Novos lançamentos' }, { id: 'trending', label: 'Em alta' },
];
const SORTS = [
  { v: 'recent', l: 'Listados recentemente' }, { v: 'price-asc', l: 'Menor preço' }, { v: 'price-desc', l: 'Maior preço' }, { v: 'name', l: 'Nome (A–Z)' },
];

function Hero({ items, loading }: { items: Nft[]; loading: boolean }) {
  const [i, setI] = useState(0);
  const nft = items[i] ?? items[0];
  const small = items[(i + 1) % Math.max(items.length, 1)];
  return (
    <section aria-label="Destaques" className="container-kurio mt-4 md:mt-[30px]">
      <div className="relative grid grid-cols-[1fr_138px] items-center gap-3 rounded-[28px] bg-gradient-to-br from-[#3a2418] to-surface p-4 pb-9 md:min-h-[453px] md:grid-cols-[1fr_452px] md:gap-0 md:rounded-none md:bg-none md:p-0">
        <div className="md:pl-10">
          <p className="text-[13px] md:text-[16px]">Bem-vindo à Kurio</p>
          <h1 className="mt-2 text-[22px] font-bold uppercase leading-[1.1] md:mt-4 md:text-[43px] md:leading-[1.0]">
            Seja dono do futuro<br className="max-md:hidden" /> da arte digital
          </h1>
          <p className="mt-3 max-w-[560px] text-[12px] text-sand md:mt-5 md:text-[14px] md:leading-[1.7]">
            Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.
          </p>
          <Button asChild className="mt-4 h-[38px] w-[160px] uppercase max-md:hidden md:mt-8"><a href="#catalogo">Explorar</a></Button>
          <a href="#catalogo" className="mt-3 inline-flex items-center gap-2 text-[13px] font-bold uppercase text-accent-text md:hidden">Explorar <ArrowRight className="h-4 w-4" aria-hidden /></a>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-[452px]">
          {loading || !nft ? <Skeleton className="h-full w-full rounded-[18px] md:rounded-[24px]" /> : (
            <Link to="/nft/$nftId" params={{ nftId: nft.id }} aria-label={`Ver ${nft.name}`} className="block h-full overflow-hidden rounded-[18px] md:rounded-[24px]">
              <NftImage image={nft.image} alt={`${nft.name}, NFT em destaque`} sizes="(min-width: 768px) 452px, 138px" priority width={960} />
            </Link>
          )}
          {small && !loading && (
            <div aria-hidden className="absolute -bottom-3 -left-5 h-[56px] w-[56px] overflow-hidden rounded-[14px] border-2 border-surface md:hidden">
              <NftImage image={small.image} alt="" sizes="56px" width={160} />
            </div>
          )}
        </div>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2 md:bottom-auto md:left-[calc(50%-100px)] md:top-[calc(100%-4px)] md:translate-x-0" role="group" aria-label="Escolher destaque">
          {[0, 1, 2].map((d) => (
            <button key={d} type="button" aria-label={`Destaque ${d + 1}`} aria-current={d === i} onClick={() => setI(d)} className={cn('h-[8px] w-[8px] rounded-full md:h-[10px] md:w-[10px]', d === i ? 'bg-accent-text' : 'bg-accent/50')} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Promo({ image, title, text, cta }: { image: string; title: string; text: string; cta: () => React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_1.2fr] overflow-hidden rounded-[8px] bg-surface">
      <div className="min-h-[170px] overflow-hidden"><NftImage image={image} alt="" sizes="260px" /></div>
      <div className="flex flex-col items-end justify-center gap-3 p-5 text-right">
        <h3 className="text-[16px] font-bold leading-tight">{title}</h3>
        <p className="text-[13px] text-sand">{text}</p>
        {cta()}
      </div>
    </div>
  );
}

const ARTICLES = [
  { date: '12 de setembro', min: 6, title: 'Como funciona a propriedade de NFTs', text: 'Aprenda a colecionar, negociar e verificar ativos digitais.', image: 'ivory' },
  { date: '13 de setembro', min: 2, title: '10 artistas digitais para acompanhar', text: 'Conheça criadores que moldam a cultura digital.', image: 'emerald' },
  { date: '15 de setembro', min: 3, title: 'Raridade, atributos e procedência', text: 'Entenda raridade, procedência, direitos autorais e utilidade.', image: 'sage' },
  { date: '15 de setembro', min: 2, title: 'Como proteger sua carteira', text: 'Proteja sua carteira, seus ativos e sua identidade.', image: 'golden' },
];

export function HomePage() {
  const search = useSearch({ from: '/' });
  const navigate = useNavigate();
  const { isAuthenticated } = useSession();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const list = useNftList(toListParams(search));
  const hero = useNftList({ tab: 'trending', pageSize: 3, page: 1 });
  const featured = hero.data?.items[1];

  const go = (patch: Partial<HomeSearch>, replace = false) =>
    void navigate({ to: '/', search: (prev: HomeSearch) => ({ ...prev, ...patch, page: patch.page }), replace, resetScroll: false });
  const tab = search.tab ?? 'all';
  const data = list.data;
  const showSkeleton = list.isPending;
  const error = list.isError ? list.error : null;

  const filters = (
    <FiltersPanel
      facets={data?.facets} bounds={data?.priceBounds} category={search.category} network={search.network} min={search.min} max={search.max}
      onCategory={(category) => go({ category })} onNetwork={(network) => go({ network })} onPrice={(min, max) => go({ min, max })}
    />
  );

  return (
    <>
      <div className="container-kurio mt-4 md:hidden">
        <form role="search" className="flex gap-3" onSubmit={(e) => e.preventDefault()}>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-accent-text" aria-hidden />
            <label htmlFor="m-search" className="sr-only">Buscar NFTs e coleções</label>
            <input id="m-search" type="search" defaultValue={search.q ?? ''} key={search.q ?? ''} placeholder="Explorar coleções" onChange={(e) => go({ q: e.target.value.trim() || undefined }, true)} className="h-[52px] w-full rounded-[18px] bg-surface pl-12 pr-4 text-[16px] font-medium placeholder:text-sand" />
          </div>
          <button type="button" onClick={() => setFiltersOpen(true)} aria-label="Abrir filtros" className="flex h-[52px] w-[52px] items-center justify-center rounded-[18px] bg-gradient-to-br from-accent to-[#a8693a] text-ink"><SlidersHorizontal className="h-5 w-5" aria-hidden /></button>
        </form>
      </div>
      <Hero items={hero.data?.items ?? []} loading={hero.isPending} />

      <section id="catalogo" aria-label="Catálogo de NFTs" className="container-kurio mt-8 scroll-mt-4 md:mt-[92px]">
        <div className="grid gap-8 md:grid-cols-[250px_1fr] lg:grid-cols-[312px_1fr] lg:gap-[43px]">
          <aside aria-label="Filtros" className="max-md:hidden">
            <div className="sticky top-4 flex flex-col gap-8">
              {filters}
              <div className="rounded-[8px] bg-surface">
                <p className="px-5 pt-5 text-[18px] font-bold text-accent-text">NFT EM DESTAQUE</p>
                <p className="px-5 pb-3 pt-1 text-center font-bold">OFERTA LIMITADA</p>
                {featured ? (
                  <Link to="/nft/$nftId" params={{ nftId: featured.id }} className="block aspect-square overflow-hidden rounded-[18px]" aria-label={`Oferta limitada: ${featured.name}`}>
                    <NftImage image={featured.image} alt={featured.name} sizes="312px" />
                  </Link>
                ) : <Skeleton className="aspect-square" />}
              </div>
            </div>
          </aside>

          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Tipo de listagem" className="flex gap-4 overflow-x-auto md:gap-6">
                {TABS.map((t) => (
                  <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => go({ tab: t.id === 'all' ? undefined : t.id })}
                    className={cn('whitespace-nowrap border-b-2 pb-1 text-[13px] md:text-[16px]', tab === t.id ? 'border-accent-text text-accent-text' : 'border-transparent text-cream')}>
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[15px] max-md:hidden">
                <label htmlFor="sort">Ordenar por:</label>
                <div className="relative">
                  <select id="sort" value={search.sort ?? 'recent'} onChange={(e) => go({ sort: e.target.value === 'recent' ? undefined : (e.target.value as HomeSearch['sort']) })} className="appearance-none bg-transparent pr-6 text-[15px]">
                    {SORTS.map((s) => <option key={s.v} value={s.v} className="bg-surface">{s.l}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2" aria-hidden />
                </div>
              </div>
            </div>

            {search.q && <p className="mb-4 text-[14px] text-sand" role="status">Resultados para “{search.q}” <button type="button" className="ml-2 text-accent-text underline" onClick={() => go({ q: undefined })}>limpar busca</button></p>}
            {search.fav && !isAuthenticated ? (
              <EmptyState title="Entre para ver sua lista de interesse" action={<Button asChild><Link to="/login" search={{ redirect: '/?fav=true' }}>Entrar</Link></Button>} />
            ) : error && !data ? (
              <EmptyState tone="error" title={isApiError(error) && error.status === 0 ? 'Sem conexão com o servidor' : 'Não foi possível carregar o catálogo'} action={<Button onClick={() => void list.refetch()}>Tentar novamente</Button>} />
            ) : (
              <div aria-busy={list.isFetching} className={cn(list.isPlaceholderData && 'opacity-70 transition-opacity')}>
                {data && data.items.length === 0 ? (
                  <EmptyState title="Nenhum NFT encontrado" text="Ajuste a busca ou remova alguns filtros." action={<Button variant="outline" asChild><Link to="/" search={{}}>Limpar filtros</Link></Button>} />
                ) : (
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-[33px] md:gap-y-[43px] max-md:[&>li:nth-child(even)]:mt-8">
                    {showSkeleton ? Array.from({ length: 9 }, (_, i) => <li key={i}><NftCardSkeleton /></li>)
                      : data?.items.map((n, i) => <li key={n.id}><NftCard nft={n} priority={i < 3} compact /></li>)}
                  </ul>
                )}
                {error && data && <p role="alert" className="mt-4 text-danger">Falha ao atualizar. <button className="underline" onClick={() => void list.refetch()}>Tentar novamente</button></p>}
                {data && <Pagination page={data.page} totalPages={data.totalPages} onChange={(page) => go({ page })} />}
                <p className="sr-only" role="status">{data ? `${data.total} NFTs encontrados` : 'Carregando NFTs'}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Destaques da plataforma" className="container-kurio mt-[90px] grid gap-5 md:grid-cols-2">
        <Promo image="emerald" title="Lançamentos gênesis de edição limitada" text="Colecione edições escassas diretamente dos criadores antes da revelação pública."
          cta={() => <Button asChild size="sm" className="h-[34px]"><Link to="/" search={{ tab: 'new' }} hash="catalogo">Explorar <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>} />
        <Promo image="ivory" title="Arte digital selecionada e muito mais" text="Explore novos artistas, coleções verificadas e obras digitais que definem a cultura."
          cta={() => <Button asChild size="sm" className="h-[34px]"><Link to="/" search={{ category: 'arte-digital' }} hash="catalogo">Explorar <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>} />
      </section>

      <section aria-labelledby="journal" className="container-kurio mt-[70px]">
        <h2 id="journal" className="text-center text-[24px] font-bold">Diário da Cunhagem</h2>
        <p className="mt-2 text-center text-[13px] text-sand">Histórias, guias e insights para colecionadores sobre o universo da propriedade digital.</p>
        <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-[10px]">
          {ARTICLES.map((a) => (
            <li key={a.title} className="overflow-hidden rounded-[6px] bg-surface">
              <div className="aspect-[290/180] overflow-hidden"><NftImage image={a.image} alt="" sizes="290px" /></div>
              <div className="p-3">
                <p className="text-[11px] text-sand">{a.date} | Leitura de {a.min} min</p>
                <h3 className="mt-2 text-[14px] font-bold leading-tight">{a.title}</h3>
                <p className="mt-1 text-[12px] text-sand">{a.text}</p>
                <button type="button" className="mt-2 text-[12px] font-bold text-accent-text" onClick={() => notAvailable('O artigo')}>Ler mais →</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
        <DialogContent className="top-auto bottom-0 max-w-none translate-y-0 rounded-t-[28px] p-5 md:hidden" style={{ top: 'auto', bottom: 0, transform: 'translateX(-50%)' }}>
          <DialogTitle className="mb-4 text-[18px] font-bold">Filtros</DialogTitle>
          <DialogDescription className="sr-only">Filtre por coleção, preço e rede.</DialogDescription>
          {filters}
          <Button className="mt-5 w-full" onClick={() => setFiltersOpen(false)}>Ver {data?.total ?? ''} resultados</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EmptyState({ title, text, action, tone }: { title: string; text?: string; action?: React.ReactNode; tone?: 'error' }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-[14px] bg-surface p-8 text-center">
      <p className={cn('text-[18px] font-bold', tone === 'error' && 'text-danger')}>{title}</p>
      {text && <p className="text-sand">{text}</p>}
      {action}
    </div>
  );
}