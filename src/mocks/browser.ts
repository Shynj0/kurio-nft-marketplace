import { setupWorker } from 'msw/browser';
import { initDb } from './db';
import { resolveInitialScenario } from './scenarios';
import { adminHandlers } from './handlers/admin';
import { authHandlers } from './handlers/auth';
import { cartHandlers } from './handlers/cart';
import { favoriteHandlers } from './handlers/favorites';
import { nftHandlers } from './handlers/nfts';
import { orderHandlers } from './handlers/orders';
import { profileHandlers, walletHandlers } from './handlers/account';
import { socketHandlers} from './socket';

export const handlers = [
  ...adminHandlers, ...authHandlers, ...nftHandlers, ...favoriteHandlers, ...cartHandlers,
  ...orderHandlers, ...profileHandlers, ...walletHandlers, ...socketHandlers,
];

/** Inicia o MSW (REST + WebSocket/Socket.IO). Ativado por VITE_ENABLE_MOCKS, inclusive no build de demonstração. */
export async function enableMocking() {
  await initDb();
  resolveInitialScenario();
  const worker = setupWorker(...handlers);
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true, serviceWorker: { url: '/mockServiceWorker.js' } });
}
