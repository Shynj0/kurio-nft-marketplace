import { ws } from 'msw';
import type { NftUpdatedEvent, Order, OrderUpdatedEvent } from '@/api/types';
import { getDb, findNft } from './db';

/**
 * Servidor Socket.IO simulado na camada de rede (MSW `ws.link`).
 * O cliente é o `socket.io-client` real (transporte WebSocket). Aqui implementamos o mínimo do
 * protocolo Engine.IO v4 / Socket.IO v5 sobre o WebSocket interceptado:
 *   servidor → "0{sid,...}" (open), "2" (ping), "40{sid}" (connect), "42[evento,dados]" (evento)
 *   cliente  → "40" (connect), "3" (pong), "42[evento,dados]" (evento)
 * Limitações: só transporte websocket (sem long-polling), namespace padrão, sem salas/acks/binário;
 * o "servidor" vive na aba (sem broadcast entre abas).
 */
interface Entry { send: (event: string, payload: unknown) => void; close: () => void; userId: string | null }
const clients = new Set<Entry>();
let lastEvent: { name: string; payload: { id: string; scope: { userId: string | null } } } | null = null;

const link = ws.link('*');
const rid = () => Math.random().toString(36).slice(2, 12);

export const socketHandlers = [
  link.addEventListener('connection', ({ client }) => {
  if (!new URL(client.url).pathname.startsWith('/socket.io')) return; // outros WebSockets seguem sem mock
    const entry: Entry = {
      userId: null,
      send: (event, payload) => client.send(`42${JSON.stringify([event, payload])}`),
      close: () => client.close(),
    };
    clients.add(entry);

    client.send(`0${JSON.stringify({ sid: rid(), upgrades: [], pingInterval: 25000, pingTimeout: 20000, maxPayload: 1000000 })}`);
    const ping = setInterval(() => client.send('2'), 25000);

    client.addEventListener('message', (e) => {
      const data = String(e.data);
      if (data === '3') return; // pong
      if (data === '2') return client.send('3'); // ping do cliente (compat.)
      if (data.startsWith('40')) return client.send(`40${JSON.stringify({ sid: rid() })}`); // connect no namespace padrão
      const m = /^42(\d*)(\[.*\])$/.exec(data);
      if (!m) return;
      try {
        const [event, arg] = JSON.parse(m[2]) as [string, { token?: string | null } | undefined];
        if (event === 'session.subscribe') {
          const s = arg?.token ? getDb().sessions.find((x) => x.token === arg.token && x.expiresAt > Date.now()) : undefined;
          entry.userId = s?.userId ?? null;
        }
      } catch {
        /* pacote inválido: ignora */
      }
    });
    client.addEventListener('close', () => {
      clearInterval(ping);
      clients.delete(entry);
    });
  }),
];

const eventId = () => `evt_${getDb().seq++}_${Math.random().toString(36).slice(2, 8)}`;

function dispatch(name: string, payload: { id: string; scope: { userId: string | null } }) {
  lastEvent = { name, payload };
  clients.forEach((c) => {
    // nft.updated é público (scope.userId = null); order.updated só vai ao dono.
    if (payload.scope.userId === null || payload.scope.userId === c.userId) c.send(name, payload);
  });
}

export function emitNftUpdated(nftId: string, override?: { version?: number; id?: string }) {
  const nft = findNft(nftId);
  if (!nft) return;
  const event: NftUpdatedEvent = {
    id: override?.id ?? eventId(), type: 'nft.updated', resource: { type: 'nft', id: nft.id },
    version: override?.version ?? nft.version, occurredAt: new Date().toISOString(), scope: { userId: null },
    data: { price: nft.price, previousPrice: nft.previousPrice, editions: nft.editions },
  };
  dispatch(event.type, event);
}

/** Evento antigo: versão anterior à atual com dados desatualizados. O cliente deve ignorá-lo. */
export function emitStaleNftUpdate(nftId: string) {
  const nft = findNft(nftId);
  if (!nft) return;
  const event: NftUpdatedEvent = {
    id: eventId(), type: 'nft.updated', resource: { type: 'nft', id: nft.id }, version: Math.max(1, nft.version - 1),
    occurredAt: new Date(Date.now() - 60_000).toISOString(), scope: { userId: null },
    data: { price: '99.99', previousPrice: null, editions: nft.editions },
  };
  dispatch(event.type, event);
}

export function emitOrderUpdated(userId: string, order: Order) {
  const event: OrderUpdatedEvent = {
    id: eventId(), type: 'order.updated', resource: { type: 'order', id: order.id }, version: order.version,
    occurredAt: new Date().toISOString(), scope: { userId }, data: { order },
  };
  dispatch(event.type, event);
}

export const resendLastEvent = () => {
  if (lastEvent) dispatch(lastEvent.name, lastEvent.payload);
};
export const disconnectAllSockets = () => [...clients].forEach((c) => c.close());
export const connectedSocketCount = () => clients.size;

// DIAGNÓSTICO TEMPORÁRIO: captura qualquer WebSocket e mostra a URL que o MSW enxerga
const anyWs = ws.link('*');
export const debugSocketHandlers = [
  anyWs.addEventListener('connection', ({ client }) => {
    console.log('[mock-ws] CATCH-ALL viu:', client.url.href);
  }),
];