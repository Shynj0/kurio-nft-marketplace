import { http } from 'msw';
import type { AuthResponse, LoginBody, SignupBody } from '@/api/types';
import { getDb, hashPassword, save, SESSION_TTL_MS, type UserRec } from '../db';
import { authenticate, EMAIL_RE, fail, ok, passwordProblem, randomToken, readJson, withNetwork } from '../http';

const issue = (user: UserRec): AuthResponse => {
  const token = randomToken();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const db = getDb();
  db.sessions.push({ token, userId: user.id, expiresAt });
  save();
  return { token, expiresAt: new Date(expiresAt).toISOString(), user: { id: user.id, email: user.email, username: user.username } };
};

export const authHandlers = [
  http.post('/api/auth/signup', withNetwork('auth', async ({ request }) => {
    const b = await readJson<SignupBody>(request);
    const fieldErrors: Record<string, string> = {};
    const username = (b.username ?? '').trim();
    const email = (b.email ?? '').trim().toLowerCase();
    if (username.length < 3 || username.length > 24 || !/^[\w.-]+$/.test(username)) fieldErrors.username = 'Use de 3 a 24 caracteres (letras, números, ponto, hífen ou _).';
    if (!EMAIL_RE.test(email)) fieldErrors.email = 'Informe um e-mail válido.';
    const pw = passwordProblem(b.password ?? '');
    if (pw) fieldErrors.password = pw;
    if (b.password !== b.confirmPassword) fieldErrors.confirmPassword = 'As senhas não conferem.';
    if (Object.keys(fieldErrors).length) return fail(422, 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors });

    const db = getDb();
    if (db.users.some((u) => u.email === email)) return fail(409, 'EMAIL_TAKEN', 'Este e-mail já está cadastrado.', { fieldErrors: { email: 'Este e-mail já está cadastrado.' } });
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) return fail(409, 'USERNAME_TAKEN', 'Este nome de usuário já está em uso.', { fieldErrors: { username: 'Este nome de usuário já está em uso.' } });

    const id = `u${db.users.length + 1}_${Math.random().toString(36).slice(2, 6)}`;
    const salt = `salt-${id}`;
    const user: UserRec = {
      id, email, username, salt, passwordHash: await hashPassword(salt, b.password),
      profile: { displayName: username, username, email, walletAlias: '', ens: '', avatarUrl: null },
    };
    db.users.push(user);
    db.favorites[id] = [];
    db.wallets[id] = [];
    save();
    return ok(issue(user), 201);
  })),

  http.post('/api/auth/login', withNetwork('auth', async ({ request }) => {
    const b = await readJson<LoginBody>(request);
    const fieldErrors: Record<string, string> = {};
    if (!EMAIL_RE.test((b.email ?? '').trim())) fieldErrors.email = 'Informe um e-mail válido.';
    if (!b.password) fieldErrors.password = 'Informe sua senha.';
    if (Object.keys(fieldErrors).length) return fail(422, 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors });
    const user = getDb().users.find((u) => u.email === b.email.trim().toLowerCase());
    if (!user || user.passwordHash !== (await hashPassword(user.salt, b.password))) {
      return fail(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
    }
    return ok(issue(user));
  })),

  http.post('/api/auth/logout', withNetwork('auth', ({ request }) => {
    const auth = authenticate(request);
    const db = getDb();
    if (!('error' in auth)) {
      db.sessions = db.sessions.filter((s) => s.token !== auth.token);
      Object.keys(db.connections).filter((k) => k.startsWith(`${auth.user.id}:`)).forEach((k) => delete db.connections[k]);
      save();
    }
    return new Response(null, { status: 204 });
  })),

  http.get('/api/auth/session', withNetwork('auth', ({ request }) => {
    const auth = authenticate(request);
    if ('error' in auth) return auth.error;
    const s = getDb().sessions.find((x) => x.token === auth.token);
    return ok({ user: { id: auth.user.id, email: auth.user.email, username: auth.user.username }, expiresAt: new Date(s?.expiresAt ?? 0).toISOString() });
  })),
];
