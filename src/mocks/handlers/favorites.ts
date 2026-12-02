import { http } from 'msw';
import { findNft, getDb, save } from '../db';
import { authenticate, fail, ok, withNetwork } from '../http';

export const favoriteHandlers = [
  http.get('/api/favorites', withNetwork('favorites', ({ request }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    return ok({ ids: getDb().favorites[a.user.id] ?? [] });
  })),
  http.put('/api/favorites/:id', withNetwork('favorites', ({ request, params }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const id = String(params.id);
    if (!findNft(id)) return fail(404, 'NOT_FOUND', 'NFT não encontrado.');
    const db = getDb();
    db.favorites[a.user.id] = [...new Set([...(db.favorites[a.user.id] ?? []), id])];
    save();
    return ok({ ids: db.favorites[a.user.id] });
  })),
  http.delete('/api/favorites/:id', withNetwork('favorites', ({ request, params }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const db = getDb();
    db.favorites[a.user.id] = (db.favorites[a.user.id] ?? []).filter((x) => x !== String(params.id));
    save();
    return ok({ ids: db.favorites[a.user.id] });
  })),
];
