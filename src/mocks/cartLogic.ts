import type { Cart, CartItem, EditionId, Quote } from '@/api/types';
import { addEth, mulEth, pctEth, subEth, sumEth } from '@/lib/eth';
import { findNft, getDb, nextSeq, save, type CartRec } from './db';
import { authenticate, fail } from './http';

export const COUPONS: Record<string, { bps: number; label: string; expired?: boolean }> = {
  KURIO10: { bps: 1000, label: 'Desconto do lançamento' },
  WELCOME5: { bps: 500, label: 'Boas-vindas' },
  EXPIRED20: { bps: 2000, label: 'Promoção encerrada', expired: true },
};
export const NETWORK_FEE = '0.016';

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
};

export const available = (nftId: string, edition: EditionId) =>
  findNft(nftId)?.editions.find((e) => e.id === edition)?.available ?? 0;

export function getOrCreateCart(owner: string): CartRec {
  const db = getDb();
  if (!db.carts[owner]) {
    db.carts[owner] = { id: `cart-${owner}`, owner, items: [], coupon: null, version: 1 };
    save();
  }
  return db.carts[owner];
}

/** Identifica o dono do carrinho: usuário autenticado ou visitante (X-Cart-Id). Token inválido => 401. */
export function resolveOwner(request: Request): { owner: string; userId: string | null } | { error: Response } {
  if (request.headers.get('Authorization')) {
    const auth = authenticate(request);
    if ('error' in auth) return { error: auth.error };
    return { owner: auth.user.id, userId: auth.user.id };
  }
  const guest = request.headers.get('X-Cart-Id');
  if (!guest) return { error: fail(400, 'VALIDATION_ERROR', 'Identificador do carrinho ausente.') };
  return { owner: guest, userId: null };
}

export function quoteFor(rec: CartRec): Quote {
  const lines = rec.items.map((i) => ({ i, price: findNft(i.nftId)?.price ?? '0.00' }));
  const subtotal = sumEth(lines.map((l) => mulEth(l.price, l.i.quantity)));
  const coupon = rec.coupon ? COUPONS[rec.coupon] : undefined;
  const discount = coupon && !coupon.expired ? pctEth(subtotal, coupon.bps) : '0.00';
  const networkFee = rec.items.length ? NETWORK_FEE : '0.00';
  const total = addEth(subEth(subtotal, discount), networkFee);
  const version = hash(JSON.stringify([lines.map((l) => [l.i.nftId, l.i.edition, l.i.quantity, l.price]), rec.coupon, networkFee]));
  return { subtotal, discount, networkFee, total, version };
}

export function serializeCart(rec: CartRec): Cart {
  const items: CartItem[] = rec.items.flatMap((i) => {
    const nft = findNft(i.nftId);
    if (!nft) return [];
    const avail = available(i.nftId, i.edition);
    return [{
      id: i.id, nftId: nft.id, name: nft.name, tokenId: nft.tokenId, image: nft.image, edition: i.edition, quantity: i.quantity,
      unitPrice: nft.price, lineTotal: mulEth(nft.price, i.quantity), maxQuantity: Math.min(avail, 99),
      priceChangedFrom: i.seenPrice !== nft.price ? i.seenPrice : null, soldOut: avail < i.quantity,
    }];
  });
  const coupon = rec.coupon && COUPONS[rec.coupon] && !COUPONS[rec.coupon].expired
    ? { code: rec.coupon, label: COUPONS[rec.coupon].label } : null;
  return {
    id: rec.id, version: rec.version, items, coupon, quote: quoteFor(rec),
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
  };
}

export const newCartItemId = () => `ci_${nextSeq()}`;
