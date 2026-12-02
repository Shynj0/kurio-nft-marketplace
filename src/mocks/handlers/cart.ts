import { http } from 'msw';
import type { EditionId } from '@/api/types';
import { findNft, getDb, save } from '../db';
import { COUPONS, available, getOrCreateCart, newCartItemId, resolveOwner, serializeCart } from '../cartLogic';
import { fail, ok, readJson, withNetwork } from '../http';

const EDITIONS: EditionId[] = ['1/1', '1/10', '1/50', 'ABERTA'];
const soldOut = (max: number) =>
  fail(409, 'SOLD_OUT', max <= 0 ? 'Esta edição está esgotada.' : `Limite de disponibilidade atingido (máx. ${max}).`, { details: { max } });

export const cartHandlers = [
  http.get('/api/cart', withNetwork('cart', ({ request }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    return ok(serializeCart(getOrCreateCart(o.owner)));
  })),

  http.post('/api/cart/items', withNetwork('cart', async ({ request }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    const b = await readJson<{ nftId: string; edition: EditionId; quantity: number }>(request);
    const nft = findNft(String(b.nftId));
    if (!nft) return fail(404, 'NOT_FOUND', 'NFT não encontrado.');
    if (!EDITIONS.includes(b.edition)) return fail(422, 'VALIDATION_ERROR', 'Edição inválida.', { fieldErrors: { edition: 'Edição inválida.' } });
    if (!Number.isInteger(b.quantity) || b.quantity < 1) return fail(422, 'VALIDATION_ERROR', 'Quantidade deve ser um inteiro positivo.', { fieldErrors: { quantity: 'Quantidade inválida.' } });
    const cart = getOrCreateCart(o.owner);
    const existing = cart.items.find((i) => i.nftId === nft.id && i.edition === b.edition);
    const avail = Math.min(available(nft.id, b.edition), 99);
    const next = (existing?.quantity ?? 0) + b.quantity;
    if (avail <= 0 || next > avail) return soldOut(avail);
    if (existing) { existing.quantity = next; existing.seenPrice = nft.price; }
    else cart.items.push({ id: newCartItemId(), nftId: nft.id, edition: b.edition, quantity: b.quantity, seenPrice: nft.price });
    cart.version++;
    save();
    return ok(serializeCart(cart), 201);
  })),

  http.patch('/api/cart/items/:itemId', withNetwork('cart', async ({ request, params }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    const cart = getOrCreateCart(o.owner);
    const item = cart.items.find((i) => i.id === params.itemId);
    if (!item) return fail(404, 'NOT_FOUND', 'Item não encontrado no carrinho.');
    const { quantity } = await readJson<{ quantity: number }>(request);
    if (!Number.isInteger(quantity) || quantity < 1) return fail(422, 'VALIDATION_ERROR', 'Quantidade deve ser um inteiro positivo.');
    const avail = Math.min(available(item.nftId, item.edition), 99);
    if (quantity > avail) return soldOut(avail);
    item.quantity = quantity;
    item.seenPrice = findNft(item.nftId)?.price ?? item.seenPrice;
    cart.version++;
    save();
    return ok(serializeCart(cart));
  })),

  http.delete('/api/cart/items/:itemId', withNetwork('cart', ({ request, params }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    const cart = getOrCreateCart(o.owner);
    cart.items = cart.items.filter((i) => i.id !== params.itemId); // idempotente
    cart.version++;
    save();
    return ok(serializeCart(cart));
  })),

  http.put('/api/cart/coupon', withNetwork('cart', async ({ request }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    const { code } = await readJson<{ code: string }>(request);
    const key = (code ?? '').trim().toUpperCase();
    const c = COUPONS[key];
    if (!key || !c) return fail(422, 'COUPON_INVALID', 'Código promocional inválido.', { fieldErrors: { code: 'Código promocional inválido.' } });
    if (c.expired) return fail(422, 'COUPON_EXPIRED', 'Este cupom expirou.', { fieldErrors: { code: 'Este cupom expirou.' } });
    const cart = getOrCreateCart(o.owner);
    cart.coupon = key;
    cart.version++;
    save();
    return ok(serializeCart(cart));
  })),

  http.delete('/api/cart/coupon', withNetwork('cart', ({ request }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    const cart = getOrCreateCart(o.owner);
    cart.coupon = null;
    cart.version++;
    save();
    return ok(serializeCart(cart));
  })),

  /** O usuário reconhece mudanças de preço: o preço atual passa a ser a referência vista. */
  http.post('/api/cart/ack', withNetwork('cart', ({ request }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    const cart = getOrCreateCart(o.owner);
    cart.items.forEach((i) => { i.seenPrice = findNft(i.nftId)?.price ?? i.seenPrice; });
    save();
    return ok(serializeCart(cart));
  })),

  /** Preserva os itens do visitante ao autenticar. */
  http.post('/api/cart/merge', withNetwork('cart', async ({ request }) => {
    const o = resolveOwner(request);
    if ('error' in o) return o.error;
    if (!o.userId) return fail(401, 'SESSION_INVALID', 'Faça login para mesclar o carrinho.');
    const { guestCartId } = await readJson<{ guestCartId: string }>(request);
    const db = getDb();
    const guest = db.carts[guestCartId];
    const mine = getOrCreateCart(o.owner);
    if (guest && guest.owner !== o.owner) {
      guest.items.forEach((gi) => {
        const same = mine.items.find((i) => i.nftId === gi.nftId && i.edition === gi.edition);
        const cap = Math.min(available(gi.nftId, gi.edition), 99);
        if (same) same.quantity = Math.min(cap, same.quantity + gi.quantity);
        else if (cap > 0) mine.items.push({ ...gi, id: newCartItemId(), quantity: Math.min(cap, gi.quantity) });
      });
      mine.coupon = mine.coupon ?? guest.coupon;
      mine.version++;
      delete db.carts[guestCartId];
      save();
    }
    return ok(serializeCart(mine));
  })),
];
