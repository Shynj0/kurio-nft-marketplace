import { http } from 'msw';
import type { CategoryKey, NetworkKey, NftListResponse, SortKey, CatalogTab } from '@/api/types';
import { compareEth, isEthString, toWei } from '@/lib/eth';
import { allNfts, findNft, getDb } from '../db';
import { authenticate, fail, ok, withNetwork } from '../http';
import { NEW_CUTOFF } from '../fixtures/catalog';
import { getScenario } from '../scenarios';

const CATEGORIES: CategoryKey[] = ['arte-digital', 'fotografia', 'musica', 'arte-3d', 'colecionaveis', 'generativa', 'jogos', 'assinaturas', 'utilidade'];
const NETWORKS: NetworkKey[] = ['ethereum', 'polygon', 'solana'];
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const nftHandlers = [
  http.get('/api/nfts', withNetwork('catalog', ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const page = Math.max(1, Number.parseInt(sp.get('page') ?? '1', 10) || 1);
    const pageSize = Math.min(48, Math.max(1, Number.parseInt(sp.get('pageSize') ?? '9', 10) || 9));
    const q = norm((sp.get('q') ?? '').trim());
    const category = sp.get('category') as CategoryKey | null;
    const network = sp.get('network') as NetworkKey | null;
    const min = sp.get('min');
    const max = sp.get('max');
    const tab = (sp.get('tab') ?? 'all') as CatalogTab;
    const sort = (sp.get('sort') ?? 'recent') as SortKey;

    if ((min && !isEthString(min)) || (max && !isEthString(max))) {
      return fail(422, 'VALIDATION_ERROR', 'Faixa de preço inválida.', { fieldErrors: { price: 'Faixa de preço inválida.' } });
    }
    let favIds: string[] | null = null;
    if (sp.get('fav') === 'true') {
      const auth = authenticate(request);
      if ('error' in auth) return auth.error;
      favIds = getDb().favorites[auth.user.id] ?? [];
    }

    const all = allNfts();
    const zeroCats = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<CategoryKey, number>;
    const zeroNets = Object.fromEntries(NETWORKS.map((n) => [n, 0])) as Record<NetworkKey, number>;
    const facets = { categories: { ...zeroCats }, networks: { ...zeroNets } };
    all.forEach((n) => {
      facets.categories[n.category]++;
      n.networks.forEach((x) => facets.networks[x]++);
    });
    const prices = all.map((n) => n.price).sort(compareEth);
    const priceBounds = { min: prices[0], max: prices[prices.length - 1] };

    if (getScenario().catalogEmpty) {
      const empty: NftListResponse = { items: [], page: 1, pageSize, total: 0, totalPages: 0, facets: { categories: zeroCats, networks: zeroNets }, priceBounds };
      return ok(empty);
    }

    let list = all.filter((n) => {
      if (q && !norm(`${n.name} ${n.tokenId} ${n.collection} ${n.attributes.join(' ')}`).includes(q)) return false;
      if (category && n.category !== category) return false;
      if (network && !n.networks.includes(network)) return false;
      if (min && toWei(n.price) < toWei(min)) return false;
      if (max && toWei(n.price) > toWei(max)) return false;
      if (tab === 'new' && Date.parse(n.createdAt) < NEW_CUTOFF) return false;
      if (tab === 'trending' && n.trend < 70) return false;
      if (favIds && !favIds.includes(n.id)) return false;
      return true;
    });
    if (sort === 'price-asc') list = [...list].sort((a, b) => compareEth(a.price, b.price) || a.id.localeCompare(b.id));
    else if (sort === 'price-desc') list = [...list].sort((a, b) => compareEth(b.price, a.price) || a.id.localeCompare(b.id));
    else if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    // 'recent' preserva a ordem de criação (fixture já ordenado por createdAt desc)

    const total = list.length;
    const totalPages = Math.ceil(total / pageSize);
    const body: NftListResponse = { items: list.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, totalPages, facets, priceBounds };
    return ok(body);
  })),

  http.get('/api/nfts/:id', withNetwork('catalog', ({ params }) => {
    const nft = findNft(String(params.id));
    return nft ? ok(nft) : fail(404, 'NOT_FOUND', 'NFT não encontrado.');
  })),
];
