import { local } from '@/lib/utils';

export type Group = 'auth' | 'catalog' | 'favorites' | 'cart' | 'orders' | 'profile' | 'wallets';
export type Failure = 'network' | 'timeout' | '500' | '503' | '429' | '403';

export interface Scenario {
  name: string;
  /** Latência: fixed = min; random = determinística (PRNG semeado pelo nº da requisição); out-of-order = invertida. */
  latency: { mode: 'fixed' | 'random' | 'out-of-order'; min: number; max: number };
  /** Falha aplicada a TODAS as requisições do grupo. */
  failures: Partial<Record<Group, Failure>>;
  /** Primeira requisição de cada grupo falha com 503 e as seguintes funcionam (recuperação por retry). */
  flaky: boolean;
  catalogEmpty: boolean;
  wallet: 'ok' | 'reject';
  order: {
    outcome: 'confirmed' | 'declined';
    confirmDelayMs: number;
    /** O pedido é criado, mas a resposta nunca chega (timeout no cliente). O reenvio com a mesma chave o recupera. */
    timeoutAfterCreate: boolean;
    /** Um preço muda durante o envio (409 QUOTE_CHANGED + evento nft.updated). Uma única vez. */
    priceChangeOnSubmit: boolean;
    /** Uma edição esgota durante o envio (409 SOLD_OUT + evento nft.updated). Uma única vez. */
    soldOutOnSubmit: boolean;
  };
}

const base: Scenario = {
  name: 'default',
  latency: { mode: 'fixed', min: 120, max: 120 },
  failures: {},
  flaky: false,
  catalogEmpty: false,
  wallet: 'ok',
  order: { outcome: 'confirmed', confirmDelayMs: 1800, timeoutAfterCreate: false, priceChangeOnSubmit: false, soldOutOnSubmit: false },
};

const merge = (over: Partial<Scenario>): Scenario => ({
  ...base,
  ...over,
  latency: { ...base.latency, ...over.latency },
  order: { ...base.order, ...over.order },
});

export const SCENARIOS: Record<string, Scenario> = {
  default: base,
  empty: merge({ name: 'empty', catalogEmpty: true }),
  slow: merge({ name: 'slow', latency: { mode: 'fixed', min: 2500, max: 2500 } }),
  'variable-latency': merge({ name: 'variable-latency', latency: { mode: 'random', min: 80, max: 1800 } }),
  'out-of-order': merge({ name: 'out-of-order', latency: { mode: 'out-of-order', min: 100, max: 1800 } }),
  offline: merge({ name: 'offline', failures: { auth: 'network', catalog: 'network', favorites: 'network', cart: 'network', orders: 'network', profile: 'network', wallets: 'network' } }),
  'server-error': merge({ name: 'server-error', failures: { catalog: '500' } }),
  flaky: merge({ name: 'flaky', flaky: true }),
  'payment-declined': merge({ name: 'payment-declined', order: { outcome: 'declined' } as Scenario['order'] }),
  'order-timeout': merge({ name: 'order-timeout', order: { timeoutAfterCreate: true } as Scenario['order'] }),
  'price-change': merge({ name: 'price-change', order: { priceChangeOnSubmit: true } as Scenario['order'] }),
  'sold-out': merge({ name: 'sold-out', order: { soldOutOnSubmit: true } as Scenario['order'] }),
  'wallet-rejected': merge({ name: 'wallet-rejected', wallet: 'reject' }),
};

const KEY = 'kurio.mock.scenario';
let current: Scenario | null = null;
/** Flags de "uma única vez" (price-change/sold-out/timeout) e contadores de requisição: voláteis por design. */
export const runtime = { consumed: new Set<string>(), seq: {} as Record<string, number>, flakyHit: new Set<string>() };

export function resolveInitialScenario(): Scenario {
  const fromUrl = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('scenario') : null;
  if (fromUrl && SCENARIOS[fromUrl]) {
    setScenario(SCENARIOS[fromUrl]);
    return SCENARIOS[fromUrl];
  }
  const stored = local.read<Scenario>(KEY);
  if (stored) return (current = stored);
  const env = (import.meta.env.VITE_MOCK_SCENARIO as string | undefined) ?? 'default';
  return (current = SCENARIOS[env] ?? base);
}

export function getScenario(): Scenario {
  return current ?? resolveInitialScenario();
}

export function setScenario(s: Scenario) {
  current = s;
  runtime.consumed.clear();
  runtime.seq = {};
  runtime.flakyHit.clear();
  local.write(KEY, s);
}

export function updateScenario(name?: string, overrides?: Partial<Scenario>): Scenario {
  const start = name ? SCENARIOS[name] : getScenario();
  if (!start) throw new Error(`Cenário desconhecido: ${name}`);
  const next: Scenario = {
    ...start,
    ...overrides,
    latency: { ...start.latency, ...overrides?.latency },
    failures: overrides?.failures ?? start.failures,
    order: { ...start.order, ...overrides?.order },
  };
  setScenario(next);
  return next;
}

export function resetScenario() {
  local.remove(KEY);
  current = null;
  runtime.consumed.clear();
  runtime.seq = {};
  runtime.flakyHit.clear();
}
