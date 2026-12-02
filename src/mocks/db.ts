import type { Cart, EditionId, Nft, NftEdition, Order, Profile, Wallet } from '@/api/types';
import { local } from '@/lib/utils';
import { CATALOG } from './fixtures/catalog';

export interface UserRec { id: string; email: string; username: string; salt: string; passwordHash: string; profile: Profile }
export interface SessionRec { token: string; userId: string; expiresAt: number }
export interface CartItemRec { id: string; nftId: string; edition: EditionId; quantity: number; seenPrice: string }
export interface CartRec { id: string; owner: string; items: CartItemRec[]; coupon: string | null; version: number }
export interface OrderRec extends Order {
  userId: string;
  settleAt: number;
  outcome: 'confirmed' | 'declined';
  idempotencyKey: string;
  fingerprint: string;
  /** Itens comprados (para remover do carrinho apenas o que foi comprado). */
  purchased: { nftId: string; edition: EditionId; quantity: number }[];
}
export interface NftState { price: string; previousPrice: string | null; editions: NftEdition[]; version: number }

export interface Db {
  v: 1;
  users: UserRec[];
  sessions: SessionRec[];
  carts: Record<string, CartRec>;
  favorites: Record<string, string[]>;
  wallets: Record<string, Wallet[]>;
  connections: Record<string, boolean>;
  nftState: Record<string, NftState>;
  orders: OrderRec[];
  seq: number;
}

const KEY = 'kurio.mock.db';
export const SESSION_TTL_MS = 60 * 60 * 1000;
let db: Db | null = null;

export async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const hashPassword = (salt: string, password: string) => sha256(`${salt}:${password}`);

/** Usuários fictícios. Senha (ambos): Kurio@123 — armazenada apenas como hash salgado (SHA-256). */
async function seed(): Promise<Db> {
  const mk = async (id: string, email: string, username: string, displayName: string, ens: string): Promise<UserRec> => {
    const salt = `salt-${id}`;
    return {
      id, email, username, salt, passwordHash: await hashPassword(salt, 'Kurio@123'),
      profile: { displayName, username, email, walletAlias: 'Principal', ens, avatarUrl: null },
    };
  };
  const mkWallet = (userId: string, ens: string, address: string): Wallet[] => [
    {
      id: `w-${userId}-1`, kind: 'primary', displayName: 'Principal', alias: 'Principal', network: 'ethereum', address,
      provider: 'metamask', email: `${userId}@kurio.test`, profileName: 'Colecionador', referralCode: 'KURIO-2026', ens,
    },
    {
      id: `w-${userId}-2`, kind: 'secondary', displayName: 'Reserva', alias: 'Reserva', network: 'polygon',
      address: '0x5Bb2c1d8E4a9F7036c1D2e8B3a4f60917cA2d4E9', provider: 'coinbase', email: `${userId}@kurio.test`,
      profileName: 'Colecionador', referralCode: 'KURIO-2026', ens: 'nova.kurio.eth',
    },
  ];
  const ana = await mk('u1', 'ana@kurio.test', 'ana_nft', 'Ana Colecionadora', 'ana.eth');
  const bruno = await mk('u2', 'bruno@kurio.test', 'bruno_art', 'Bruno Criador', 'bruno.eth');
  return {
    v: 1,
    users: [ana, bruno],
    sessions: [],
    carts: {},
    favorites: { u1: ['nft-0009'], u2: [] },
    wallets: {
      u1: mkWallet('u1', 'ana.eth', '0xA91F3c7B2d9e4a5B6C8d0E1f2A3b4C5d6E7fE82C'),
      u2: mkWallet('u2', 'bruno.eth', '0x3C4d5E6f708192a3B4c5D6e7F8091a2b3C4D5e6F'),
    },
    connections: {},
    nftState: {},
    orders: [],
    seq: 0,
  };
}

export async function initDb(): Promise<Db> {
  if (db) return db;
  const stored = local.read<Db>(KEY);
  db = stored && stored.v === 1 ? stored : await seed();
  if (!stored) save();
  return db;
}

export function getDb(): Db {
  if (!db) throw new Error('Mock DB não inicializado (initDb)');
  return db;
}
export function save() {
  if (db) local.write(KEY, db);
}
/** Restaura integralmente o cenário conhecido (dados semeados). */
export async function resetDb() {
  local.remove(KEY);
  db = null;
  await initDb();
}
export const nextSeq = () => {
  const d = getDb();
  d.seq += 1;
  return d.seq;
};

// ---- Catálogo efetivo (fixture + estado mutável) ----
export function effectiveNft(base: Nft): Nft {
  const s = getDb().nftState[base.id];
  return s ? { ...base, price: s.price, previousPrice: s.previousPrice, editions: s.editions, version: s.version } : base;
}
export const allNfts = (): Nft[] => CATALOG.map(effectiveNft);
export const findNft = (id: string): Nft | undefined => {
  const base = CATALOG.find((n) => n.id === id);
  return base ? effectiveNft(base) : undefined;
};
/** Altera preço/edições, incrementa a versão e persiste. Retorna o NFT atualizado. */
export function patchNft(id: string, patch: Partial<Pick<NftState, 'price' | 'previousPrice' | 'editions'>>): Nft {
  const cur = findNft(id);
  if (!cur) throw new Error(`NFT inexistente: ${id}`);
  getDb().nftState[id] = {
    price: patch.price ?? cur.price,
    previousPrice: patch.previousPrice === undefined ? cur.previousPrice : patch.previousPrice,
    editions: patch.editions ?? cur.editions,
    version: cur.version + 1,
  };
  save();
  return findNft(id) as Nft;
}

export type { Cart };
