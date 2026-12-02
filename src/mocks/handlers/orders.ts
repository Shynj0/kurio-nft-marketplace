import { delay, http } from 'msw';
import type { CreateOrderBody, Order, OrderItem } from '@/api/types';
import { findNft, getDb, patchNft, save, type OrderRec } from '../db';
import { available, getOrCreateCart, quoteFor, serializeCart } from '../cartLogic';
import { authenticate, EMAIL_RE, fail, ok, readJson, withNetwork } from '../http';
import { getScenario, runtime } from '../scenarios';
import { emitNftUpdated, emitOrderUpdated } from '../socket';
import { addEth } from '@/lib/eth';

const publicOrder = (o: OrderRec): Order => {
  const { userId: _u, settleAt: _s, outcome: _o, idempotencyKey: _k, fingerprint: _f, purchased: _p, ...rest } = o;
  void [_u, _s, _o, _k, _f, _p];
  return rest;
};

const fakeTx = (seed: string) => {
  let h = 2166136261;
  let out = '';
  for (let i = 0; out.length < 54; i++) {
    h = Math.imul(h ^ (seed.charCodeAt(i % seed.length) + i), 16777619) >>> 0;
    out += h.toString(16).padStart(8, '0');
  }
  return `0xA91F${out.slice(0, 54)}E82C`;
};

/** Efetiva (ou recusa) um pedido pendente. Idempotente: pedidos terminais nunca mudam. */
export function settleOrder(id: string): OrderRec | undefined {
  const db = getDb();
  const o = db.orders.find((x) => x.id === id);
  if (!o || o.status !== 'pending') return o;
  o.version += 1;
  if (o.outcome === 'confirmed') {
    o.status = 'confirmed';
    o.txHash = fakeTx(o.id);
    // Baixa de disponibilidade e remoção, do carrinho, apenas dos itens/quantidades comprados.
    const cart = db.carts[o.userId];
    o.purchased.forEach((p) => {
      const nft = findNft(p.nftId);
      if (nft) {
        patchNft(p.nftId, { editions: nft.editions.map((e) => (e.id === p.edition ? { ...e, available: Math.max(0, e.available - p.quantity) } : e)) });
        emitNftUpdated(p.nftId);
      }
      const item = cart?.items.find((i) => i.nftId === p.nftId && i.edition === p.edition);
      if (item) item.quantity -= p.quantity;
    });
    if (cart) {
      cart.items = cart.items.filter((i) => i.quantity > 0);
      if (!cart.items.length) cart.coupon = null;
      cart.version++;
    }
  } else {
    o.status = 'declined';
    o.failureReason = 'Pagamento recusado pela carteira.';
  }
  save();
  emitOrderUpdated(o.userId, publicOrder(o));
  return o;
}

const FIELD_LABELS: (keyof CreateOrderBody['collector'])[] = ['displayName', 'username', 'profileName', 'referralCode', 'ens'];

