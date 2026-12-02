import { http } from 'msw';
import type { NetworkKey, PasswordChangeBody, Profile, WalletInput } from '@/api/types';
import { getDb, hashPassword, save } from '../db';
import { authenticate, EMAIL_RE, fail, ok, passwordProblem, readJson, withNetwork } from '../http';
import { getScenario } from '../scenarios';

export const profileHandlers = [
  http.get('/api/profile', withNetwork('profile', ({ request }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    return ok(a.user.profile);
  })),

  http.patch('/api/profile', withNetwork('profile', async ({ request }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const b = await readJson<Partial<Profile>>(request);
    const next: Profile = { ...a.user.profile, ...b };
    const fe: Record<string, string> = {};
    if (!next.displayName?.trim()) fe.displayName = 'Informe o nome de exibição.';
    if (!/^[\w.-]{3,24}$/.test(next.username ?? '')) fe.username = 'Use de 3 a 24 caracteres (letras, números, ponto, hífen ou _).';
    if (!EMAIL_RE.test(next.email ?? '')) fe.email = 'Informe um e-mail válido.';
    if (!next.walletAlias?.trim()) fe.walletAlias = 'Informe o apelido da carteira.';
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/.test(next.ens ?? '')) fe.ens = 'Informe um nome ENS válido (ex.: nome.eth).';
    if (next.avatarUrl && (!next.avatarUrl.startsWith('data:image/') || next.avatarUrl.length > 400_000)) fe.avatar = 'Imagem inválida ou maior que 300 KB.';
    const db = getDb();
    if (!fe.username && db.users.some((u) => u.id !== a.user.id && u.username.toLowerCase() === next.username.toLowerCase())) fe.username = 'Este nome de usuário já está em uso.';
    if (!fe.email && db.users.some((u) => u.id !== a.user.id && u.email === next.email.toLowerCase())) fe.email = 'Este e-mail já está cadastrado.';
    if (Object.keys(fe).length) {
      const taken = fe.username?.includes('em uso') || fe.email?.includes('cadastrado');
      return fail(taken ? 409 : 422, taken ? (fe.email ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN') : 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors: fe });
    }
    a.user.profile = next;
    a.user.username = next.username;
    a.user.email = next.email.toLowerCase();
    save();
    return ok(a.user.profile);
  })),

  http.post('/api/profile/password', withNetwork('profile', async ({ request }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const b = await readJson<PasswordChangeBody>(request);
    const fe: Record<string, string> = {};
    if (!b.currentPassword || a.user.passwordHash !== (await hashPassword(a.user.salt, b.currentPassword))) fe.currentPassword = 'Senha atual incorreta.';
    const pw = passwordProblem(b.newPassword ?? '');
    if (pw) fe.newPassword = pw;
    if (b.newPassword !== b.confirmPassword) fe.confirmPassword = 'As senhas não conferem.';
    if (Object.keys(fe).length) return fail(422, 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors: fe });
    a.user.passwordHash = await hashPassword(a.user.salt, b.newPassword);
    save();
    return new Response(null, { status: 204 });
  })),
];

const ADDRESS: Record<NetworkKey, RegExp> = {
  ethereum: /^0x[a-fA-F0-9]{40}$/, polygon: /^0x[a-fA-F0-9]{40}$/, solana: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
};

function validateWallet(b: Partial<WalletInput>): Record<string, string> {
  const fe: Record<string, string> = {};
  (['displayName', 'alias', 'profileName', 'referralCode'] as const).forEach((f) => { if (!String(b[f] ?? '').trim()) fe[f] = 'Campo obrigatório.'; });
  if (!b.network) fe.network = 'Selecione uma rede.';
  if (!b.provider) fe.provider = 'Selecione uma carteira.';
  if (!EMAIL_RE.test(b.email ?? '')) fe.email = 'Informe um e-mail válido.';
  if (b.network && !ADDRESS[b.network].test(b.address ?? '')) fe.address = b.network === 'solana' ? 'Endereço Solana inválido.' : 'Endereço 0x inválido (42 caracteres).';
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/.test(b.ens ?? '')) fe.ens = 'Informe um nome ENS válido (ex.: nome.eth).';
  return fe;
}

export const walletHandlers = [
  http.get('/api/wallets', withNetwork('wallets', ({ request }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    return ok({ wallets: getDb().wallets[a.user.id] ?? [] });
  })),

  http.post('/api/wallets', withNetwork('wallets', async ({ request }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const b = await readJson<WalletInput>(request);
    const fe = validateWallet(b);
    if (b.kind !== 'primary' && b.kind !== 'secondary') fe.kind = 'Tipo de carteira inválido.';
    if (Object.keys(fe).length) return fail(422, 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors: fe });
    const db = getDb();
    const list = (db.wallets[a.user.id] ??= []);
    if (list.some((w) => w.kind === b.kind)) return fail(409, 'VALIDATION_ERROR', `Já existe uma carteira ${b.kind === 'primary' ? 'principal' : 'secundária'}. Edite-a.`);
    const wallet = { ...b, id: `w-${a.user.id}-${Date.now().toString(36)}` };
    list.push(wallet);
    save();
    return ok(wallet, 201);
  })),

  http.patch('/api/wallets/:id', withNetwork('wallets', async ({ request, params }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const list = getDb().wallets[a.user.id] ?? [];
    const w = list.find((x) => x.id === params.id);
    if (!w) return fail(404, 'NOT_FOUND', 'Carteira não encontrada.');
    const b = { ...w, ...(await readJson<Partial<WalletInput>>(request)), id: w.id, kind: w.kind };
    const fe = validateWallet(b);
    if (Object.keys(fe).length) return fail(422, 'VALIDATION_ERROR', 'Revise os campos destacados.', { fieldErrors: fe });
    Object.assign(w, b);
    save();
    return ok(w);
  })),

  /** Simulação de conexão/recusa/desconexão de carteira (sem extensão real). */
  http.post('/api/wallets/:id/connect', withNetwork('wallets', async ({ request, params }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    const w = (getDb().wallets[a.user.id] ?? []).find((x) => x.id === params.id);
    if (!w) return fail(404, 'NOT_FOUND', 'Carteira não encontrada.');
    if (getScenario().wallet === 'reject') return fail(403, 'WALLET_REJECTED', 'A conexão foi recusada na carteira.');
    getDb().connections[`${a.user.id}:${w.id}`] = true;
    save();
    return ok({ connected: true as const, address: w.address });
  })),

  http.post('/api/wallets/:id/disconnect', withNetwork('wallets', ({ request, params }) => {
    const a = authenticate(request);
    if ('error' in a) return a.error;
    delete getDb().connections[`${a.user.id}:${String(params.id)}`];
    save();
    return ok({ connected: false as const });
  })),
];
