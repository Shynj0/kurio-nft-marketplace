import { http } from 'msw';
import { findNft, getDb, patchNft, resetDb, save } from '../db';
import { ok, fail, readJson } from '../http';
import { SCENARIOS, getScenario, resetScenario, updateScenario, type Scenario } from '../scenarios';
import { connectedSocketCount, disconnectAllSockets, emitNftUpdated, emitStaleNftUpdate, resendLastEvent } from '../socket';
import { settleOrder } from './orders';

type AdminCmd =
  | { kind: 'price'; nftId: string; price: string }
  | { kind: 'sold-out'; nftId: string; edition?: string }
  | { kind: 'stale'; nftId: string }
  | { kind: 'duplicate-last' }
  | { kind: 'disconnect-sockets' }
  | { kind: 'expire-sessions' }
  | { kind: 'settle-order'; orderId: string };

/**
 * Painel de controle dos mocks, SOMENTE na camada de rede (`/__mock/*`). Os testes E2E e a demonstração
 * o usam via fetch; os eventos resultantes trafegam pelo servidor Socket.IO simulado até o cliente real.
 */
export const adminHandlers = [
  http.get('/__mock/scenario', () => ok({ scenario: getScenario(), available: Object.keys(SCENARIOS), sockets: connectedSocketCount() })),

  http.put('/__mock/scenario', async ({ request }) => {
    const b = await readJson<{ name?: string; overrides?: Partial<Scenario> }>(request);
    try {
      return ok({ scenario: updateScenario(b.name, b.overrides) });
    } catch (e) {
      return fail(404, 'NOT_FOUND', (e as Error).message);
    }
  }),

  http.post('/__mock/reset', async () => {
    await resetDb();
    resetScenario();
    return ok({ reset: true });
  }),

  http.post('/__mock/emit', async ({ request }) => {
    const c = await readJson<AdminCmd>(request);
    const db = getDb();
    switch (c.kind) {
      case 'price': {
        const nft = findNft(c.nftId);
        if (!nft) return fail(404, 'NOT_FOUND', 'NFT inexistente.');
        patchNft(c.nftId, { price: c.price, previousPrice: nft.price });
        emitNftUpdated(c.nftId);
        break;
      }
      case 'sold-out': {
        const nft = findNft(c.nftId);
        if (!nft) return fail(404, 'NOT_FOUND', 'NFT inexistente.');
        patchNft(c.nftId, { editions: nft.editions.map((e) => (!c.edition || e.id === c.edition ? { ...e, available: 0 } : e)) });
        emitNftUpdated(c.nftId);
        break;
      }
      case 'stale': emitStaleNftUpdate(c.nftId); break;
      case 'duplicate-last': resendLastEvent(); break;
      case 'disconnect-sockets': disconnectAllSockets(); break;
      case 'expire-sessions': db.sessions.forEach((s) => { s.expiresAt = 1; }); save(); break;
      case 'settle-order': settleOrder(c.orderId); break;
      default: return fail(422, 'VALIDATION_ERROR', 'Comando desconhecido.');
    }
    return ok({ ok: true });
  }),
];
