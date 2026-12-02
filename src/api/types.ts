/** Contratos tipados compartilhados entre transporte (Axios), estado (Query) e interface. */
import type { EthString } from '@/lib/eth';

export type CategoryKey =
  | 'arte-digital' | 'fotografia' | 'musica' | 'arte-3d' | 'colecionaveis'
  | 'generativa' | 'jogos' | 'assinaturas' | 'utilidade';
export type NetworkKey = 'ethereum' | 'polygon' | 'solana';
export type EditionId = '1/1' | '1/10' | '1/50' | 'ABERTA';
export type SortKey = 'recent' | 'price-asc' | 'price-desc' | 'name';
export type CatalogTab = 'all' | 'new' | 'trending';

export interface NftEdition { id: EditionId; available: number }

export interface Nft {
  id: string;
  name: string;
  tokenId: string;
  price: EthString;
  previousPrice: EthString | null;
  /** Base do asset em /img (ex.: "emerald" → /img/emerald-480.webp). */
  image: string;
  category: CategoryKey;
  networks: NetworkKey[];
  rare: boolean;
  collection: string;
  description: string;
  attributes: string[];
  editions: NftEdition[];
  rating: number;
  reviewCount: number;
  royaltyPct: number;
  creator: string;
  contract: string;
  createdAt: string;
  trend: number;
  /** Versão monotônica do recurso (usada para descartar eventos antigos). */
  version: number;
}

export interface NftListParams {
  q?: string;
  category?: CategoryKey;
  network?: NetworkKey;
  min?: EthString;
  max?: EthString;
  tab?: CatalogTab;
  sort?: SortKey;
  page?: number;
  pageSize?: number;
  fav?: boolean;
}

export interface NftListResponse {
  items: Nft[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  facets: { categories: Record<CategoryKey, number>; networks: Record<NetworkKey, number> };
  priceBounds: { min: EthString; max: EthString };
}

export interface User { id: string; email: string; username: string }
export interface SessionInfo { user: User; expiresAt: string }
export interface AuthResponse extends SessionInfo { token: string }
export interface LoginBody { email: string; password: string }
export interface SignupBody { username: string; email: string; password: string; confirmPassword: string }

export interface CartItem {
  id: string;
  nftId: string;
  name: string;
  tokenId: string;
  image: string;
  edition: EditionId;
  quantity: number;
  unitPrice: EthString;
  lineTotal: EthString;
  maxQuantity: number;
  /** Preenchido quando o preço mudou desde a última vez que o usuário viu o item. */
  priceChangedFrom: EthString | null;
  soldOut: boolean;
}
export interface CartCoupon { code: string; label: string }
export interface Quote {
  subtotal: EthString;
  discount: EthString;
  networkFee: EthString;
  total: EthString;
  /** Hash determinístico do conteúdo da cotação. O checkout só confirma com a versão atual. */
  version: string;
}
export interface Cart {
  id: string;
  version: number;
  items: CartItem[];
  coupon: CartCoupon | null;
  quote: Quote;
  itemCount: number;
}

export type WalletProvider = 'metamask' | 'walletconnect' | 'coinbase';
export interface Wallet {
  id: string;
  kind: 'primary' | 'secondary';
  displayName: string;
  alias: string;
  network: NetworkKey;
  address: string;
  provider: WalletProvider;
  email: string;
  profileName: string;
  referralCode: string;
  ens: string;
}
export type WalletInput = Omit<Wallet, 'id'>;

export interface Profile {
  displayName: string;
  username: string;
  email: string;
  walletAlias: string;
  ens: string;
  avatarUrl: string | null;
}
export interface PasswordChangeBody { currentPassword: string; newPassword: string; confirmPassword: string }

export type OrderStatus = 'pending' | 'confirmed' | 'declined';
export interface OrderItem {
  nftId: string; name: string; tokenId: string; image: string; edition: EditionId;
  quantity: number; unitPrice: EthString; lineTotal: EthString;
}
export interface Order {
  id: string;
  status: OrderStatus;
  version: number;
  txHash: string | null;
  createdAt: string;
  items: OrderItem[];
  subtotal: EthString;
  discount: EthString;
  networkFee: EthString;
  total: EthString;
  walletProvider: WalletProvider;
  walletAddress: string;
  network: NetworkKey;
  failureReason: string | null;
}
export interface CollectorInfo {
  displayName: string; username: string; email: string; profileName: string; referralCode: string; ens: string; note?: string;
}
export interface CreateOrderBody {
  quoteVersion: string;
  walletId: string;
  provider: WalletProvider;
  network: NetworkKey;
  collector: CollectorInfo;
}

export type ErrorCode =
  | 'VALIDATION_ERROR' | 'SESSION_INVALID' | 'SESSION_EXPIRED' | 'INVALID_CREDENTIALS' | 'FORBIDDEN' | 'NOT_FOUND'
  | 'EMAIL_TAKEN' | 'USERNAME_TAKEN' | 'COUPON_INVALID' | 'COUPON_EXPIRED' | 'SOLD_OUT' | 'QUOTE_CHANGED'
  | 'IDEMPOTENCY_CONFLICT' | 'WALLET_REJECTED' | 'RATE_LIMITED' | 'TRANSIENT' | 'NETWORK' | 'TIMEOUT' | 'UNKNOWN';

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
  /** Estado atual do servidor (ex.: carrinho recotado em QUOTE_CHANGED). */
  details?: unknown;
}

/** Eventos Socket.IO. `version` é a versão do recurso; `id` é estável para deduplicação. */
export interface RealtimeEnvelope<T extends string, D> {
  id: string;
  type: T;
  resource: { type: 'nft' | 'order'; id: string };
  version: number;
  occurredAt: string;
  /** Escopo do usuário: eventos de outra sessão são descartados pelo cliente. */
  scope: { userId: string | null };
  data: D;
}
export type NftUpdatedEvent = RealtimeEnvelope<'nft.updated', Pick<Nft, 'price' | 'previousPrice' | 'editions'>>;
export type OrderUpdatedEvent = RealtimeEnvelope<'order.updated', { order: Order }>;