export const orderHandlers = [
  http.post('/api/orders', withNetwork('orders', async ({ request }) => {
    const auth = authenticate(request);
    if ('error' in auth) return auth.error;
    const key = request.headers.get('Idempotency-Key');
    if (!key) return fail(400, 'VALIDATION_ERROR', 'Cabeçalho Idempotency-Key obrigatório.');
    const body = await readJson<CreateOrderBody>(request);
    const fingerprint = JSON.stringify(body);
    const db = getDb();

    // 1) Idempotência: mesma chave + mesmo conteúdo => mesmo pedido; conteúdo diferente => conflito.
    const prior = db.orders.find((o) => o.userId === auth.user.id && o.idempotencyKey === key);
    if (prior) {
      if (prior.fingerprint !== fingerprint) return fail(409, 'IDEMPOTENCY_CONFLICT', 'Há um pedido em andamento com outros dados. Aguarde a conclusão.');
      return ok(publicOrder(settleIfDue(prior)), 200);
    }

    // 2) Validação
    const fieldErrors: Record<string, string> = {};
    FIELD_LABELS.forEach((f) => { if (!String(body.collector?.[f] ?? '').trim()) fieldErrors[f] = 'Campo obrigatório.'; });
    if (!EMAIL_RE.test(body.collector?.email ?? '')) fieldErrors.email = 'Informe um e-mail válido.';
    if (!body.network) fieldErrors.network = 'Selecione uma rede.';
    if (!body.walletId) fieldErrors.walletId = 'Selecione uma carteira.';
    if (Object.keys(fieldErrors).length) return fail(422, 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors });
    const wallet = (db.wallets[auth.user.id] ?? []).find((w) => w.id === body.walletId);
    if (!wallet) return fail(403, 'FORBIDDEN', 'Carteira não pertence a esta conta.');
    if (!db.connections[`${auth.user.id}:${wallet.id}`]) return fail(403, 'FORBIDDEN', 'Carteira desconectada. Conecte novamente.');

    const cart = getOrCreateCart(auth.user.id);
    if (!cart.items.length) return fail(422, 'VALIDATION_ERROR', 'Seu carrinho está vazio.');
    const sc = getScenario();

    // 3) Cenários de mudança durante a compra (uma única vez): atualizam dados e emitem eventos reais.
    if (sc.order.priceChangeOnSubmit && !runtime.consumed.has('price-change')) {
      runtime.consumed.add('price-change');
      const first = findNft(cart.items[0].nftId);
      if (first) {
        patchNft(first.id, { price: addEth(first.price, '0.10'), previousPrice: first.price });
        emitNftUpdated(first.id);
      }
    }
    if (sc.order.soldOutOnSubmit && !runtime.consumed.has('sold-out')) {
      runtime.consumed.add('sold-out');
      const first = cart.items[0];
      const nft = findNft(first.nftId);
      if (nft) {
        patchNft(nft.id, { editions: nft.editions.map((e) => (e.id === first.edition ? { ...e, available: 0 } : e)) });
        emitNftUpdated(nft.id);
      }
    }

    // 4) Disponibilidade e cotação (a cotação da API é a referência)
    const serialized = serializeCart(cart);
    if (cart.items.some((i) => available(i.nftId, i.edition) < i.quantity)) {
      return fail(409, 'SOLD_OUT', 'Um ou mais itens ficaram indisponíveis.', { details: serialized });
    }
    const quote = quoteFor(cart);
    if (body.quoteVersion !== quote.version) {
      return fail(409, 'QUOTE_CHANGED', 'Os valores do pedido mudaram. Revise e confirme novamente.', { details: serialized });
    }

    // 5) Cria o pedido (snapshot imutável do recibo)
    const items: OrderItem[] = serialized.items.map((i) => ({
      nftId: i.nftId, name: i.name, tokenId: i.tokenId, image: i.image, edition: i.edition,
      quantity: i.quantity, unitPrice: i.unitPrice, lineTotal: i.lineTotal,
    }));
    const seq = ++db.seq;
    const order: OrderRec = {
      id: `ord_${String(seq).padStart(6, '0')}`, status: 'pending', version: 1, txHash: null, createdAt: new Date().toISOString(),
      items, subtotal: quote.subtotal, discount: quote.discount, networkFee: quote.networkFee, total: quote.total,
      walletProvider: body.provider, walletAddress: wallet.address, network: body.network, failureReason: null,
      userId: auth.user.id, settleAt: Date.now() + sc.order.confirmDelayMs, outcome: sc.order.outcome,
      idempotencyKey: key, fingerprint, purchased: items.map((i) => ({ nftId: i.nftId, edition: i.edition, quantity: i.quantity })),
    };
    db.orders.push(order);
    save();
    setTimeout(() => settleOrder(order.id), sc.order.confirmDelayMs);
    emitOrderUpdated(order.userId, publicOrder(order));

    // 6) Timeout após criação: o pedido existe, mas a resposta nunca chega. O reenvio recupera pelo Idempotency-Key.
    if (sc.order.timeoutAfterCreate && !runtime.consumed.has(`timeout:${key}`)) {
      runtime.consumed.add(`timeout:${key}`);
      await delay('infinite');
    }
    return ok(publicOrder(order), 201);
  })),

  http.get('/api/orders/:id', withNetwork('orders', ({ request, params }) => {
    const auth = authenticate(request);
    if ('error' in auth) return auth.error;
    const o = getDb().orders.find((x) => x.id === params.id && x.userId === auth.user.id); // 404 para pedidos de outros usuários
    return o ? ok(publicOrder(settleIfDue(o))) : fail(404, 'NOT_FOUND', 'Pedido não encontrado.');
  })),
];

function settleIfDue(o: OrderRec): OrderRec {
  return o.status === 'pending' && Date.now() >= o.settleAt ? (settleOrder(o.id) ?? o) : o;
}
