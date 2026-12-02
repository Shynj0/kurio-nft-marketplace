import { http } from './client';
import type {
  AuthResponse, Cart, CreateOrderBody, EditionId, LoginBody, Nft, NftListParams, NftListResponse, Order,
  PasswordChangeBody, Profile, SessionInfo, SignupBody, Wallet, WalletInput,
} from './types';

type Signal = { signal?: AbortSignal };

export function serializeListParams(p: NftListParams): Record<string, string> {
  const out: Record<string, string> = {};
  (Object.entries(p) as [string, unknown][]).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '' || v === false) return;
    out[k] = String(v);
  });
  return out;
}

/** Cliente REST tipado. Todas as chamadas passam pelo Axios (`http`). Nenhuma resposta fictícia aqui: o MSW intercepta na rede. */
export const api = {
  // Sessão e conta
  signup: (body: SignupBody) => http.post<AuthResponse>('/auth/signup', body).then((r) => r.data),
  login: (body: LoginBody) => http.post<AuthResponse>('/auth/login', body).then((r) => r.data),
  logout: () => http.post<void>('/auth/logout').then((r) => r.data),
  session: ({ signal }: Signal = {}) => http.get<SessionInfo>('/auth/session', { signal }).then((r) => r.data),

  // NFTs
  listNfts: (params: NftListParams, { signal }: Signal = {}) =>
    http.get<NftListResponse>('/nfts', { params: serializeListParams(params), signal }).then((r) => r.data),
  getNft: (id: string, { signal }: Signal = {}) => http.get<Nft>(`/nfts/${encodeURIComponent(id)}`, { signal }).then((r) => r.data),

  // Favoritos
  getFavorites: ({ signal }: Signal = {}) => http.get<{ ids: string[] }>('/favorites', { signal }).then((r) => r.data),
  addFavorite: (nftId: string) => http.put<{ ids: string[] }>(`/favorites/${encodeURIComponent(nftId)}`).then((r) => r.data),
  removeFavorite: (nftId: string) => http.delete<{ ids: string[] }>(`/favorites/${encodeURIComponent(nftId)}`).then((r) => r.data),

  // Carrinho (também para visitantes, via X-Cart-Id)
  getCart: ({ signal }: Signal = {}) => http.get<Cart>('/cart', { signal }).then((r) => r.data),
  addCartItem: (body: { nftId: string; edition: EditionId; quantity: number }) => http.post<Cart>('/cart/items', body).then((r) => r.data),
  updateCartItem: (itemId: string, quantity: number) => http.patch<Cart>(`/cart/items/${itemId}`, { quantity }).then((r) => r.data),
  removeCartItem: (itemId: string) => http.delete<Cart>(`/cart/items/${itemId}`).then((r) => r.data),
  setCoupon: (code: string) => http.put<Cart>('/cart/coupon', { code }).then((r) => r.data),
  removeCoupon: () => http.delete<Cart>('/cart/coupon').then((r) => r.data),
  ackCart: () => http.post<Cart>('/cart/ack').then((r) => r.data),
  mergeCart: (guestCartId: string) => http.post<Cart>('/cart/merge', { guestCartId }).then((r) => r.data),

  // Pedidos (criação idempotente)
  createOrder: (body: CreateOrderBody, idempotencyKey: string) =>
    http.post<Order>('/orders', body, { headers: { 'Idempotency-Key': idempotencyKey } }).then((r) => r.data),
  getOrder: (id: string, { signal }: Signal = {}) => http.get<Order>(`/orders/${encodeURIComponent(id)}`, { signal }).then((r) => r.data),

  // Perfil
  getProfile: ({ signal }: Signal = {}) => http.get<Profile>('/profile', { signal }).then((r) => r.data),
  updateProfile: (body: Partial<Profile>) => http.patch<Profile>('/profile', body).then((r) => r.data),
  changePassword: (body: PasswordChangeBody) => http.post<void>('/profile/password', body).then((r) => r.data),

  // Carteiras
  getWallets: ({ signal }: Signal = {}) => http.get<{ wallets: Wallet[] }>('/wallets', { signal }).then((r) => r.data.wallets),
  createWallet: (body: WalletInput) => http.post<Wallet>('/wallets', body).then((r) => r.data),
  connectWallet: (id: string, provider: string) => http.post<{ connected: true; address: string }>(`/wallets/${id}/connect`, { provider }).then((r) => r.data),
  disconnectWallet: (id: string) => http.post<{ connected: false }>(`/wallets/${id}/disconnect`).then((r) => r.data),
  updateWallet: (id: string, body: Partial<WalletInput>) => http.patch<Wallet>(`/wallets/${id}`, body).then((r) => r.data),
};
