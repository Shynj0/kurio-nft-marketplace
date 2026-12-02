import type { CatalogTab, CategoryKey, NetworkKey, NftListParams, SortKey } from '@/api/types';
import { isEthString } from './eth';

export interface HomeSearch {
  q?: string; category?: CategoryKey; network?: NetworkKey; min?: string; max?: string;
  tab?: CatalogTab; sort?: SortKey; page?: number; fav?: boolean;
}
const CATS = ['arte-digital', 'fotografia', 'musica', 'arte-3d', 'colecionaveis', 'generativa', 'jogos', 'assinaturas', 'utilidade'];
const NETS = ['ethereum', 'polygon', 'solana'];
const SORTS = ['recent', 'price-asc', 'price-desc', 'name'];
const TABS = ['all', 'new', 'trending'];
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/** Estado do catálogo vive na URL: busca, filtros, ordenação e paginação sobrevivem a refresh/histórico. */
export function validateHomeSearch(raw: Record<string, unknown>): HomeSearch {
  const page = Number(raw.page);
  const min = str(raw.min != null ? String(raw.min) : undefined);
  const max = str(raw.max != null ? String(raw.max) : undefined);
  const category = str(raw.category);
  const network = str(raw.network);
  const sort = str(raw.sort);
  const tab = str(raw.tab);
  return {
    q: str(raw.q),
    category: category && CATS.includes(category) ? (category as CategoryKey) : undefined,
    network: network && NETS.includes(network) ? (network as NetworkKey) : undefined,
    min: min && isEthString(min) ? min : undefined,
    max: max && isEthString(max) ? max : undefined,
    sort: sort && SORTS.includes(sort) && sort !== 'recent' ? (sort as SortKey) : undefined,
    tab: tab && TABS.includes(tab) && tab !== 'all' ? (tab as CatalogTab) : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
    fav: raw.fav === true || raw.fav === 'true' ? true : undefined,
  };
}
export const toListParams = (s: HomeSearch): NftListParams => ({ ...s, pageSize: 9, page: s.page ?? 1 });
