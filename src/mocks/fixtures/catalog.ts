import type { CategoryKey, EditionId, Nft, NetworkKey } from '@/api/types';

/** PRNG determinístico (mulberry32): os fixtures são idênticos em qualquer execução. */
export function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const CATEGORY_COUNTS: Record<CategoryKey, number> = {
  'arte-digital': 33, fotografia: 12, musica: 65, 'arte-3d': 39, colecionaveis: 23,
  generativa: 17, jogos: 19, assinaturas: 13, utilidade: 18,
};
export const NETWORK_COUNTS: Record<NetworkKey, number> = { ethereum: 119, polygon: 78, solana: 86 };

/** Corte determinístico de "Novos lançamentos". */
export const NEW_CUTOFF = Date.parse('2026-09-11T00:00:00Z');
const BASE_DATE = Date.parse('2026-09-15T12:00:00Z');

type ImageKey = 'emerald' | 'sage' | 'ivory' | 'golden';

interface Seed {
  name: string; num: number; price: string; prev?: string; image: ImageKey; rare?: boolean;
}

// Primeiras 9 posições: exatamente o catálogo do Figma (ordem "Listados recentemente").
const FIGMA: Seed[] = [
  { name: 'Emerald Ape', num: 42, price: '1.19', image: 'emerald' },
  { name: 'Sage Nomad', num: 9, price: '1.69', image: 'sage' },
  { name: 'Neon Vessel', num: 552, price: '1.99', prev: '2.29', image: 'ivory', rare: true },
  { name: 'Cosmic Bloom', num: 118, price: '1.29', image: 'sage' },
  { name: 'Violet Nomad', num: 314, price: '1.39', image: 'sage' },
  { name: 'Ivory Baron', num: 88, price: '1.79', image: 'ivory' },
  { name: 'Golden Beat', num: 207, price: '0.99', image: 'golden' },
  { name: 'Golden Frequency', num: 71, price: '0.59', image: 'sage' },
  { name: 'Golden Signal', num: 160, price: '0.39', image: 'golden' },
];

const PREFIX = ['Cosmic', 'Violet', 'Ivory', 'Golden', 'Emerald', 'Sage', 'Neon', 'Amber', 'Coral', 'Onyx', 'Jade', 'Lunar', 'Solar', 'Misty', 'Crimson', 'Cobalt'];
const SUFFIX: Record<ImageKey, string[]> = {
  emerald: ['Ape', 'Captain', 'Varsity'],
  sage: ['Nomad', 'Bloom', 'Drifter'],
  ivory: ['Baron', 'Vessel', 'Duke'],
  golden: ['Beat', 'Signal', 'Echo'],
};
const IMAGES: ImageKey[] = ['emerald', 'sage', 'ivory', 'golden'];
const ATTRS: Record<ImageKey, string[]> = {
  emerald: ['Óculos', 'Esmeralda'], sage: ['Chapéu', 'Moletom roxo'], ivory: ['Blazer', 'Gola alta'], golden: ['Fones', 'Dourado'],
};

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pad4 = (n: number) => String(n).padStart(4, '0');
const price2 = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

function build(): Nft[] {
  const rand = rng(20260915);
  const total = Object.values(CATEGORY_COUNTS).reduce((a, b) => a + b, 0); // 239
  const rest = total - FIGMA.length;

  // Categorias: contagens exatas do Figma (as 9 primeiras são "Arte digital").
  const catPool: CategoryKey[] = [];
  (Object.keys(CATEGORY_COUNTS) as CategoryKey[]).forEach((c) => {
    const n = CATEGORY_COUNTS[c] - (c === 'arte-digital' ? FIGMA.length : 0);
    for (let i = 0; i < n; i++) catPool.push(c);
  });
  const cats = shuffle(catPool, rand);

  // Redes: primária por NFT + 44 NFTs também listados na Solana => Ethereum 119 / Polygon 78 / Solana 86.
  const primaryPool: NetworkKey[] = [];
  for (let i = 0; i < NETWORK_COUNTS.ethereum - FIGMA.length; i++) primaryPool.push('ethereum');
  for (let i = 0; i < NETWORK_COUNTS.polygon; i++) primaryPool.push('polygon');
  const solanaOnly = rest - primaryPool.length; // 42
  for (let i = 0; i < solanaOnly; i++) primaryPool.push('solana');
  const primaries = shuffle(primaryPool, rand);
  const extraSolana = NETWORK_COUNTS.solana - solanaOnly; // 44
  const extraIdx = new Set(
    shuffle(primaries.map((p, i) => (p === 'solana' ? -1 : i)).filter((i) => i >= 0), rand).slice(0, extraSolana),
  );

  const usedNums = new Set(FIGMA.map((f) => f.num));
  const seeds: (Seed & { category: CategoryKey; networks: NetworkKey[] })[] = FIGMA.map((f) => ({
    ...f, category: 'arte-digital', networks: ['ethereum'],
  }));
  for (let i = 0; i < rest; i++) {
    const image = IMAGES[Math.floor(rand() * 4)];
    let num = 1 + Math.floor(rand() * 999);
    while (usedNums.has(num)) num = (num % 999) + 1;
    usedNums.add(num);
    // Preços 0.02–12.30 (distribuição enviesada para valores baixos); extremos garantidos.
    let cents = Math.round(2 + Math.pow(rand(), 2.4) * 1228);
    if (i === 0) cents = 2;
    if (i === 1) cents = 1230;
    const networks: NetworkKey[] = [primaries[i]];
    if (extraIdx.has(i)) networks.push('solana');
    seeds.push({
      name: `${PREFIX[Math.floor(rand() * PREFIX.length)]} ${SUFFIX[image][Math.floor(rand() * 3)]}`,
      num, price: price2(cents), image, rare: rand() < 0.14, category: cats[i], networks,
    });
  }

  return seeds.map((s, i): Nft => {
    const available = (id: EditionId, max: number): { id: EditionId; available: number } => ({
      id, available: i < FIGMA.length ? max : Math.floor(rand() * (max + 1)),
    });
    const attributes = [...ATTRS[s.image], ...(s.rare ? ['Raro'] : [])];
    return {
      id: `nft-${pad4(s.num)}`,
      name: `${s.name} #${String(s.num).padStart(3, '0')}`,
      tokenId: `#${pad4(s.num)}`,
      price: s.price,
      previousPrice: s.prev ?? null,
      image: s.image,
      category: s.category,
      networks: s.networks,
      rare: !!s.rare,
      collection: 'Kurio Apes',
      description:
        'Um colecionável digital finalizado à mão da coleção Kurio Editions, verificado na Ethereum, com arte desbloqueável e acesso para colecionadores.',
      attributes: i === 0 ? ['Óculos', 'Esmeralda', 'Raro'] : attributes,
      editions: [
        { id: '1/1', available: i < FIGMA.length ? 1 : Math.floor(rand() * 2) },
        available('1/10', 10),
        available('1/50', 50),
        { id: 'ABERTA', available: i < FIGMA.length ? 999 : Math.floor(rand() * 400) },
      ],
      rating: i === 0 ? 4.8 : Math.round((4 + rand()) * 10) / 10,
      reviewCount: i === 0 ? 19 : 3 + Math.floor(rand() * 60),
      royaltyPct: 5,
      creator: 'Nova Sato',
      contract: '0x7A42...19E8',
      createdAt: new Date(BASE_DATE - i * 6 * 3600 * 1000).toISOString(),
      trend: i < FIGMA.length ? 80 - i : Math.floor(rand() * 100),
      version: 1,
    };
  });
}

export const CATALOG: Nft[] = build();
